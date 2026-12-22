/**
 * Import d'une recette depuis une page web.
 * La plupart des sites de recettes (Marmiton, 750g, CuisineAZ, Journal des Femmes…)
 * décrivent leur recette en JSON-LD schema.org « Recipe » pour Google : on la lit
 * directement, sans IA. Ce fichier ne fait aucun appel réseau (testable).
 */

import type { IngredientInput, RecipeInput } from '$lib/recipe-types';
import { normalizeTags } from '$lib/recipe-tags';
import { stripAccents } from '$lib/units';

/** Recette lue sur la page, avant relecture par l'utilisateur. */
export type ImportedRecipe = Required<Pick<RecipeInput, 'title' | 'servings' | 'ingredients' | 'steps' | 'tags'>>;

/** Première adresse http(s) trouvée dans un texte (partage depuis une autre appli : « Titre https://… »). */
export function findUrl(text: string | null | undefined): string | null {
	const m = (text ?? '').match(/https?:\/\/[^\s<>"']+/i);
	return m ? m[0].replace(/[).,;!?»]+$/, '') : null;
}

/** Adresse publique acceptée : http(s), nom de domaine (pas d'IP ni de réseau local). */
export function checkRecipeUrl(raw: string): URL | string {
	let url: URL;
	try {
		url = new URL(raw.trim());
	} catch {
		return "Cette adresse n'est pas valide";
	}
	if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'Seules les adresses http(s) sont acceptées';
	if (url.username || url.password) return "Cette adresse n'est pas acceptée";
	if (url.port && url.port !== '80' && url.port !== '443') return "Cette adresse n'est pas acceptée";
	const host = url.hostname.toLowerCase();
	if (
		!host.includes('.') ||
		host.startsWith('[') ||
		/^[\d.]+$/.test(host) ||
		/(^|\.)(localhost|local|internal|lan|home|invalid|test|example)$/.test(host)
	)
		return "Cette adresse n'est pas acceptée";
	url.hash = '';
	return url;
}

const ENTITIES: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	rsquo: '’',
	lsquo: '‘',
	laquo: '«',
	raquo: '»',
	hellip: '…',
	deg: '°',
	frac12: '½',
	frac14: '¼',
	frac34: '¾',
	oelig: 'œ',
	eacute: 'é',
	egrave: 'è',
	ecirc: 'ê',
	agrave: 'à',
	acirc: 'â',
	ccedil: 'ç',
	ocirc: 'ô',
	icirc: 'î',
	ucirc: 'û',
	ugrave: 'ù'
};

export function decodeEntities(s: string): string {
	return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (all, code: string) => {
		if (code[0] === '#') {
			const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
			return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
		}
		return ENTITIES[code.toLowerCase()] ?? all;
	});
}

