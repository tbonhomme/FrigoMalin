import { and, eq } from 'drizzle-orm';
import type { Database } from './db';
import { shoppingItems, stockItems, type Zone } from './db/schema';
import { guessZone as guessZoneFromName } from '$lib/zone-guess';
import { computeMissing, round, type Need } from '$lib/units';

/** Retrouve la zone où un ingrédient est habituellement rangé */
function guessZone(name: string, key: string, stock: { nameKey: string; zone: Zone }[]): Zone {
	return stock.find((s) => s.nameKey === key)?.zone ?? guessZoneFromName(name) ?? 'frigo';
}

/**
 * Ajoute des besoins à la liste de courses après déduction du stock.
 * Les lignes identiques (même ingrédient + unité, non cochées) sont cumulées.
 * Renvoie le nombre de lignes ajoutées ou mises à jour.
 */
export async function addMissingToShopping(db: Database, householdId: string, needs: Need[], source: 'auto' | 'manuel' = 'auto') {
	const stock = await db
		.select({ nameKey: stockItems.nameKey, quantity: stockItems.quantity, unit: stockItems.unit, zone: stockItems.zone })
		.from(stockItems)
		.where(eq(stockItems.householdId, householdId));
	const missing = computeMissing(needs, stock);
	if (!missing.length) return 0;

	const current = await db
		.select()
		.from(shoppingItems)
		.where(and(eq(shoppingItems.householdId, householdId), eq(shoppingItems.checked, false)));

	const ops = [];
	for (const m of missing) {
		const same = current.find((c) => c.nameKey === m.nameKey && c.unit === m.unit);
		if (same) {
			// La liste reflète déjà ce besoin : on garde la quantité la plus élevée
			// pour ne pas doubler les courses à chaque régénération
			const q = same.quantity != null && m.quantity != null ? Math.max(same.quantity, m.quantity) : (same.quantity ?? m.quantity);
			// Un article mis de côté redevient utile tout de suite : il revient dans les courses
			if (q !== same.quantity || same.later)
				ops.push(
					db
						.update(shoppingItems)
						.set({ quantity: q == null ? null : round(q), later: false })
						.where(eq(shoppingItems.id, same.id))
				);
			continue;
		}
		ops.push(
			db.insert(shoppingItems).values({
				id: crypto.randomUUID(),
				householdId,
				name: m.name,
				nameKey: m.nameKey,
				quantity: m.quantity,
				unit: m.unit,
				zone: guessZone(m.name, m.nameKey, stock),
				source
			})
		);
	}
	if (ops.length) await db.batch(ops as [(typeof ops)[number], ...typeof ops]);
	return ops.length;
}
