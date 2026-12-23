/**
 * Accès à Workers AI.
 * Les identifiants de modèles sont configurables dans wrangler.jsonc (vars
 * AI_MODEL_VISION et AI_MODEL_TEXT) car le catalogue évolue souvent.
 */

import { normalizeTags, TAG_KEYS } from '$lib/recipe-tags';
import { cleanDishDescription, recipeImagePrompt } from '$lib/image-prompt';
import { imageNeurons, textNeurons } from '$lib/ai-usage';

export interface AiIngredient {
	name: string;
	quantity: number | null;
	unit: string;
}

export interface AiRecipe {
	title: string;
	servings: number;
	ingredients: AiIngredient[];
	steps: string[];
	tags: string[];
}

/**
 * Modèles disponibles sur l'offre Workers Free (gratuite). Le premier qui répond
 * est utilisé ; les suivants servent de secours si un modèle est retiré de
 * l'offre gratuite ou saturé. Gemma 4 lit aussi les images.
 */
const DEFAULT_VISION_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-4-scout-17b-16e-instruct'];
const DEFAULT_TEXT_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/zai-org/glm-4.7-flash'];

const RECIPE_SHAPE = `{"title": string, "servings": number, "ingredients": [{"name": string, "quantity": number | null, "unit": "g" | "kg" | "ml" | "cl" | "l" | "piece" | "c.s." | "c.c."}], "steps": [string], "tags": [string]}`;

const TAGS_RULE = `Pour "tags", choisis toutes les catégories qui s'appliquent parmi : ${TAG_KEYS.join(', ')}. Mets toujours "sale" ou "sucre", et le type de plat (apero, entree, plat, dessert…).`;

type Env = App.Platform['env'];

/** Appel IA réussi, transmis à l'appelant pour le suivi de consommation. */
export interface AiCall {
	model: string;
	inputTokens: number;
	outputTokens: number;
	neurons: number;
	/** true si les tokens viennent de la réponse, false s'ils sont estimés */
	measured: boolean;
}
export type OnAiCall = (call: AiCall) => void;

/** Une image envoyée à un modèle vision compte pour environ 1 500 tokens. */
const IMAGE_TOKENS_ESTIMATE = 1500;

/** Estimation grossière (≈ 4 caractères par token) quand l'IA ne renvoie pas `usage`. */
function estimateTokens(messages: unknown[]): number {
	let chars = 0;
	let images = 0;
	for (const m of messages as { content: unknown }[]) {
		if (typeof m.content === 'string') chars += m.content.length;
		else if (Array.isArray(m.content))
			for (const part of m.content as { type: string; text?: string }[]) {
				if (part.type === 'text') chars += part.text?.length ?? 0;
				else images++;
			}
	}
	return Math.ceil(chars / 4) + images * IMAGE_TOKENS_ESTIMATE;
}

/** Extrait l'usage réel de la réponse, sinon l'estime. */
export function callUsage(model: string, messages: unknown[], output: string, usage: unknown): AiCall {
	const u = (usage ?? {}) as { prompt_tokens?: unknown; completion_tokens?: unknown };
	const measured = typeof u.prompt_tokens === 'number' && typeof u.completion_tokens === 'number';
	const inputTokens = measured ? (u.prompt_tokens as number) : estimateTokens(messages);
	const outputTokens = measured ? (u.completion_tokens as number) : Math.ceil(output.length / 4);
	return { model, inputTokens, outputTokens, neurons: textNeurons(model, inputTokens, outputTokens), measured };
}

/** Erreur affichable telle quelle à l'utilisateur (en français). */
export class AiError extends Error {}

/** Traduit les erreurs Workers AI en messages compréhensibles. */
export function friendlyAiError(e: unknown): AiError {
	if (e instanceof AiError) return e;
	const raw = e instanceof Error ? e.message : String(e);
	if (/5035|not available on the Workers Free plan|Upgrade to access/i.test(raw))
		return new AiError("Le modèle d'IA n'est pas inclus dans l'offre gratuite");
	if (/4006|neurons|daily free allocation/i.test(raw))
		return new AiError("Le quota gratuit d'IA du jour est épuisé, réessayez demain");
	if (/3040|429|capacity|rate limit|Too many/i.test(raw))
		return new AiError("L'IA est très sollicitée en ce moment, réessayez dans une minute");
	if (/timeout|timed out|3007|3046/i.test(raw)) return new AiError("L'IA a mis trop de temps à répondre, réessayez");
	if (/5006|5021|image|too large|payload/i.test(raw))
		return new AiError("L'image n'a pas pu être lue : essayez une photo plus nette ou moins lourde");
	return new AiError("L'IA n'a pas pu traiter la demande");
}

const EMPTY_RESPONSE = "L'IA a renvoyé une réponse vide, réessayez";

