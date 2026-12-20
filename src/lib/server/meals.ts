import { and, eq } from 'drizzle-orm';
import type { Database } from './db';
import { mealPlans, type Slot } from './db/schema';

/** Place une recette (ou une note) dans un créneau ; remplace le contenu existant */
export async function planMeal(
	db: Database,
	householdId: string,
	userId: string,
	plan: { date: string; slot: Slot; recipeId: string | null; note: string | null; servings: number | null }
) {
	await db
		.insert(mealPlans)
		.values({ id: crypto.randomUUID(), householdId, createdBy: userId, ...plan })
		.onConflictDoUpdate({
			target: [mealPlans.householdId, mealPlans.date, mealPlans.slot],
			set: { recipeId: plan.recipeId, note: plan.note, servings: plan.servings, doneAt: null, createdBy: userId }
		});
}

export async function clearMeal(db: Database, householdId: string, id: string) {
	await db.delete(mealPlans).where(and(eq(mealPlans.id, id), eq(mealPlans.householdId, householdId)));
}