/** Texte propre : sans balises, entités décodées, espaces réduits. */
export function cleanText(v: unknown): string {
	if (typeof v !== 'string') return '';
	return decodeEntities(decodeEntities(v.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')))
		.replace(/\s+/g, ' ')
		.trim();
}

type Json = Record<string, unknown>;

function isRecipe(node: unknown): node is Json {
	if (!node || typeof node !== 'object') return false;
	const t = (node as Json)['@type'];
	const types = Array.isArray(t) ? t : [t];
	return types.some((x) => typeof x === 'string' && x.replace(/^.*[/:]/, '').toLowerCase() === 'recipe');
}

function findRecipeNode(node: unknown, depth = 0): Json | null {
	if (!node || typeof node !== 'object' || depth > 6) return null;
	if (Array.isArray(node)) {
		for (const n of node) {
			const r = findRecipeNode(n, depth + 1);
			if (r) return r;
		}
		return null;
	}
	if (isRecipe(node)) return node;
	const o = node as Json;
	for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
		const r = findRecipeNode(o[key], depth + 1);
		if (r) return r;
	}
	return null;
}

/** Blocs <script type="application/ld+json"> de la page, analysés (les blocs abîmés sont ignorés). */
export function jsonLdBlocks(html: string): unknown[] {
	const out: unknown[] = [];
	const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
	for (const m of html.matchAll(re)) {
		const raw = m[1].trim().replace(/^<!--/, '').replace(/-->$/, '').replace(/^\/\/<!\[CDATA\[|\/\/\]\]>$/g, '');
		try {
			out.push(JSON.parse(raw));
		} catch {
			// Certains sites laissent des retours à la ligne bruts dans les chaînes
			try {
				out.push(JSON.parse(raw.replace(/[\n\r\t]+/g, ' ')));
			} catch {
				/* bloc ignoré */
			}
		}
	}
	return out;
}

function asList(v: unknown): unknown[] {
	if (v == null) return [];
	return Array.isArray(v) ? v : [v];
}

/** « 4 personnes », ["6", "6 parts"], 4 → 4 (entre 1 et 30, 4 par défaut) */
export function parseYield(v: unknown): number {
	for (const item of asList(v)) {
		const n = typeof item === 'number' ? item : Number(String(item).match(/\d+/)?.[0]);
		if (Number.isFinite(n) && n >= 1) return Math.min(Math.round(n), 30);
	}
	return 4;
}

/** Étapes : texte simple, HowToStep, HowToSection (avec sous-étapes) */
export function parseInstructions(v: unknown): string[] {
	const steps: string[] = [];
	const walk = (node: unknown, depth: number) => {
		if (depth > 5 || node == null) return;
		if (typeof node === 'string') {
			const text = cleanText(node.replace(/<\/(p|li)>/gi, '\n'));
			// Un bloc de texte unique contient souvent toutes les étapes : on le découpe
			const parts = node.includes('\n') || /<\/(p|li)>/i.test(node)
				? node
						.replace(/<\/(p|li)>/gi, '\n')
						.split(/\n+/)
						.map(cleanText)
				: [text];
			for (const p of parts) if (p) steps.push(p.replace(/^(étape\s*)?\d+\s*[.):-]\s*/i, ''));
			return;
		}
		if (Array.isArray(node)) {
			for (const n of node) walk(n, depth + 1);
			return;
		}
		if (typeof node === 'object') {
			const o = node as Json;
			if (o.itemListElement) walk(o.itemListElement, depth + 1);
			else walk(o.text ?? o.name ?? o.description, depth + 1);
		}
	};
	walk(v, 0);
	return steps.filter(Boolean).slice(0, 40);
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

/** Unités reconnues au début d'un ingrédient, vers les unités de l'éditeur de recette. */
const UNIT_WORDS: [RegExp, string][] = [
	[/^(kg|kilos?|kilogrammes?)\b/, 'kg'],
	[/^(g|gr|grs|grammes?)\b/, 'g'],
	[/^(mg|milligrammes?)\b/, 'g'],
	[/^(ml|millilitres?)\b/, 'ml'],
	[/^(cl|centilitres?)\b/, 'cl'],
	[/^(dl|decilitres?)\b/, 'dl'],
	[/^(l|litres?)\b/, 'l'],
	[/^(c\.?\s*(a|à)\s+soupe|c\.?\s?a\.?\s?s\.?|c\.?\s?s\.?|cas|cs|cuill?(e|è)res?\s+(a|à)\s+soupe|cuill?(e|è)res?\s+soupe|cuil\.?\s+(a|à)\s+soupe)(?=\s|$|\.)/, 'c.s.'],
	[/^(c\.?\s*(a|à)\s+caf(e|é)|c\.?\s?a\.?\s?c\.?|c\.?\s?c\.?|cac|cc|cuill?(e|è)res?\s+(a|à)\s+caf(e|é)|cuill?(e|è)res?\s+caf(e|é)|cuil\.?\s+(a|à)\s+caf(e|é))(?=\s|$|\.)/, 'c.c.'],
	[/^(tbsp|tablespoons?)\b/, 'c.s.'],
	[/^(tsp|teaspoons?)\b/, 'c.c.']
];

function readNumber(s: string): { value: number; rest: string } | null {
	const m = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛])|^(\d+)\s*\/\s*(\d+)|^(\d+(?:[.,]\d+)?)|^([½¼¾⅓⅔⅛])/);
	if (!m) return null;
	let value: number;
	if (m[1]) value = Number(m[1]) + FRACTIONS[m[2]];
	else if (m[3]) value = Number(m[3]) / Number(m[4]);
	else if (m[5]) value = Number(m[5].replace(',', '.'));
	else value = FRACTIONS[m[6]];
	let rest = s.slice(m[0].length).trim();
	// Fourchette « 2 à 3 », « 2-3 » : on garde la première valeur
	rest = rest.replace(/^(?:à|a|-|–|ou)\s*\d+(?:[.,]\d+)?\s*/, '').trim();
	return Number.isFinite(value) && value > 0 ? { value: Math.round(value * 1000) / 1000, rest } : null;
}

