import { redirect } from '@sveltejs/kit';
import { and, eq, count, asc, isNotNull } from 'drizzle-orm';
import type { PageServerLoad } from './$types';
import { households, mealPlans, recipes, shoppingItems, stockItems } from '$lib/server/db/schema';
import { isOwner } from '$lib/server/guards';
import { askFeedback, newFeedbackCount } from '$lib/server/feedback';
import { freshness, toISODate } from '$lib/dates';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) return { landing: true as const };
	if (!locals.household) redirect(303, '/foyer');
	const db = locals.db;
	const hid = locals.household.id;
	const today = toISODate(new Date());

	const [stock, meals, toBuy, recipeCount] = await Promise.all([
		db
			.select({ id: stockItems.id, name: stockItems.name, zone: stockItems.zone, expiresOn: stockItems.expiresOn })
			.from(stockItems)
			.where(eq(stockItems.householdId, hid))
			.orderBy(asc(stockItems.expiresOn)),
		db
			.select({ slot: mealPlans.slot, note: mealPlans.note, recipeId: mealPlans.recipeId, title: recipes.title, doneAt: mealPlans.doneAt })
			.from(mealPlans)
			.leftJoin(recipes, eq(recipes.id, mealPlans.recipeId))
			.where(and(eq(mealPlans.householdId, hid), eq(mealPlans.date, today))),
		db
			.select({ n: count() })
			.from(shoppingItems)
			.where(and(eq(shoppingItems.householdId, hid), eq(shoppingItems.checked, false), eq(shoppingItems.later, false)))
			.get(),
		db.select({ n: count() }).from(recipes).where(eq(recipes.householdId, hid)).get()
	]);

	const owner = isOwner(locals, platform?.env);
	const [askAvis, newAvis] = await Promise.all([
		locals.household.demoExpiresAt ? false : askFeedback(db, locals.user.id),
		owner ? newFeedbackCount(db) : 0
	]);

	const zones = { frigo: 0, congelateur: 0, sec: 0 };
	for (const s of stock) zones[s.zone]++;

	return {
		landing: false as const,
		isAdmin: locals.household.role === 'admin',
		askAvis,
		newAvis,
		// superutilisateur : familles inscrites qui attendent sa validation
		pendingFamilies: isOwner(locals, platform?.env)
			? ((await db.select({ n: count() }).from(households).where(isNotNull(households.pendingSince)).get())?.n ?? 0)
			: 0,
		total: stock.length,
		recipes: recipeCount?.n ?? 0,
		zones,
		urgent: stock
			.map((s) => ({ ...s, freshness: freshness(s.expiresOn, s.zone) }))
			.filter((s) => s.freshness === 'urgent' || s.freshness === 'soon')
			.slice(0, 6),
		meals: {
			midi: meals.find((m) => m.slot === 'midi') ?? null,
			soir: meals.find((m) => m.slot === 'soir') ?? null
		},
		toBuy: toBuy?.n ?? 0
	};
};
