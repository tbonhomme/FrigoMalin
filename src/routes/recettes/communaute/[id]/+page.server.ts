import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireHousehold, isOwner } from '$lib/server/guards';
import { communityPhotoKey, copyToHousehold, getCommunityRecipe, unshareFromCommunity } from '$lib/server/community';
import { parseTagsColumn } from '$lib/recipe-tags';
import { photoSrc } from '$lib/image';
import { photoMeta } from '$lib/server/photos';
import { and, eq } from 'drizzle-orm';
import { recipes } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ locals, url, params, platform }) => {
	const { household, db } = requireHousehold(locals, url);
	const r = await getCommunityRecipe(db, params.id);
	if (!r) error(404, "Cette recette n'est plus partagée avec la communauté");
	const photoKey = communityPhotoKey(r);
	const { credit } = await photoMeta(platform?.env.BUCKET, photoKey);
	const copy = await db
		.select({ id: recipes.id })
		.from(recipes)
		.where(and(eq(recipes.householdId, household.id), eq(recipes.copiedFrom, r.id)))
		.get();
	return {
		recipe: {
			id: r.id,
			title: r.title,
			servings: r.servings,
			author: r.communityAuthor ?? 'Une famille',
			sharedAt: r.communityAt!.toISOString(),
			tags: parseTagsColumn(r.tags),
			photo: photoSrc(photoKey),
			photoCredit: credit,
			steps: r.steps.split('\n').filter(Boolean),
			ingredients: r.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit }))
		},
		mine: r.householdId === household.id,
		copyId: copy?.id ?? null,
		canModerate: isOwner(locals, platform?.env)
	};
};

export const actions: Actions = {
	copier: async ({ locals, url, params, platform }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const id = await copyToHousehold(db, platform?.env.BUCKET, params.id, household.id, user.id);
		if (!id) return fail(404, { message: "Cette recette n'est plus partagée avec la communauté" });
		redirect(303, `/recettes/${id}`);
	},
	/** Le superutilisateur retire une recette de la communauté (elle reste dans le carnet de sa famille) */
	moderer: async ({ locals, url, params, platform }) => {
		const { db } = requireHousehold(locals, url);
		if (!isOwner(locals, platform?.env)) error(404, 'Introuvable');
		await unshareFromCommunity(db, params.id);
		redirect(303, '/recettes/communaute');
	}
};
