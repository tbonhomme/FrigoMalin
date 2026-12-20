/**
 * Normalisation des noms d'ingrédients et des unités.
 * Toutes les quantités sont stockées dans une unité de base : g, ml ou piece.
 */

export type BaseUnit = 'g' | 'ml' | 'piece';

const UNIT_ALIASES: Record<string, { unit: BaseUnit; factor: number }> = {
	mg: { unit: 'g', factor: 0.001 },
	g: { unit: 'g', factor: 1 },
	gr: { unit: 'g', factor: 1 },
	gramme: { unit: 'g', factor: 1 },
	grammes: { unit: 'g', factor: 1 },
	kg: { unit: 'g', factor: 1000 },
	kilo: { unit: 'g', factor: 1000 },
	kilos: { unit: 'g', factor: 1000 },
	ml: { unit: 'ml', factor: 1 },
	cl: { unit: 'ml', factor: 10 },
	dl: { unit: 'ml', factor: 100 },
	l: { unit: 'ml', factor: 1000 },
	litre: { unit: 'ml', factor: 1000 },
	litres: { unit: 'ml', factor: 1000 },
	cs: { unit: 'ml', factor: 15 },
	'c.s': { unit: 'ml', factor: 15 },
	'c.a.s': { unit: 'ml', factor: 15 },
	cas: { unit: 'ml', factor: 15 },
	cuillere_soupe: { unit: 'ml', factor: 15 },
	cc: { unit: 'ml', factor: 5 },
	'c.c': { unit: 'ml', factor: 5 },
	'c.a.c': { unit: 'ml', factor: 5 },
	cac: { unit: 'ml', factor: 5 },
	cuillere_cafe: { unit: 'ml', factor: 5 },
	piece: { unit: 'piece', factor: 1 },
	pieces: { unit: 'piece', factor: 1 },
	pc: { unit: 'piece', factor: 1 },
	pcs: { unit: 'piece', factor: 1 },
	u: { unit: 'piece', factor: 1 },
	unite: { unit: 'piece', factor: 1 },
	unites: { unit: 'piece', factor: 1 },
	'': { unit: 'piece', factor: 1 }
};

export const UNIT_CHOICES: { value: string; label: string }[] = [
	{ value: 'piece', label: 'pièce(s)' },
	{ value: 'g', label: 'g' },
	{ value: 'kg', label: 'kg' },
	{ value: 'ml', label: 'ml' },
	{ value: 'cl', label: 'cl' },
	{ value: 'l', label: 'L' }
];

export function stripAccents(s: string): string {
	return s
		.replace(/œ/g, 'oe')
		.replace(/Œ/g, 'OE')
		.replace(/æ/g, 'ae')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
}

/** Clé de rapprochement : « Tomates cerises » → « tomate cerise » */
export function nameKey(name: string): string {
	return stripAccents(name.toLowerCase())
		.replace(/[’']/g, ' ')
		.replace(/[^a-z0-9 ]+/g, ' ')
		.split(/\s+/)
		.filter((w) => w && !['de', 'du', 'des', 'd', 'le', 'la', 'les', 'l', 'un', 'une', 'en'].includes(w))
		.map((w) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w))
		.join(' ')
		.trim();
}

/** Convertit (quantité, unité saisie) vers l'unité de base */
export function toBase(quantity: number, unit: string): { quantity: number; unit: BaseUnit } {
	const key = stripAccents(unit.toLowerCase().trim()).replace(/\.$/, '').replace(/\s+/g, '_');
	const alias = UNIT_ALIASES[key] ?? UNIT_ALIASES[key.replace(/_.*$/, '')];
	if (!alias) return { quantity, unit: 'piece' };
	return { quantity: round(quantity * alias.factor), unit: alias.unit };
}

export function round(n: number, decimals = 2): number {
	const f = 10 ** decimals;
	return Math.round(n * f) / f;
}

/** Affichage lisible : 1500 g → « 1,5 kg », 3 piece → « 3 » */
export function formatQuantity(quantity: number | null | undefined, unit: string): string {
	if (quantity == null) return '';
	const fmt = (n: number) => round(n).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
	if (unit === 'g') return quantity >= 1000 ? `${fmt(quantity / 1000)} kg` : `${fmt(quantity)} g`;
	if (unit === 'ml') return quantity >= 1000 ? `${fmt(quantity / 1000)} L` : quantity >= 100 && quantity % 10 === 0 ? `${fmt(quantity / 10)} cl` : `${fmt(quantity)} ml`;
	return fmt(quantity);
}

/**
 * Analyse une quantité textuelle (Open Food Facts, saisie libre) :
 * « 500 g », « 1,5L », « 6 x 125 g », « 2 » …
 */
export function parseQuantityText(text: string | null | undefined): { quantity: number; unit: BaseUnit } | null {
	if (!text) return null;
	const t = stripAccents(text.toLowerCase()).replace(',', '.');
	const multi = t.match(/(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*([a-z.]*)/);
	if (multi) {
		const base = toBase(Number(multi[1]) * Number(multi[2]), multi[3]);
		return base;
	}
	const m = t.match(/(\d+(?:\.\d+)?)\s*([a-z.]*)/);
	if (!m) return null;
	return toBase(Number(m[1]), m[2]);
}

/** Deux noms désignent-ils le même produit ? (« lait » ↔ « lait demi ecreme ») */
export function sameIngredient(stockKey: string, ingredientKey: string): boolean {
	if (!stockKey || !ingredientKey) return false;
	return (
		stockKey === ingredientKey ||
		stockKey.startsWith(ingredientKey + ' ') ||
		ingredientKey.startsWith(stockKey + ' ')
	);
}

export interface Need {
	name: string;
	nameKey: string;
	quantity: number | null;
	unit: string;
}

export interface Have {
	nameKey: string;
	quantity: number;
	unit: string;
}

/**
 * Calcul différentiel de la liste de courses :
 * agrège les besoins par (ingrédient, unité) puis retranche le stock disponible.
 */
export function computeMissing(needs: Need[], stock: Have[]): Need[] {
	const agg = new Map<string, Need>();
	for (const n of needs) {
		const k = `${n.nameKey}|${n.unit}`;
		const cur = agg.get(k);
		if (!cur) agg.set(k, { ...n });
		else if (cur.quantity != null && n.quantity != null) cur.quantity = round(cur.quantity + n.quantity);
		else cur.quantity = cur.quantity ?? n.quantity;
	}

	const remaining = stock.map((s) => ({ ...s }));
	const missing: Need[] = [];
	for (const need of agg.values()) {
		const matches = remaining.filter((s) => s.unit === need.unit && sameIngredient(s.nameKey, need.nameKey));
		if (need.quantity == null) {
			// quantité non précisée : on ne l'achète que si rien n'est en stock
			if (!matches.some((s) => s.quantity > 0) && !hasAnyStock(remaining, need.nameKey)) missing.push(need);
			continue;
		}
		let left = need.quantity;
		for (const s of matches) {
			if (left <= 0) break;
			const used = Math.min(s.quantity, left);
			s.quantity = round(s.quantity - used);
			left = round(left - used);
		}
		if (left > 0) missing.push({ ...need, quantity: left });
	}
	return missing.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

function hasAnyStock(stock: Have[], key: string) {
	return stock.some((s) => s.quantity > 0 && sameIngredient(s.nameKey, key));
}
