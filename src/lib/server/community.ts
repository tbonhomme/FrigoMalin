import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { Database } from './db';
import { households, recipeIngredients, recipes } from './db/schema';
import { communityBlockReason } from '$lib/community';

/** Photo montrable dans la communauté : jamais la photo d'une page de magazine */
export function communityPhotoKey(r: { photoKey: string | null; magazinePhotoKey: string | null }) {
	return r.photoKey && r.photoKey !== r.magazinePhotoKey ? r.photoKey : null;
}

/** Partage une recette de la famille avec la communauté. Renvoie un message d'erreur, ou null. */
export async function shareWithCommunity(db: Database, householdId: string, recipeId: string, authorName: string) {
	const r = await db
		.select({ source: recipes.source, sourceUrl: recipes.sourceUrl, demo: households.demoExpiresAt })
		.from(recipes)
		.innerJoin(households, eq(households.id, recipes.householdId))
		.where(and(eq(recipes.id, recipeId), eq(recipes.householdId, householdId)))
		.get();
	if (!r) return 'Recette introuvable';
	if (r.demo) return 'Le partage avec la communauté est désactivé dans la démo';
	const blocked = communityBlockReason(r.source, r.sourceUrl);
	if (blocked) return blocked;
	await db
		.update(recipes)
		.set({ communityAt: new Date(), communityAuthor: authorName.slice(0, 80) })
		.where(and(eq(recipes.id, recipeId), eq(recipes.householdId, householdId)));
	return null;
}

/** Retire une recette de la communauté (par sa famille, ou par le superutilisateur sans householdId) */
export async function unshareFromCommunity(db: Database, recipeId: string, householdId?: string) {
	await db
		.update(recipes)
		.set({ communityAt: null, communityAuthor: null })
		.where(householdId ? and(eq(recipes.id, recipeId), eq(recipes.householdId, householdId)) : eq(recipes.id, recipeId));
}

export async function listCommunity(db: Database) {
	const rows = await db
		.select({
			id: recipes.id,
			householdId: recipes.householdId,
			title: recipes.title,
			servings: recipes.servings,
			tags: recipes.tags,
			photoKey: recipes.photoKey,
			magazinePhotoKey: recipes.magazinePhotoKey,
			author: recipes.communityAuthor,
			at: recipes.communityAt
		})
		.from(recipes)
		.where(isNotNull(recipes.communityAt))
		.orderBy(desc(recipes.communityAt))
		.limit(500);
	const ings = rows.length
		? await db
				.select({ recipeId: recipeIngredients.recipeId, name: recipeIngredients.name })
				.from(recipeIngredients)
				.where(inArray(recipeIngredients.recipeId, rows.map((r) => r.id)))
		: [];
	const byRecipe = new Map<string, string[]>();
	for (const i of ings) byRecipe.set(i.recipeId, [...(byRecipe.get(i.recipeId) ?? []), i.name]);
	return rows.map((r) => ({ ...r, ingredients: byRecipe.get(r.id) ?? [] }));
}

export async function getCommunityRecipe(db: Database, id: string) {
	const r = await db
		.select()
		.from(recipes)
		.where(and(eq(recipes.id, id), isNotNull(recipes.communityAt)))
		.get();
	if (!r) return null;
	const ingredients = await db
		.select()
		.from(recipeIngredients)
		.where(eq(recipeIngredients.recipeId, id))
		.orderBy(recipeIngredients.position);
	return { ...r, ingredients };
}

/** La photo appartient-elle à une recette partagée avec la communauté ? (accès en lecture) */
export async function isCommunityPhoto(db: Database, key: string) {
	const r = await db
		.select({ photoKey: recipes.photoKey, magazinePhotoKey: recipes.magazinePhotoKey })
		.from(recipes)
		.where(and(eq(recipes.photoKey, key), isNotNull(recipes.communityAt)))
		.get();
	return Boolean(r && communityPhotoKey(r));
}

/** Copie une recette de la communauté dans une famille (avec sa photo). Renvoie l'id de la copie. */
export async function copyToHousehold(
	db: Database,
	bucket: R2Bucket | undefined,
	recipeId: string,
	householdId: string,
	userId: string
) {
	const src = await getCommunityRecipe(db, recipeId);
	if (!src) return null;
	const already = await db
		.select({ id: recipes.id })
		.from(recipes)
		.where(and(eq(recipes.householdId, householdId), eq(recipes.copiedFrom, recipeId)))
		.get();
	if (already) return already.id;

	let photoKey: string | null = null;
	const fromKey = communityPhotoKey(src);
	if (bucket && fromKey) {
		const obj = await bucket.get(fromKey).catch(() => null);
		if (obj) {
			const ext = fromKey.split('.').pop() ?? 'webp';
			photoKey = `${householdId}/recettes/${crypto.randomUUID()}.${ext}`;
			await bucket.put(photoKey, await obj.arrayBuffer(), {
				httpMetadata: obj.httpMetadata,
				customMetadata: obj.customMetadata
			});
		}
	}

	const id = crypto.randomUUID();
	await db.batch([
		db.insert(recipes).values({
			id,
			householdId,
			title: src.title,
			servings: src.servings,
			steps: src.steps,
			source: 'communaute',
			tags: src.tags,
			photoKey,
			copiedFrom: src.id,
			createdBy: userId
		}),
		// Une ligne par requête : D1 limite le nombre de paramètres d'une requête
		...src.ingredients.map((i) =>
			db.insert(recipeIngredients).values({
				id: crypto.randomUUID(),
				recipeId: id,
				position: i.position,
				name: i.name,
				nameKey: i.nameKey,
				quantity: i.quantity,
				unit: i.unit
			})
		)
	]);
	return id;
}
