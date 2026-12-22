import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { SLOTS, stockItems, type Slot } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { friendlyAiError, generateRecipesFromStock } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertAiAllowed } from '$lib/server/ai-quota';
import { createRecipe, parseRecipePayload } from '$lib/server/recipes';
import { planMeal } from '$lib/server/meals';
import { isoDateOrNull, str } from '$lib/server/forms';
import { freshness, toISODate } from '$lib/dates';
import { formatQuantity } from '$lib/units';
import { ZONE_LABELS } from '$lib/labels';

async function loadStock(db: App.Locals['db'], householdId: string) {
	const rows = await db.select().from(stockItems).where(eq(stockItems.householdId, householdId));
	return rows.map((r) => {
		const f = freshness(r.expiresOn, r.zone);
		return {
			name: r.name,
			quantity: formatQuantity(r.quantity, r.unit) + (r.unit === 'piece' ? ' pièce(s)' : ''),
			zone: ZONE_LABELS[r.zone],
			urgent: f === 'urgent' || f === 'soon'
		};
	});
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const stock = await loadStock(db, household.id);
	return {
		stockCount: stock.length,
		urgent: stock.filter((s) => s.urgent).map((s) => s.name),
		today: toISODate(new Date())
	};
};

export const actions: Actions = {
	generer: async ({ request, locals, url, platform }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const wishes = str(await request.formData(), 'wishes', 300);
		const stock = await loadStock(db, household.id);
		if (!stock.length) return fail(400, { wishes, message: "Votre stock est vide : ajoutez d'abord quelques articles." });
		try {
			await assertAiAllowed(db, household, platform?.env);
			const ideas = await generateRecipesFromStock(
				platform!.env,
				stock.slice(0, 150),
				wishes,
				3,
				aiUsageRecorder(db, platform, { householdId: household.id, userId: user.id }, 'idees')
			);
			if (!ideas.length) return fail(502, { wishes, message: "L'IA n'a proposé aucune recette. Réessayez." });
			return { wishes, ideas };
		} catch (e) {
			console.error('génération recettes', e);
			return fail(502, { wishes, message: `${friendlyAiError(e).message}.` });
		}
	},
	enregistrer: async ({ request, locals, url }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const input = parseRecipePayload(form.get('payload'));
		if (typeof input === 'string') return fail(400, { message: input });
		const id = await createRecipe(db, household.id, user.id, { ...input, source: 'ia' });

		const date = isoDateOrNull(form.get('date'));
		const slot = String(form.get('slot') ?? '') as Slot;
		if (form.get('plan') === '1' && date && SLOTS.includes(slot)) {
			await planMeal(db, household.id, user.id, { date, slot, recipeId: id, note: null, servings: input.servings });
			redirect(303, `/agenda?semaine=${date}`);
		}
		redirect(303, `/recettes/${id}`);
	}
};
