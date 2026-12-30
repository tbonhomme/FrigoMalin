import { error, fail } from '@sveltejs/kit';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { mealPlans, recipes, SLOTS, type Slot } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { clearMeal, planMeal } from '$lib/server/meals';
import { createRecipe, getRecipe } from '$lib/server/recipes';
import { consumeFromStock } from '$lib/server/stock';
import { shoppingFromRange } from '$lib/server/week';
import { isoDateOrNull, str } from '$lib/server/forms';
import { getCalendarToken, renewCalendarToken, revokeCalendarToken } from '$lib/server/calendar-feed';
import { addDays, mondayOf, parseISODate, toISODate, weekDays } from '$lib/dates';

const NEW_RECIPE = '__nouvelle__';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const monday = mondayOf(parseISODate(url.searchParams.get('semaine')) ?? new Date());
	const days = weekDays(monday);

	const [plans, recipeList, calendarToken] = await Promise.all([
		db
			.select({
				id: mealPlans.id,
				date: mealPlans.date,
				slot: mealPlans.slot,
				note: mealPlans.note,
				servings: mealPlans.servings,
				doneAt: mealPlans.doneAt,
				recipeId: mealPlans.recipeId,
				recipeTitle: recipes.title
			})
			.from(mealPlans)
			.leftJoin(recipes, eq(recipes.id, mealPlans.recipeId))
			.where(and(eq(mealPlans.householdId, household.id), gte(mealPlans.date, days[0]), lte(mealPlans.date, days[6]))),
		db
			.select({ id: recipes.id, title: recipes.title, servings: recipes.servings })
			.from(recipes)
			.where(eq(recipes.householdId, household.id))
			.orderBy(asc(recipes.title)),
		getCalendarToken(db, household.id)
	]);

	return {
		days,
		today: toISODate(new Date()),
		prevWeek: toISODate(addDays(monday, -7)),
		nextWeek: toISODate(addDays(monday, 7)),
		plans: plans.map((p) => ({ ...p, done: Boolean(p.doneAt), doneAt: undefined })),
		recipes: recipeList,
		origin: url.origin,
		feedUrl: calendarToken ? `${url.origin}/calendrier/${calendarToken}.ics` : null
	};
};

export const actions: Actions = {
	planifier: async ({ request, locals, url }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const date = isoDateOrNull(form.get('date'));
		const slot = String(form.get('slot')) as Slot;
		let recipeId = str(form, 'recipeId') || null;
		const note = str(form, 'note', 200) || null;
		const servings = Math.min(Math.max(Math.round(Number(form.get('servings')) || 0), 0), 30) || null;
		if (!date || !SLOTS.includes(slot)) return fail(400, { message: 'Créneau invalide' });

		// « + Nouvelle recette… » : la recette est créée avec son seul titre, à compléter ensuite
		let newRecipeId: string | null = null;
		if (recipeId === NEW_RECIPE) {
			const title = str(form, 'newTitle', 200);
			if (!title) return fail(400, { message: 'Donnez un nom à la nouvelle recette' });
			recipeId = newRecipeId = await createRecipe(db, household.id, user.id, {
				title,
				servings: servings ?? 4,
				ingredients: [],
				steps: [],
				source: 'manuel',
				tags: [],
				photoKey: null
			});
		}

		if (!recipeId && !note) return fail(400, { message: 'Choisissez une recette ou écrivez une note' });
		if (recipeId && !newRecipeId && !(await getRecipe(db, household.id, recipeId)))
			return fail(404, { message: 'Recette introuvable' });
		await planMeal(db, household.id, user.id, { date, slot, recipeId, note: recipeId ? null : note, servings });
		if (newRecipeId) return { ok: 'Recette ajoutée au carnet et au menu.', newRecipeId };
		return {};
	},
	vider: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		await clearMeal(db, household.id, str(await request.formData(), 'id'));
		return {};
	},
	realise: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const id = str(await request.formData(), 'id');
		const plan = await db
			.select()
			.from(mealPlans)
			.where(and(eq(mealPlans.id, id), eq(mealPlans.householdId, household.id)))
			.get();
		if (!plan) error(404, 'Repas introuvable');
		if (plan.doneAt) return { ok: 'Repas déjà marqué comme réalisé' };

		let short = 0;
		if (plan.recipeId) {
			const recipe = await getRecipe(db, household.id, plan.recipeId);
			if (recipe) {
				const factor = plan.servings ? plan.servings / recipe.servings : 1;
				for (const ing of recipe.ingredients) {
					if (ing.quantity == null) continue;
					const left = await consumeFromStock(db, household.id, ing.nameKey, ing.quantity * factor, ing.unit);
					if (left > 0) short++;
				}
			}
		}
		await db.update(mealPlans).set({ doneAt: new Date() }).where(eq(mealPlans.id, id));
		return {
			ok: plan.recipeId
				? `Bon appétit ! Le stock a été mis à jour${short ? ` (${short} ingrédient(s) n'étaient pas en stock)` : ''}.`
				: 'Repas marqué comme réalisé'
		};
	},
	courses: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const from = isoDateOrNull(form.get('from'));
		const to = isoDateOrNull(form.get('to'));
		if (!from || !to) return fail(400, { message: 'Période invalide' });
		const { meals, added } = await shoppingFromRange(db, household.id, from, to);
		if (!meals) return { ok: 'Aucune recette planifiée à préparer sur cette période.' };
		return { ok: added ? `${added} article(s) ajouté(s) à la liste de courses.` : 'Tout le nécessaire est déjà en stock ou sur la liste 👍', courses: true };
	},
	/** Google Agenda : crée (ou remplace) le lien d'abonnement privé */
	calendrier: async ({ locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const had = await getCalendarToken(db, household.id);
		await renewCalendarToken(db, household.id);
		return { ok: had ? 'Nouveau lien créé : l’ancien ne fonctionne plus.' : 'Lien d’abonnement créé.' };
	},
	calendrierStop: async ({ locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		await revokeCalendarToken(db, household.id);
		return { ok: 'Lien d’abonnement supprimé : Google Agenda ne recevra plus les repas.' };
	}
};
