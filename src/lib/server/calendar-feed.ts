import { and, eq, gte, lte } from 'drizzle-orm';
import type { Database } from './db';
import { appSettings, households, mealPlans, recipes } from './db/schema';
import { addDays, toISODate } from '$lib/dates';
import type { CalendarMeal } from '$lib/calendar';

/**
 * Lien d'abonnement privé à l'agenda des repas d'une famille.
 * Deux réglages : calendar:<famille> → jeton, et calendar-token:<jeton> → famille.
 */
const byHousehold = (id: string) => `calendar:${id}`;
const byToken = (token: string) => `calendar-token:${token}`;

function newToken() {
	const bytes = crypto.getRandomValues(new Uint8Array(24));
	return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function getCalendarToken(db: Database, householdId: string) {
	const row = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, byHousehold(householdId))).get();
	return row?.value ?? null;
}

/** Crée le lien, ou le remplace : l'ancien cesse alors de fonctionner */
export async function renewCalendarToken(db: Database, householdId: string) {
	const old = await getCalendarToken(db, householdId);
	const token = newToken();
	const now = new Date();
	await db.batch([
		...(old ? [db.delete(appSettings).where(eq(appSettings.key, byToken(old)))] : []),
		db.insert(appSettings).values({ key: byToken(token), value: householdId, updatedAt: now }),
		db
			.insert(appSettings)
			.values({ key: byHousehold(householdId), value: token, updatedAt: now })
			.onConflictDoUpdate({ target: appSettings.key, set: { value: token, updatedAt: now } })
	] as unknown as [never, ...never[]]);
	return token;
}

export async function revokeCalendarToken(db: Database, householdId: string) {
	const old = await getCalendarToken(db, householdId);
	if (!old) return;
	await db.batch([
		db.delete(appSettings).where(eq(appSettings.key, byToken(old))),
		db.delete(appSettings).where(eq(appSettings.key, byHousehold(householdId)))
	]);
}

/** Repas de la famille liée au jeton, d'un mois en arrière à six mois en avant ; null si le jeton est inconnu */
export async function mealsForToken(db: Database, token: string, origin: string) {
	if (!/^[a-f0-9]{48}$/.test(token)) return null;
	const link = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, byToken(token))).get();
	if (!link) return null;
	const household = await db.select({ id: households.id, name: households.name }).from(households).where(eq(households.id, link.value)).get();
	if (!household) return null;
	const today = new Date();
	const rows = await db
		.select({ id: mealPlans.id, date: mealPlans.date, slot: mealPlans.slot, note: mealPlans.note, servings: mealPlans.servings, recipeId: mealPlans.recipeId, recipeTitle: recipes.title })
		.from(mealPlans)
		.leftJoin(recipes, eq(recipes.id, mealPlans.recipeId))
		.where(
			and(
				eq(mealPlans.householdId, household.id),
				gte(mealPlans.date, toISODate(addDays(today, -31))),
				lte(mealPlans.date, toISODate(addDays(today, 183)))
			)
		);
	const meals: CalendarMeal[] = rows
		.filter((r) => r.recipeTitle || r.note)
		.map((r) => ({
			id: r.id,
			date: r.date,
			slot: r.slot,
			title: r.recipeTitle ?? r.note ?? '',
			servings: r.servings,
			url: r.recipeId ? `${origin}/recettes/${r.recipeId}` : null
		}));
	return { household, meals };
}
