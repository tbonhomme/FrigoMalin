import { notifyFamily } from '$lib/server/notifications';
import { fail } from '@sveltejs/kit';
import { and, asc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { shoppingItems } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { addToStock } from '$lib/server/stock';
import { shoppingFromRange } from '$lib/server/week';
import { quantityOf, str, zoneOf } from '$lib/server/forms';
import { addDays, mondayOf, toISODate } from '$lib/dates';
import { nameKey } from '$lib/units';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const items = await db
		.select()
		.from(shoppingItems)
		.where(eq(shoppingItems.householdId, household.id))
		.orderBy(asc(shoppingItems.checked), asc(shoppingItems.name));
	const today = new Date();
	const nextMonday = addDays(mondayOf(today), 7);
	return {
		items: items.map((i) => ({
			id: i.id,
			name: i.name,
			quantity: i.quantity,
			unit: i.unit,
			zone: i.zone,
			checked: i.checked,
			later: i.later,
			source: i.source
		})),
		ranges: {
			current: { from: toISODate(today), to: toISODate(addDays(mondayOf(today), 6)) },
			next: { from: toISODate(nextMonday), to: toISODate(addDays(nextMonday, 6)) }
		}
	};
};

async function own(db: App.Locals['db'], householdId: string, id: string) {
	return db
		.select()
		.from(shoppingItems)
		.where(and(eq(shoppingItems.id, id), eq(shoppingItems.householdId, householdId)))
		.get();
}

export const actions: Actions = {
	ajouter: async ({ request, locals, url }) => {
		const { household, db, user } = requireHousehold(locals, url);
		const form = await request.formData();
		const name = str(form, 'name', 120);
		if (!name) return fail(400, { message: "Indiquez l'article à acheter" });
		const q = quantityOf(form);
		const later = form.get('later') === '1';
		await db.insert(shoppingItems).values({
			id: crypto.randomUUID(),
			householdId: household.id,
			name,
			nameKey: nameKey(name),
			quantity: q && q.quantity > 0 ? q.quantity : null,
			unit: q?.unit ?? 'piece',
			zone: zoneOf(form.get('zone')),
			later,
			source: 'manuel'
		});
		await notifyFamily(db, household.id, user, 'courses', `a ajouté « ${name} » à la liste de courses${later ? ' (prochainement)' : ''}`);
		return {};
	},
	cocher: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const item = await own(db, household.id, str(await request.formData(), 'id'));
		if (!item) return fail(404, { message: 'Article introuvable' });
		await db.update(shoppingItems).set({ checked: !item.checked }).where(eq(shoppingItems.id, item.id));
		return {};
	},
	/** « À acheter prochainement » : met l'article de côté, ou le remet dans les courses */
	plustard: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const item = await own(db, household.id, str(await request.formData(), 'id'));
		if (!item) return fail(404, { message: 'Article introuvable' });
		await db.update(shoppingItems).set({ later: !item.later, checked: false }).where(eq(shoppingItems.id, item.id));
		return {};
	},
	zone: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const item = await own(db, household.id, str(form, 'id'));
		if (!item) return fail(404, { message: 'Article introuvable' });
		await db.update(shoppingItems).set({ zone: zoneOf(form.get('zone')) }).where(eq(shoppingItems.id, item.id));
		return {};
	},
	supprimer: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const id = str(await request.formData(), 'id');
		await db.delete(shoppingItems).where(and(eq(shoppingItems.id, id), eq(shoppingItems.householdId, household.id)));
		return {};
	},
	/** Retour des courses : les articles cochés rejoignent le stock dans leur zone */
	ranger: async ({ locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const checked = await db
			.select()
			.from(shoppingItems)
			.where(
				and(eq(shoppingItems.householdId, household.id), eq(shoppingItems.checked, true), eq(shoppingItems.later, false))
			);
		if (!checked.length) return fail(400, { message: 'Cochez d’abord les articles achetés' });
		for (const item of checked) {
			await addToStock(db, household.id, {
				name: item.name,
				quantity: item.quantity ?? 1,
				unit: item.quantity == null ? 'piece' : item.unit,
				zone: item.zone
			});
		}
		await db
			.delete(shoppingItems)
			.where(
				and(eq(shoppingItems.householdId, household.id), eq(shoppingItems.checked, true), eq(shoppingItems.later, false))
			);
		return { ok: `${checked.length} article(s) rangé(s) dans le stock 🎉` };
	},
	generer: async ({ request, locals, url }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const from = str(form, 'from', 10);
		const to = str(form, 'to', 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return fail(400, { message: 'Période invalide' });
		const { meals, added } = await shoppingFromRange(db, household.id, from, to);
		if (!meals) return { ok: 'Aucune recette planifiée sur cette période : rendez-vous dans l’agenda.' };
		return { ok: added ? `${added} article(s) ajouté(s) d’après l’agenda.` : 'Tout le nécessaire est déjà en stock ou sur la liste 👍' };
	}
};