/** Erreurs pour lesquelles on essaie le modèle de secours (dont une réponse vide). */
const isModelUnavailable = (raw: string) =>
	raw === EMPTY_RESPONSE || /5035|5007|not available|No such model|3040|capacity|deprecated|5018/i.test(raw);

/**
 * Texte de la réponse, quel que soit le format du modèle. Si la réponse finale est vide
 * (réflexion trop longue), on se rabat sur la réflexion quand elle contient le JSON attendu.
 */
export function aiResponseText(res: unknown): string | null {
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const r = res as any;
	const message = r?.choices?.[0]?.message;
	for (const out of [r?.response, message?.content, r?.result?.response]) {
		if (out == null) continue;
		if (typeof out !== 'string') return JSON.stringify(out);
		if (out.trim()) return out;
	}
	const reasoning = message?.reasoning_content ?? message?.reasoning;
	if (typeof reasoning === 'string' && reasoning.includes('{') && reasoning.includes('}')) return reasoning;
	return null;
}

function modelList(configured: string | undefined, defaults: string[]): string[] {
	const list = (configured ?? '')
		.split(',')
		.map((m) => m.trim())
		.filter(Boolean);
	return [...new Set([...list, ...defaults])];
}

async function runChat(
	env: Env,
	models: string[],
	messages: unknown[],
	maxTokens = 2500,
	onCall?: OnAiCall
): Promise<string> {
	if (!env.AI && !env.GROQ_API_KEY) throw new AiError("L'IA n'est pas configurée sur ce serveur");
	let last: unknown = new AiError("L'IA n'est pas configurée sur ce serveur");
	for (const model of env.AI ? models : []) {
		try {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const res: any = await (env.AI as any).run(model, {
				messages,
				max_tokens: maxTokens,
				max_completion_tokens: maxTokens,
				temperature: 0.3,
				// Gemma 4 « réfléchit » avant de répondre : cette réflexion peut consommer tous
				// les tokens et laisser la réponse vide. On la coupe (ignoré par les autres modèles).
				chat_template_kwargs: { enable_thinking: false }
			});
			const text = aiResponseText(res);
			if (text == null) {
				console.error(`Workers AI ${model}: réponse vide`, JSON.stringify(res)?.slice(0, 500));
				throw new AiError(EMPTY_RESPONSE);
			}
			onCall?.(callUsage(model, messages, text, res?.usage));
			return text;
		} catch (e) {
			last = e;
			const raw = e instanceof Error ? e.message : String(e);
			console.error(`Workers AI ${model}:`, raw);
			if (!isModelUnavailable(raw)) break;
		}
	}
	// IA de secours (offre gratuite Groq) : prend le relais quand Workers AI n'a plus de
	// neurones gratuits, est saturé ou ne répond pas
	if (env.GROQ_API_KEY) {
		try {
			return await runGroq(env, messages, maxTokens, onCall);
		} catch (e) {
			console.error('Groq :', e instanceof Error ? e.message : e);
		}
	}
	throw friendlyAiError(last);
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
/** Modèles de l'offre gratuite Groq (le premier lit aussi les images) */
const DEFAULT_GROQ_VISION_MODELS = ['qwen/qwen3.8-27b'];
const DEFAULT_GROQ_TEXT_MODELS = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b'];
/** Préfixe des appels Groq dans le journal : ils ne comptent pas dans les neurones Cloudflare */
export const GROQ_PREFIX = 'groq:';

export function hasImage(messages: unknown[]): boolean {
	return (messages as { content: unknown }[]).some(
		(m) => Array.isArray(m.content) && (m.content as { type?: string }[]).some((p) => p.type === 'image_url')
	);
}

async function runGroq(env: Env, messages: unknown[], maxTokens: number, onCall?: OnAiCall): Promise<string> {
	const models = hasImage(messages)
		? modelList(env.GROQ_MODEL_VISION, DEFAULT_GROQ_VISION_MODELS)
		: modelList(env.GROQ_MODEL_TEXT, DEFAULT_GROQ_TEXT_MODELS);
	let last: unknown;
	for (const model of models) {
		try {
			const res = await fetch(GROQ_URL, {
				method: 'POST',
				headers: { authorization: `Bearer ${env.GROQ_API_KEY}`, 'content-type': 'application/json' },
				body: JSON.stringify({ model, messages, max_completion_tokens: maxTokens, temperature: 0.3 }),
				signal: AbortSignal.timeout(90_000)
			});
			if (!res.ok) throw new Error(`${model} HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
			const data = await res.json();
			const text = aiResponseText(data);
			if (text == null) throw new Error(`${model} : réponse vide`);
			// Compté pour la famille comme le modèle Cloudflare équivalent, mais pas dans les neurones Cloudflare
			const usage = callUsage(DEFAULT_TEXT_MODELS[0], messages, text, (data as { usage?: unknown }).usage);
			onCall?.({ ...usage, model: GROQ_PREFIX + model });
			return text;
		} catch (e) {
			last = e;
			// Clé refusée : inutile d'essayer les autres modèles
			if (e instanceof Error && / HTTP 401 /.test(e.message)) break;
		}
	}
	throw last;
}

/** Extrait le premier objet JSON d'une réponse (tolère ```json, <think>, texte autour) */
export function extractJson<T>(text: string): T {
	const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
	const start = cleaned.indexOf('{');
	const end = cleaned.lastIndexOf('}');
	if (start === -1 || end <= start) throw new AiError("L'IA n'a pas su lire la recette, réessayez avec une autre photo");
	try {
		return JSON.parse(cleaned.slice(start, end + 1)) as T;
	} catch {
		throw new AiError("L'IA a renvoyé une réponse illisible, réessayez");
	}
}

function sanitizeRecipe(r: Partial<AiRecipe> | undefined): AiRecipe | null {
	if (!r || typeof r.title !== 'string' || !r.title.trim()) return null;
	return {
		title: r.title.trim().slice(0, 200),
		servings: Math.min(Math.max(Math.round(Number(r.servings) || 4), 1), 30),
		ingredients: (Array.isArray(r.ingredients) ? r.ingredients : [])
			.filter((i) => i && typeof i.name === 'string' && i.name.trim())
			.slice(0, 60)
			.map((i) => ({
				name: String(i.name).trim().slice(0, 120),
				quantity: i.quantity == null || Number.isNaN(Number(i.quantity)) ? null : Number(i.quantity),
				unit: typeof i.unit === 'string' ? i.unit : 'piece'
			})),
		steps: (Array.isArray(r.steps) ? r.steps : [])
			.map((s) => String(s).trim())
			.filter(Boolean)
			.slice(0, 40),
		tags: normalizeTags(r.tags)
	};
}

/** Numérisation : photo d'une page de magazine → recette structurée */
export async function extractRecipeFromImage(
	env: Env,
	bytes: Uint8Array,
	mime: string,
	onCall?: OnAiCall
): Promise<AiRecipe> {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	const dataUrl = `data:${mime};base64,${btoa(bin)}`;
	const messages = [
		{
			role: 'system',
			content: `Tu es un assistant culinaire. Tu lis des pages de magazines de cuisine en français et tu en extrais la recette. Réponds UNIQUEMENT avec un objet JSON de la forme ${RECIPE_SHAPE}. Recopie fidèlement les quantités ; mets null si elle est absente (« sel, poivre »). Une étape par élément de "steps", sans numéro. ${TAGS_RULE}`
		},
		{
			role: 'user',
			content: [
				{ type: 'text', text: 'Extrais la recette de cette photo.' },
				{ type: 'image_url', image_url: { url: dataUrl } }
			]
		}
	];
	const text = await runChat(env, modelList(env.AI_MODEL_VISION, DEFAULT_VISION_MODELS), messages, 4000, onCall);
	const recipe = sanitizeRecipe(extractJson<AiRecipe>(text));
	if (!recipe) throw new AiError("Aucune recette n'a été reconnue sur la photo");
	return recipe;
}

/** Import par adresse web, quand la page ne décrit pas sa recette en schema.org : l'IA lit le texte de la page. */
export async function extractRecipeFromText(
	env: Env,
	title: string,
	text: string,
	onCall?: OnAiCall
): Promise<AiRecipe> {
	const messages = [
		{
			role: 'system',
			content: `Tu es un assistant culinaire. On te donne le texte d'une page web de recette (menus et publicités possibles autour). Extrais-en la recette, traduite en français si besoin. Réponds UNIQUEMENT avec un objet JSON de la forme ${RECIPE_SHAPE}. Recopie fidèlement les quantités ; mets null si elle est absente. Une étape par élément de "steps", sans numéro. Si la page ne contient pas de recette, réponds {"title": ""}. ${TAGS_RULE}`
		},
		{ role: 'user', content: `Titre de la page : ${title || '(inconnu)'}\n\n${text}` }
	];
	const out = await runChat(env, modelList(env.AI_MODEL_TEXT, DEFAULT_TEXT_MODELS), messages, 2500, onCall);
	const recipe = sanitizeRecipe(extractJson<AiRecipe>(out));
	if (!recipe) throw new AiError("Aucune recette n'a été trouvée sur cette page");
	return recipe;
}

/** Création sur mesure : idées de recettes à partir du stock du foyer */
export async function generateRecipesFromStock(
	env: Env,
	stock: { name: string; quantity: string; zone: string; urgent: boolean }[],
	wishes: string,
	count = 3,
	onCall?: OnAiCall
): Promise<AiRecipe[]> {
	const list = stock
		.map((s) => `- ${s.name} (${s.quantity}, ${s.zone}${s.urgent ? ', À CONSOMMER VITE' : ''})`)
		.join('\n');
	const text = await runChat(
		env,
		modelList(env.AI_MODEL_TEXT, DEFAULT_TEXT_MODELS),
		[
			{
				role: 'system',
				content: `Tu es un chef anti-gaspillage. Propose des recettes familiales en français qui utilisent en priorité les ingrédients disponibles, surtout ceux à consommer vite. Tu peux supposer présents sel, poivre, huile et eau. Réponds UNIQUEMENT avec un objet JSON {"recipes": [${RECIPE_SHAPE}]}. ${TAGS_RULE}`
			},
			{
				role: 'user',
				content: `Ingrédients disponibles :\n${list || '(stock vide)'}\n\n${wishes ? `Envies : ${wishes}\n\n` : ''}Propose ${count} recettes différentes.`
			}
		],
		4000,
		onCall
	);
	const parsed = extractJson<{ recipes?: Partial<AiRecipe>[] }>(text);
	return (parsed.recipes ?? []).map(sanitizeRecipe).filter((r): r is AiRecipe => r !== null);
}

const DEFAULT_IMAGE_MODELS = ['@cf/black-forest-labs/flux-1-schnell'];

/** Photo appétissante générée à partir du titre et des ingrédients (JPEG). */
/** 8 étapes, le maximum de flux-1-schnell : l'image respecte mieux la liste des ingrédients */
const IMAGE_STEPS = 8;

/**
 * Décrit en anglais l'aspect du plat fini (forme, couches, couleurs, plat de service),
 * pour que l'image montre le plat et non ses ingrédients posés côte à côte.
 * Renvoie null en cas d'échec : l'image se fait alors sans cette description.
 */
export async function describeDishForImage(
	env: Env,
	title: string,
	ingredients: string[],
	steps: string[],
	onCall?: OnAiCall
): Promise<string | null> {
	try {
		const text = await runChat(
			env,
			modelList(env.AI_MODEL_TEXT, DEFAULT_TEXT_MODELS),
			[
				{
					role: 'system',
					content:
						'You are a food stylist. From a French recipe, describe in English what the FINISHED dish looks like when served, so a photographer can shoot it. ' +
						'Use the classic version of the dish named in the title (a "parmentier" is a baked gratin with a golden mashed potato layer on top of the filling, a "velouté" is a smooth soup, etc.) and the cooking steps. ' +
						'Say its form, layers or arrangement, textures, colors, and the dish or plate it is served in, in one or two sentences, at most 60 words, starting with "a" or "an". ' +
						'Reply ONLY with JSON {"description": "..."}.'
				},
				{
					role: 'user',
					content:
						`Title: ${title.slice(0, 200)}\n` +
						`Ingredients: ${ingredients.slice(0, 25).join(', ') || '(none)'}\n` +
						`Steps: ${steps.join(' ').slice(0, 1500) || '(none)'}`
				}
			],
			300,
			onCall
		);
		return cleanDishDescription(extractJson<{ description?: string }>(text).description);
	} catch (e) {
		console.error('Description du plat :', e instanceof Error ? e.message : e);
		return null;
	}
}

export async function generateRecipeImage(
	env: Env,
	title: string,
	ingredients: string[],
	onCall?: OnAiCall,
	steps: string[] = []
): Promise<Uint8Array> {
	if (!env.AI) throw new AiError("L'IA n'est pas configurée sur ce serveur");
	const dish = await describeDishForImage(env, title, ingredients, steps, onCall);
	const prompt = recipeImagePrompt(title, ingredients, dish);
	let last: unknown;
	for (const model of modelList(env.AI_MODEL_IMAGE, DEFAULT_IMAGE_MODELS)) {
		try {
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			const res: any = await (env.AI as any).run(model, { prompt, steps: IMAGE_STEPS });
			const b64: unknown = res?.image ?? res?.result?.image;
			if (typeof b64 !== 'string' || !b64) throw new AiError("L'IA n'a pas renvoyé d'image, réessayez");
			const bin = atob(b64);
			const bytes = new Uint8Array(bin.length);
			for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
			onCall?.({ model, inputTokens: 0, outputTokens: 0, neurons: imageNeurons(model, IMAGE_STEPS), measured: false });
			return bytes;
		} catch (e) {
			last = e;
			const raw = e instanceof Error ? e.message : String(e);
			console.error(`Workers AI ${model}:`, raw);
			if (!isModelUnavailable(raw)) break;
		}
	}
	throw friendlyAiError(last);
}
