import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from './db';
import { frequentItems, type Zone } from './db/schema';
import { nameKey } from '$lib/units';

interface Bought {
	name: string;
	quantity: number | null;
	unit: string;
	zone: Zone;
}

/** Retour des courses : chaque article rangé compte un achat de plus (et retient sa quantité et sa zone) */
export async function recordPurchases(db: Database, householdId: string, items: Bought[]) {
	if (!items.length) return;
	const at = new Date();
	// Une requête par article : D1 limite le nombre de paramètres d'une requête
	await db.batch(
		items.map((i) =>
			db
				.insert(frequentItems)
				.values({
					id: crypto.randomUUID(),
					householdId,
					name: i.name,
					nameKey: nameKey(i.name),
					quantity: i.quantity,
					unit: i.unit,
					zone: i.zone,
					timesBought: 1,
					lastBoughtAt: at
				})
				.onConflictDoUpdate({
					target: [frequentItems.householdId, frequentItems.nameKey],
					set: {
						name: i.name,
						quantity: i.quantity,
						unit: i.unit,
						zone: i.zone,
						timesBought: sql`${frequentItems.timesBought} + 1`,
						lastBoughtAt: at
					}
				})
		) as [never, ...never[]]
	);
}

/** Met ou retire le cœur ; crée l'article s'il n'est pas encore connu */
export async function setFavorite(db: Database, householdId: string, item: Bought, favorite: boolean) {
	await db
		.insert(frequentItems)
		.values({
			id: crypto.randomUUID(),
			householdId,
			name: item.name,
			nameKey: nameKey(item.name),
			quantity: item.quantity,
			unit: item.unit,
			zone: item.zone,
			favorite
		})
		.onConflictDoUpdate({ target: [frequentItems.householdId, frequentItems.nameKey], set: { favorite } });
}

export async function listFrequent(db: Database, householdId: string) {
	return db.select().from(frequentItems).where(eq(frequentItems.householdId, householdId)).orderBy(asc(frequentItems.name));
}

export async function getFrequent(db: Database, householdId: string, id: string) {
	return db
		.select()
		.from(frequentItems)
		.where(and(eq(frequentItems.id, id), eq(frequentItems.householdId, householdId)))
		.get();
}

/** Oublier un article (il disparaît des suggestions, son compteur repart de zéro) */
export async function forgetFrequent(db: Database, householdId: string, id: string) {
	await db.delete(frequentItems).where(and(eq(frequentItems.id, id), eq(frequentItems.householdId, householdId)));
}
