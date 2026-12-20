import { and, eq, gte, isNotNull, isNull, lte } from 'drizzle-orm';
import type { Database } from './db';
import { mealPlans, recipes } from './db/schema';
import { ingredientsFor } from './recipes';
import { addMissingToShopping } from './shopping';
import type { Need } from '$lib/units';

/** Besoins en ingrédients des repas non réalisés entre deux dates (incluses) */
export async function needsForRange(db: Database, householdId: string, from: string, to: string): Promise<Need[]> {
	const meals = await db
		.select({ recipeId: mealPlans.recipeId, servings: mealPlans.servings, recipeServings: recipes.servings })
		.from(mealPlans)
		.innerJoin(recipes, eq(recipes.id, mealPlans.recipeId))
		.where(
			and(
				eq(mealPlans.householdId, householdId),
				gte(mealPlans.date, from),
				lte(mealPlans.date, to),
				isNull(mealPlans.doneAt),
				isNotNull(mealPlans.recipeId)
			)
		);
	const ings = await ingredientsFor(db, [...new Set(meals.map((m) => m.recipeId!))]);
	const needs: Need[] = [];
	for (const m of meals) {
		const factor = m.servings ? m.servings / m.recipeServings : 1;
		for (const i of ings.filter((x) => x.recipeId === m.recipeId)) {
			needs.push({ name: i.name, nameKey: i.nameKey, quantity: i.quantity == null ? null : i.quantity * factor, unit: i.unit });
		}
	}
	return needs;
}

export async function shoppingFromRange(db: Database, householdId: string, from: string, to: string) {
	const needs = await needsForRange(db, householdId, from, to);
	return { meals: needs.length, added: await addMissingToShopping(db, householdId, needs) };
}
