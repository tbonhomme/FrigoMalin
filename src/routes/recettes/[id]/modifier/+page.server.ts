import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { parseTagsColumn } from '$lib/recipe-tags';
import { getRecipe, parseRecipePayload, updateRecipe } from '$lib/server/recipes';
import { stockForPicker } from '$lib/server/stock';
import { photoMeta } from '$lib/server/photos';
import { communityBlockReason } from '$lib/community';
import { refreshCommunityPhoto, unshareFromCommunity } from '$lib/server/community';

export const load: PageServerLoad = async ({ locals, url, params, platform }) => {
	const { household, db } = requireHousehold(locals, url);
	const [recipe, stock] = await Promise.all([getRecipe(db, household.id, params.id), stockForPicker(db, household.id)]);
	if (!recipe) error(404, 'Recette introuvable');
	const { credit, source } = await photoMeta(platform?.env.BUCKET, recipe.photoKey);
	// Recettes numérisées avant cette version : leur photo est celle du magazine
	const magazinePhotoKey =
		recipe.magazinePhotoKey ?? (recipe.source === 'magazine' && (source === null || source === 'magazine') ? recipe.photoKey : null);
	return {
		stock,
		photoCredit: credit,
		id: recipe.id,
		recipe: {
			title: recipe.title,
			servings: recipe.servings,
			steps: recipe.steps.split('\n').filter(Boolean),
			ingredients: recipe.ingredients.map((i) => ({ name: i.name, quantity: i.quantity, unit: i.unit })),
			source: recipe.source,
			sourceUrl: recipe.sourceUrl,
			tags: parseTagsColumn(recipe.tags),
			photoKey: recipe.photoKey,
			magazinePhotoKey
		}
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, params, platform }) => {
		const { household, db } = requireHousehold(locals, url);
		const input = parseRecipePayload((await request.formData()).get('payload'));
		if (typeof input === 'string') return fail(400, { message: input });
		const existing = await getRecipe(db, household.id, params.id);
		if (!existing) error(404, 'Recette introuvable');
		await updateRecipe(db, household.id, params.id, input, platform?.env.BUCKET);
		// Une adresse d'origine ajoutée = recette d'un site : elle quitte la communauté (droits d'auteur)
		if (existing.communityAt) {
			if (communityBlockReason(existing.source, input.sourceUrl)) await unshareFromCommunity(db, params.id, household.id);
			else await refreshCommunityPhoto(db, platform?.env.BUCKET, household.id, params.id);
		}
		redirect(303, `/recettes/${params.id}`);
	}
};