/** « 200 g de farine » → { name: 'farine', quantity: 200, unit: 'g' } ; « sel, poivre » → quantité vide. */
export function parseIngredientLine(raw: string): IngredientInput | null {
	let line = cleanText(raw).replace(/^[-•*·]\s*/, '');
	if (!line) return null;
	// Quantité placée après le nom : « Farine : 200 g »
	const after = line.match(/^([^:]{2,60})\s*:\s*(\d.*)$/);
	if (after) line = `${after[2]} ${after[1]}`;
	const num = readNumber(line);
	if (!num) return { name: capitalize(line).slice(0, 120), quantity: null, unit: 'piece' };
	let rest = num.rest;
	let unit = 'piece';
	let quantity = num.value;
	const plain = stripAccents(rest.toLowerCase());
	for (const [re, u] of UNIT_WORDS) {
		const m = plain.match(re);
		if (m) {
			unit = u;
			rest = rest.slice(m[0].length).trim().replace(/^\.\s*/, '');
			if (u === 'g' && /^(mg|milli)/.test(m[0])) quantity = quantity / 1000;
			if (u === 'dl') {
				unit = 'cl';
				quantity = quantity * 10;
			}
			break;
		}
	}
	rest = rest.replace(/^(de |d’|d'|des |du )/i, '').trim();
	if (!rest) return null;
	return { name: capitalize(rest).slice(0, 120), quantity, unit };
}

function capitalize(s: string): string {
	return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Catégories devinées à partir des mots-clés et catégories du site. */
export function guessTags(recipe: Json): string[] {
	const words = stripAccents(
		[recipe.recipeCategory, recipe.keywords, recipe.recipeCuisine, recipe.suitableForDiet]
			.flatMap(asList)
			.map((v) => String(v ?? ''))
			.join(',')
			.toLowerCase()
	);
	const tags: string[] = [];
	const add = (re: RegExp, key: string) => re.test(words) && tags.push(key);
	add(/dessert|gateau|patisserie/, 'dessert');
	add(/entree/, 'entree');
	add(/plat principal|plat\b|main course/, 'plat');
	add(/apero|aperitif|amuse/, 'apero');
	add(/accompagnement|side dish/, 'accompagnement');
	add(/soupe|veloute|potage/, 'soupe');
	add(/sauce/, 'sauce');
	add(/boisson|cocktail|smoothie/, 'boisson');
	add(/petit[- ]dejeuner|breakfast/, 'petit-dejeuner');
	add(/gouter/, 'gouter');
	add(/vegetarien|vegetarian/, 'vegetarien');
	add(/vegan|vegetalien/, 'vegan');
	add(/sans gluten|gluten ?free/, 'sans-gluten');
	add(/rapide|express|quick/, 'rapide');
	add(/noel|fete|reveillon/, 'fetes');
	const sweet = tags.some((t) => t === 'dessert' || t === 'gouter') || /sucre|sweet/.test(words);
	if (sweet) tags.push('sucre');
	else if (tags.some((t) => ['plat', 'entree', 'apero', 'soupe', 'accompagnement'].includes(t))) tags.push('sale');
	return normalizeTags(tags);
}

/** Recette schema.org trouvée dans la page, ou null (la page sera alors lue par l'IA). */
export function recipeFromHtml(html: string): ImportedRecipe | null {
	let node: Json | null = null;
	for (const block of jsonLdBlocks(html)) {
		node = findRecipeNode(block);
		if (node) break;
	}
	if (!node) return null;
	const title = cleanText(node.name ?? node.headline).slice(0, 200);
	if (!title) return null;
	const ingredients = asList(node.recipeIngredient ?? node.ingredients)
		.map((i) => (typeof i === 'string' ? parseIngredientLine(i) : null))
		.filter((i): i is IngredientInput => i !== null)
		.slice(0, 60);
	const steps = parseInstructions(node.recipeInstructions);
	if (!ingredients.length && !steps.length) return null;
	return { title, servings: parseYield(node.recipeYield), ingredients, steps, tags: guessTags(node) };
}

/** Page de vérification anti-robot (Cloudflare, etc.) à la place de la recette */
export function isBotChallenge(html: string): boolean {
	return /cf-chl|challenge-platform|<title>\s*(just a moment|un instant|attention required)/i.test(html.slice(0, 20_000));
}

/** Contenu des éléments qui portent un attribut donné (itemprop, class…), sans imbrication du même élément. */
function elementsWith(html: string, attr: RegExp): string[] {
	const out: string[] = [];
	const re = /<([a-z][a-z0-9]*)\b([^>]*)>/gi;
	for (const m of html.matchAll(re)) {
		if (!attr.test(m[2])) continue;
		const content = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(m[2])?.[1];
		if (content != null && /^(meta|link)$/i.test(m[1])) {
			out.push(content);
			continue;
		}
		const start = (m.index ?? 0) + m[0].length;
		const end = html.toLowerCase().indexOf(`</${m[1].toLowerCase()}>`, start);
		if (end > start) out.push(html.slice(start, end));
	}
	return out;
}

/**
 * Recette décrite dans le HTML lui-même, sans JSON-LD : microdonnées schema.org
 * (itemprop) ou blocs WP Recipe Maker, très courants sur les blogs.
 */
export function recipeFromMarkup(html: string): ImportedRecipe | null {
	const micro = /itemtype\s*=\s*["']https?:\/\/schema\.org\/Recipe["']/i.exec(html);
	const scope = micro ? html.slice(micro.index) : html;
	const pick = (re: RegExp) => elementsWith(scope, re);
	let ingredients = pick(/itemprop\s*=\s*["'](recipeIngredient|ingredients)["']/i);
	let steps = pick(/itemprop\s*=\s*["']recipeInstructions["']/i);
	if (!ingredients.length) ingredients = pick(/class\s*=\s*["'][^"']*\b(wprm-recipe-ingredient|ingredient)\b(?![-\w])[^"']*["']/i).filter((t) => !/<(li|ul)\b/i.test(t));
	if (!steps.length) steps = pick(/class\s*=\s*["'][^"']*\bwprm-recipe-instruction-text\b[^"']*["']/i);
	const parsedIngredients = ingredients
		.map(parseIngredientLine)
		.filter((i): i is IngredientInput => i !== null)
		.slice(0, 60);
	const parsedSteps = parseInstructions(steps.length === 1 ? steps[0] : steps.map((st) => cleanText(st))).slice(0, 40);
	if (parsedIngredients.length < 2 && parsedSteps.length < 2) return null;
	const name =
		(micro ? cleanText(pick(/itemprop\s*=\s*["']name["']/i)[0] ?? '') : '') ||
		cleanText(elementsWith(html, /class\s*=\s*["'][^"']*\bwprm-recipe-name\b/i)[0] ?? '') ||
		pageTitle(html);
	if (!name) return null;
	const yieldText = cleanText(pick(/itemprop\s*=\s*["']recipeYield["']/i)[0] ?? pick(/class\s*=\s*["'][^"']*\bwprm-recipe-servings\b/i)[0] ?? '');
	return { title: name.slice(0, 200), servings: parseYield(yieldText || undefined), ingredients: parsedIngredients, steps: parsedSteps, tags: [] };
}

/** Titre de la page (balise og:title ou <title>), pour l'IA de secours. */
export function pageTitle(html: string): string {
	const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
	return cleanText(og ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '').slice(0, 200);
}

/** Texte lisible de la page (sans scripts, menus ni pied de page), limité pour l'IA. */
export function pageText(html: string, max = 12_000): string {
	const body = html
		.replace(/<(head|title|script|style|noscript|svg|nav|footer|header|form|iframe|template)\b[\s\S]*?<\/\1>/gi, ' ')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<\/(p|div|li|h[1-6]|tr|section|article)>/gi, '\n')
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<[^>]+>/g, ' ');
	return decodeEntities(body)
		.split('\n')
		.map((l) => l.replace(/\s+/g, ' ').trim())
		.filter((l) => l.length > 1)
		.join('\n')
		.slice(0, max);
}

/** Nom du site affiché sous la recette : « marmiton.org » */
export function siteName(url: string | null | undefined): string {
	try {
		return new URL(url ?? '').hostname.replace(/^www\./, '');
	} catch {
		return '';
	}
}
