import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from './db';
import { stockItems, type Zone } from './db/schema';
import { nameKey, round, sameIngredient } from '$lib/units';

export interface NewStock {
	name: string;
	quantity: number;
	unit: string;
	zone: Zone;
	barcode?: string | null;
	photoUrl?: string | null;
	/** Photo prise par le foyer, rangée dans R2 */
	photoKey?: string | null;
	expiresOn?: string | null;
}

/**
 * Ajoute un article au stock du foyer, ou incrémente l'article identique
 * (même nom normalisé, même unité, même zone, même date limite).
 */
export async function addToStock(db: Database, householdId: string, item: NewStock) {
	const key = nameKey(item.name);
	const existing = await db
		.select()
		.from(stockItems)
		.where(
			and(
				eq(stockItems.householdId, householdId),
				eq(stockItems.nameKey, key),
				eq(stockItems.unit, item.unit),
				eq(stockItems.zone, item.zone),
				item.expiresOn ? eq(stockItems.expiresOn, item.expiresOn) : isNull(stockItems.expiresOn)
			)
		)
		.get();

	if (existing) {
		await db
			.update(stockItems)
			.set({
				quantity: round(existing.quantity + item.quantity),
				photoUrl: existing.photoUrl ?? item.photoUrl ?? null,
				photoKey: item.photoKey ?? existing.photoKey ?? null,
				barcode: existing.barcode ?? item.barcode ?? null,
				updatedAt: new Date()
			})
			.where(eq(stockItems.id, existing.id));
		const replacedPhoto = item.photoKey && existing.photoKey && existing.photoKey !== item.photoKey ? existing.photoKey : null;
		return { id: existing.id, merged: true, replacedPhoto };
	}

	const id = crypto.randomUUID();
	await db.insert(stockItems).values({
		id,
		householdId,
		name: item.name,
		nameKey: key,
		quantity: round(item.quantity),
		unit: item.unit,
		zone: item.zone,
		barcode: item.barcode ?? null,
		photoUrl: item.photoUrl ?? null,
		photoKey: item.photoKey ?? null,
		expiresOn: item.expiresOn ?? null
	});
	return { id, merged: false, replacedPhoto: null };
}

/**
 * Déduit une quantité du stock (repas cuisiné). Les articles les plus proches
 * de leur date limite sont consommés en premier ; un article épuisé est supprimé.
 * Renvoie la quantité qui n'a pas pu être déduite.
 */
export async function consumeFromStock(
	db: Database,
	householdId: string,
	ingredientKey: string,
	quantity: number,
	unit: string
): Promise<number> {
	const candidates = (
		await db
			.select()
			.from(stockItems)
			.where(and(eq(stockItems.householdId, householdId), eq(stockItems.unit, unit)))
			.orderBy(sql`${stockItems.expiresOn} IS NULL`, stockItems.expiresOn)
	).filter((s) => sameIngredient(s.nameKey, ingredientKey));

	let left = quantity;
	for (const s of candidates) {
		if (left <= 0) break;
		const used = Math.min(s.quantity, left);
		left = round(left - used);
		const rest = round(s.quantity - used);
		if (rest <= 0) await db.delete(stockItems).where(eq(stockItems.id, s.id));
		else await db.update(stockItems).set({ quantity: rest, updatedAt: new Date() }).where(eq(stockItems.id, s.id));
	}
	return left;
}
