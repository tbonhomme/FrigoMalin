import { desc, eq } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { recipeIngredients, recipes } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { parseTagsColumn } from '$lib/recipe-tags';
import { photoSrc } from '$lib/image';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const rows = await db
		.select()
		.from(recipes)
		.where(eq(recipes.householdId, household.id))
		.orderBy(desc(recipes.createdAt));
	const ings = await db
		.select({ recipeId: recipeIngredients.recipeId, nameKey: recipeIngredients.nameKey })
		.from(recipeIngredients)
		.innerJoin(recipes, eq(recipes.id, recipeIngredients.recipeId))
		.where(eq(recipes.householdId, household.id));

	const byRecipe = new Map<string, string[]>();
	for (const i of ings) byRecipe.set(i.recipeId, [...(byRecipe.get(i.recipeId) ?? []), i.nameKey]);

	return {
		recipes: rows.map((r) => ({
			id: r.id,
			title: r.title,
			servings: r.servings,
			source: r.source,
			tags: parseTagsColumn(r.tags),
			photo: photoSrc(r.photoKey),
			ingredientKeys: byRecipe.get(r.id) ?? [],
			shared: Boolean(r.communityAt)
		}))
	};
};
