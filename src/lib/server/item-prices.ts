import { eq } from 'drizzle-orm';
import type { Database } from './db';
import { itemPrices } from './db/schema';
import { nameKey } from '$lib/units';
import { unitPriceOf } from '$lib/pricing';

/** Enregistre le prix payé pour une quantité (unité de base) ; renvoie false si le prix est incohérent */
export async function setItemPrice(
	db: Database,
	householdId: string,
	item: { name: string; price: number; quantity: number; unit: string }
) {
	const unitPrice = unitPriceOf(item.price, item.quantity);
	if (unitPrice == null) return false;
	const now = new Date();
	await db
		.insert(itemPrices)
		.values({ id: crypto.randomUUID(), householdId, name: item.name, nameKey: nameKey(item.name), unit: item.unit, unitPrice, updatedAt: now })
		.onConflictDoUpdate({
			target: [itemPrices.householdId, itemPrices.nameKey, itemPrices.unit],
			set: { name: item.name, unitPrice, updatedAt: now }
		});
	return true;
}

export async function listItemPrices(db: Database, householdId: string) {
	return db
		.select({ name: itemPrices.name, nameKey: itemPrices.nameKey, unit: itemPrices.unit, unitPrice: itemPrices.unitPrice })
		.from(itemPrices)
		.where(eq(itemPrices.householdId, householdId));
}

/** Lit un prix en euros depuis un formulaire (« 2,49 » ou « 2.49 € ») ; null si vide ou invalide */
export function priceOf(form: FormData, key = 'price'): number | null {
	const raw = String(form.get(key) ?? '').replace(',', '.').replace(/[€\s]/g, '');
	if (!raw) return null;
	const n = Number(raw);
	return Number.isFinite(n) && n > 0 && n <= 10_000 ? n : null;
}
