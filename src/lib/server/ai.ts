/**
 * Accès à Workers AI.
 * Les identifiants de modèles sont configurables dans wrangler.jsonc (vars
 * AI_MODEL_VISION et AI_MODEL_TEXT) car le catalogue évolue souvent.
 */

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
}

const DEFAULT_MODEL = '@cf/deepseek-ai/deepseek-v4.1-flash-1214';

const RECIPE_SHAPE = `{"title": string, "servings": number, "ingredients": [{"name": string, "quantity": number | null, "unit": "g" | "kg" | "ml" | "cl" | "l" | "piece" | "c.s." | "c.c."}], "steps": [string]}`;

type Env = App.Platform['env'];

async function runChat(env: Env, model: string, messages: unknown[], maxTokens = 2500): Promise<string> {
	if (!env.AI) throw new Error('Workers AI indisponible (binding AI manquant)');
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const res: any = await (env.AI as any).run(model, { messages, max_tokens: maxTokens, temperature: 0.3 });
	const out = res?.response ?? res?.choices?.[0]?.message?.content ?? res?.result?.response;
	if (out == null) throw new Error("Réponse vide de l'IA");
	return typeof out === 'string' ? out : JSON.stringify(out);
}

/** Extrait le premier objet JSON d'une réponse (tolère ```json, <think>, texte autour) */
export function extractJson<T>(text: string): T {
	const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
	const start = cleaned.indexOf('{');
	const end = cleaned.lastIndexOf('}');
	if (start === -1 || end <= start) throw new Error("L'IA n'a pas renvoyé de JSON exploitable");
	return JSON.parse(cleaned.slice(start, end + 1)) as T;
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
			.slice(0, 40)
	};
}

/** Numérisation : photo d'une page de magazine → recette structurée */
export async function extractRecipeFromImage(env: Env, bytes: Uint8Array, mime: string): Promise<AiRecipe> {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	const dataUrl = `data:${mime};base64,${btoa(bin)}`;
	const text = await runChat(env, env.AI_MODEL_VISION || DEFAULT_MODEL, [
		{
			role: 'system',
			content: `Tu es un assistant culinaire. Tu lis des pages de magazines de cuisine en français et tu en extrais la recette. Réponds UNIQUEMENT avec un objet JSON de la forme ${RECIPE_SHAPE}. Recopie fidèlement les quantités ; mets null si elle est absente (« sel, poivre »). Une étape par élément de "steps", sans numéro.`
		},
		{
			role: 'user',
			content: [
				{ type: 'text', text: 'Extrais la recette de cette photo.' },
				{ type: 'image_url', image_url: { url: dataUrl } }
			]
		}
	]);
	const recipe = sanitizeRecipe(extractJson<AiRecipe>(text));
	if (!recipe) throw new Error("Aucune recette n'a été reconnue sur la photo");
	return recipe;
}

/** Création sur mesure : idées de recettes à partir du stock du foyer */
export async function generateRecipesFromStock(
	env: Env,
	stock: { name: string; quantity: string; zone: string; urgent: boolean }[],
	wishes: string,
	count = 3
): Promise<AiRecipe[]> {
	const list = stock
		.map((s) => `- ${s.name} (${s.quantity}, ${s.zone}${s.urgent ? ', À CONSOMMER VITE' : ''})`)
		.join('\n');
	const text = await runChat(
		env,
		env.AI_MODEL_TEXT || DEFAULT_MODEL,
		[
			{
				role: 'system',
				content: `Tu es un chef anti-gaspillage. Propose des recettes familiales en français qui utilisent en priorité les ingrédients disponibles, surtout ceux à consommer vite. Tu peux supposer présents sel, poivre, huile et eau. Réponds UNIQUEMENT avec un objet JSON {"recipes": [${RECIPE_SHAPE}]}.`
			},
			{
				role: 'user',
				content: `Ingrédients disponibles :\n${list || '(stock vide)'}\n\n${wishes ? `Envies : ${wishes}\n\n` : ''}Propose ${count} recettes différentes.`
			}
		],
		4000
	);
	const parsed = extractJson<{ recipes?: Partial<AiRecipe>[] }>(text);
	return (parsed.recipes ?? []).map(sanitizeRecipe).filter((r): r is AiRecipe => r !== null);
}
