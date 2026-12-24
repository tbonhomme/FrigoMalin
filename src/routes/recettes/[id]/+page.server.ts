import { notifyFamily } from '$lib/server/notifications';
import { error, fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { recipes, SLOTS, stockItems, type Slot } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { getRecipe } from '$lib/server/recipes';
import { planMeal } from '$lib/server/meals';
import { addMissingToShopping } from '$lib/server/shopping';
import { computeMissing } from '$lib/units';
import { toISODate } from '$lib/dates';
import { parseTagsColumn } from '$lib/recipe-tags';
import { deletePhoto, photoMeta, shareImageKey } from '$lib/server/photos';
import { photoSrc } from '$lib/image';
import { communityBlockReason } from '$lib/community';
import { shareWithCommunity, unshareFromCommunity } from '$lib/server/community';
import { listItemPrices, priceOf, setItemPrice } from '$lib/server/item-prices';
import { isoDateOrNull, quantityOf, str } from '$lib/server/forms';

export const load: PageServerLoad = async ({ locals, url, params, platform }) => {
	const { household, db } = requireHousehold(locals, url);
	const recipe = await getRecipe(db, household.id, params.id);
	if (!recipe) error(404, 'Recette introuvable');

	const { credit: photoCredit } = await photoMeta(platform?.env.BUCKET, recipe.photoKey);
	const stock = await db
		.select({ nameKey: stockItems.nameKey, quantity: stockItems.quantity, unit: stockItems.unit })
		.from(stockItems)
		.where(eq(stockItems.householdId, household.id));

	const prices = await listItemPrices(db, household.id);
	// Ingrédients manquants pour la recette telle quelle
	const missing = new Set(
		computeMissing(
			recipe.ingredients.map((i) => ({ name: i.name, nameKey: i.nameKey, quantity: i.quantity, unit: i.unit })),
			stock
		).map((m) => `${m.nameKey}|${m.unit}`)
	);

	return {
		recipe: {
			id: recipe.id,
			title: recipe.title,
			servings: recipe.servings,
			source: recipe.source,
			sourceUrl: recipe.sourceUrl,
			tags: parseTagsColumn(recipe.tags),
			photo: photoSrc(recipe.photoKey),
			photoCredit,
			community: {
				shared: Boolean(recipe.communityAt),
				blocked: household.demoExpiresAt ? 'Le partage avec la communauté est désactivé dans la démo' : communityBlockReason(recipe.source, recipe.sourceUrl),
				hasPhoto: Boolean(recipe.photoKey),
				photoShown: Boolean(recipe.communityPhotoKey)
			},
			steps: recipe.steps.split('\n').filter(Boolean),
			ingredients: recipe.ingredients.map((i) => ({
				name: i.name,
				nameKey: i.nameKey,
				quantity: i.quantity,
				unit: i.unit,
				inStock: !missing.has(`${i.nameKey}|${i.unit}`)
			}))
		},
		prices,
		today: toISODate(new Date())
	};
};

export const actions: Actions = {
	/** Prix payé pour une quantité d'un ingrédient (coût de la recette) */
	prix: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const name = str(form, 'name', 120);
		const price = priceOf(form);
		const q = quantityOf(form);
		if (!name || !price || !q || q.quantity <= 0) return fail(400, { message: 'Indiquez un prix et une quantité' });
		await setItemPrice(db, household.id, { name, price, quantity: q.quantity, unit: q.unit });
		return { ok: `Prix de « ${name} » enregistré` };
	},
	planifier: async ({ request, locals, url, params }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const date = isoDateOrNull(form.get('date'));
		const slot = String(form.get('slot')) as Slot;
		const servings = Number(form.get('servings')) || null;
		if (!date || !SLOTS.includes(slot)) return fail(400, { message: 'Choisissez un jour et un créneau' });
		const recipe = await getRecipe(db, household.id, params.id);
		if (!recipe) error(404, 'Recette introuvable');
		await planMeal(db, household.id, user.id, { date, slot, recipeId: recipe.id, note: null, servings });
		redirect(303, `/agenda?semaine=${date}`);
	},
	courses: async ({ request, locals, url, params }) => {
		const { household, db, user } = requireHousehold(locals, url);
		const servings = Number((await request.formData()).get('servings')) || null;
		const recipe = await getRecipe(db, household.id, params.id);
		if (!recipe) error(404, 'Recette introuvable');
		const factor = servings ? servings / recipe.servings : 1;
		const n = await addMissingToShopping(
			db,
			household.id,
			recipe.ingredients.map((i) => ({
				name: i.name,
				nameKey: i.nameKey,
				quantity: i.quantity == null ? null : i.quantity * factor,
				unit: i.unit
			}))
		);
		if (n) await notifyFamily(db, household.id, user, 'courses', `a ajouté ${n} article${n > 1 ? 's' : ''} à la liste de courses pour « ${recipe.title} »`);
		return { ok: n ? `${n} article(s) ajouté(s) à la liste de courses` : 'Tout est déjà en stock ou sur la liste 👍' };
	},
	communaute: async ({ request, locals, url, params, platform }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const attested = (await request.formData()).get('atteste') === 'oui';
		const err = await shareWithCommunity(db, platform?.env.BUCKET, household.id, params.id, user.name, attested);
		if (err) return fail(400, { message: err });
		return { ok: 'Recette partagée avec la communauté : toutes les familles FrigoMalin peuvent la voir et la copier 🎉' };
	},
	retirer: async ({ locals, url, params }) => {
		const { household, db } = requireHousehold(locals, url);
		await unshareFromCommunity(db, params.id, household.id);
		return { ok: 'Recette retirée de la communauté : elle reste dans votre carnet.' };
	},
	supprimer: async ({ locals, url, params, platform }) => {
		const { household, db } = requireHousehold(locals, url);
		const recipe = await getRecipe(db, household.id, params.id);
		if (!recipe) error(404, 'Recette introuvable');
		await db.delete(recipes).where(and(eq(recipes.id, recipe.id), eq(recipes.householdId, household.id)));
		await deletePhoto(platform?.env.BUCKET, recipe.photoKey);
		if (recipe.magazinePhotoKey !== recipe.photoKey) await deletePhoto(platform?.env.BUCKET, recipe.magazinePhotoKey);
		await deletePhoto(platform?.env.BUCKET, shareImageKey(household.id, recipe.id));
		redirect(303, '/recettes');
	}
};
