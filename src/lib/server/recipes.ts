import { and, asc, eq, inArray } from 'drizzle-orm';
import type { Database } from './db';
import { recipeIngredients, recipes } from './db/schema';
import type { RecipeInput } from '$lib/recipe-types';
import { nameKey, toBase } from '$lib/units';
import { normalizeTags } from '$lib/recipe-tags';
import { deletePhoto, ownedPhotoKey } from './photos';

/** Valide et nettoie une recette reçue d'un formulaire (champ JSON « payload ») */
export function parseRecipePayload(raw: unknown): RecipeInput | string {
	let data: Partial<RecipeInput>;
	try {
		data = JSON.parse(String(raw ?? ''));
	} catch {
		return 'Recette illisible';
	}
	const title = String(data.title ?? '').trim().slice(0, 200);
	if (!title) return 'Le titre de la recette est obligatoire';
	const ingredients = (Array.isArray(data.ingredients) ? data.ingredients : [])
		.map((i) => ({
			name: String(i?.name ?? '').trim().slice(0, 120),
			quantity: i?.quantity == null || i.quantity === ('' as unknown) || !Number.isFinite(Number(i.quantity)) ? null : Math.max(0, Number(i.quantity)),
			unit: String(i?.unit ?? 'piece')
		}))
		.filter((i) => i.name)
		.slice(0, 80);
	const steps = (Array.isArray(data.steps) ? data.steps : [])
		.map((s) => String(s).trim())
		.filter(Boolean)
		.slice(0, 60);
	const source = data.source === 'magazine' || data.source === 'ia' || data.source === 'web' ? data.source : 'manuel';
	const sourceUrl = typeof data.sourceUrl === 'string' && /^https?:\/\//i.test(data.sourceUrl) ? data.sourceUrl.slice(0, 1000) : null;
	return {
		title,
		servings: Math.min(Math.max(Math.round(Number(data.servings) || 4), 1), 30),
		ingredients,
		steps,
		source,
		sourceUrl,
		tags: normalizeTags(data.tags),
		photoKey: typeof data.photoKey === 'string' ? data.photoKey : null,
		magazinePhotoKey: typeof data.magazinePhotoKey === 'string' ? data.magazinePhotoKey : null
	};
}

function ingredientRows(recipeId: string, input: RecipeInput) {
	return input.ingredients.map((i, position) => {
		const base = i.quantity == null ? { quantity: null, unit: toBase(1, i.unit).unit } : toBase(i.quantity, i.unit);
		return {
			id: crypto.randomUUID(),
			recipeId,
			position,
			name: i.name,
			nameKey: nameKey(i.name),
			quantity: base.quantity,
			unit: base.unit
		};
	});
}

export async function createRecipe(db: Database, householdId: string, userId: string, input: RecipeInput) {
	const id = crypto.randomUUID();
	const rows = ingredientRows(id, input);
	await db.batch([
		db.insert(recipes).values({
			id,
			householdId,
			title: input.title,
			servings: input.servings,
			steps: input.steps.join('\n'),
			source: input.source ?? 'manuel',
			sourceUrl: input.sourceUrl ?? null,
			tags: JSON.stringify(normalizeTags(input.tags)),
			photoKey: ownedPhotoKey(householdId, 'recettes', input.photoKey),
			magazinePhotoKey: ownedPhotoKey(householdId, 'recettes', input.magazinePhotoKey),
			createdBy: userId
		}),
		...(rows.length ? [db.insert(recipeIngredients).values(rows)] : [])
	]);
	return id;
}

export async function updateRecipe(
	db: Database,
	householdId: string,
	id: string,
	input: RecipeInput,
	bucket?: R2Bucket
) {
	const rows = ingredientRows(id, input);
	const before = await db
		.select({ photoKey: recipes.photoKey, magazinePhotoKey: recipes.magazinePhotoKey })
		.from(recipes)
		.where(and(eq(recipes.id, id), eq(recipes.householdId, householdId)))
		.get();
	const photoKey = ownedPhotoKey(householdId, 'recettes', input.photoKey);
	const magazinePhotoKey = ownedPhotoKey(householdId, 'recettes', input.magazinePhotoKey);
	await db.batch([
		db
			.update(recipes)
			.set({
				title: input.title,
				servings: input.servings,
				steps: input.steps.join('\n'),
				tags: JSON.stringify(normalizeTags(input.tags)),
				sourceUrl: input.sourceUrl ?? null,
				photoKey,
				magazinePhotoKey
			})
			.where(and(eq(recipes.id, id), eq(recipes.householdId, householdId))),
		db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)),
		...(rows.length ? [db.insert(recipeIngredients).values(rows)] : [])
	]);
	// Une photo qui n'est plus utilisée ni comme photo ni comme photo du magazine est supprimée
	const kept = new Set([photoKey, magazinePhotoKey]);
	for (const old of new Set([before?.photoKey, before?.magazinePhotoKey])) {
		if (old && !kept.has(old)) await deletePhoto(bucket, old);
	}
}

export async function getRecipe(db: Database, householdId: string, id: string) {
	const recipe = await db
		.select()
		.from(recipes)
		.where(and(eq(recipes.id, id), eq(recipes.householdId, householdId)))
		.get();
	if (!recipe) return null;
	const ingredients = await db
		.select()
		.from(recipeIngredients)
		.where(eq(recipeIngredients.recipeId, id))
		.orderBy(asc(recipeIngredients.position));
	return { ...recipe, ingredients };
}

export async function ingredientsFor(db: Database, recipeIds: string[]) {
	if (!recipeIds.length) return [];
	return db.select().from(recipeIngredients).where(inArray(recipeIngredients.recipeId, recipeIds));
}
