import { ZONE_LABELS } from '$lib/labels';
import { priceOf, setItemPrice } from '$lib/server/item-prices';
import { notifyFamily } from '$lib/server/notifications';
import { fail } from '@sveltejs/kit';
import { deletePhoto, ownedPhotoKey } from '$lib/server/photos';
import { photoSrc } from '$lib/image';
import { and, asc, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { stockItems } from '$lib/server/db/schema';
import { requireHousehold } from '$lib/server/guards';
import { addToStock } from '$lib/server/stock';
import { isoDateOrNull, quantityOf, str, zoneOf } from '$lib/server/forms';
import { freshness } from '$lib/dates';
import { round } from '$lib/units';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const rows = await db
		.select()
		.from(stockItems)
		.where(eq(stockItems.householdId, household.id))
		.orderBy(asc(stockItems.name));
	return {
		items: rows.map((r) => ({
			id: r.id,
			name: r.name,
			quantity: r.quantity,
			unit: r.unit,
			zone: r.zone,
			expiresOn: r.expiresOn,
			freshness: freshness(r.expiresOn, r.zone),
			photo: photoSrc(r.photoKey) ?? r.photoUrl
		}))
	};
};

export const actions: Actions = {
	ajouter: async ({ request, locals, url, platform }) => {
		const { household, db, user } = requireHousehold(locals, url);
		const form = await request.formData();
		const name = str(form, 'name', 120);
		const q = quantityOf(form);
		if (!name) return fail(400, { message: "Le nom de l'article est obligatoire" });
		if (!q || q.quantity <= 0) return fail(400, { message: 'Indiquez une quantité supérieure à zéro' });
		// Plusieurs paquets identiques : la quantité saisie est celle d'un paquet
		const packs = Math.min(Math.max(Math.round(Number(form.get('packs')) || 1), 1), 99);

		const remoteUrl = str(form, 'photoUrl', 500);

		const res = await addToStock(db, household.id, {
			name,
			quantity: round(q.quantity * packs),
			unit: q.unit,
			zone: zoneOf(form.get('zone')),
			barcode: str(form, 'barcode', 14) || null,
			photoUrl: remoteUrl.startsWith('https://') ? remoteUrl : null,
			photoKey: ownedPhotoKey(household.id, 'stock', form.get('photoKey')),
			expiresOn: isoDateOrNull(form.get('expiresOn'))
		});
		await deletePhoto(platform?.env.BUCKET, res.replacedPhoto);
		// Prix payé (facultatif) pour l'ensemble des paquets : sert au coût des recettes
		const price = priceOf(form);
		if (price) await setItemPrice(db, household.id, { name, price, quantity: round(q.quantity * packs), unit: q.unit });
		const what = packs > 1 ? `${packs} paquets de « ${name} »` : `« ${name} »`;
		await notifyFamily(db, household.id, user, 'stock', `a ajouté ${what} au stock (${ZONE_LABELS[zoneOf(form.get('zone'))].toLowerCase()})`);
		return { ok: res.merged ? `${what} ajouté${packs > 1 ? 's' : ''} : quantité mise à jour` : `${what} ajouté${packs > 1 ? 's' : ''} au stock` };
	},

	quantite: async ({ request, locals, url, platform }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const id = str(form, 'id');
		const item = await db
			.select()
			.from(stockItems)
			.where(and(eq(stockItems.id, id), eq(stockItems.householdId, household.id)))
			.get();
		if (!item) return fail(404, { message: 'Article introuvable' });

		const delta = Number(form.get('delta'));
		const set = form.get('set');
		let next = item.quantity;
		if (set != null && set !== '') next = Number(String(set).replace(',', '.'));
		else if (Number.isFinite(delta)) next = item.quantity + delta;
		if (!Number.isFinite(next)) return fail(400, { message: 'Quantité invalide' });
		next = round(Math.max(0, next));

		// Quantité saisie à zéro : l'article est épuisé, il quitte le stock
		if (next === 0 && set != null && set !== '') {
			await db.delete(stockItems).where(eq(stockItems.id, id));
			await deletePhoto(platform?.env.BUCKET, item.photoKey);
			return { ok: `« ${item.name} » épuisé, retiré du stock` };
		}
		await db.update(stockItems).set({ quantity: next, updatedAt: new Date() }).where(eq(stockItems.id, id));
		return set != null && set !== '' ? { ok: `Quantité de « ${item.name} » mise à jour` } : {};
	},

	modifier: async ({ request, locals, url, platform }) => {
		const { household, db } = requireHousehold(locals, url);
		const form = await request.formData();
		const id = str(form, 'id');
		const item = await db
			.select()
			.from(stockItems)
			.where(and(eq(stockItems.id, id), eq(stockItems.householdId, household.id)))
			.get();
		if (!item) return fail(404, { message: 'Article introuvable' });
		const zone = zoneOf(form.get('zone'));
		const expiresOn = isoDateOrNull(form.get('expiresOn'));

		// Quantité facultative (anciens formulaires) : sinon seuls zone et date changent
		let quantity = item.quantity;
		let unit = item.unit;
		if (form.has('quantity')) {
			const q = quantityOf(form);
			if (!q) return fail(400, { message: 'Quantité invalide' });
			const packs = Math.min(Math.max(Math.round(Number(form.get('packs')) || 1), 1), 99);
			quantity = round(q.quantity * packs);
			unit = q.unit;
		}
		if (quantity === 0) {
			await db.delete(stockItems).where(eq(stockItems.id, id));
			await deletePhoto(platform?.env.BUCKET, item.photoKey);
			return { ok: `« ${item.name} » épuisé, retiré du stock` };
		}
		await db
			.update(stockItems)
			.set({ zone, expiresOn, quantity, unit, updatedAt: new Date() })
			.where(eq(stockItems.id, id));
		return { ok: `« ${item.name} » mis à jour` };
	},

	supprimer: async ({ request, locals, url, platform }) => {
		const { household, db } = requireHousehold(locals, url);
		const id = str(await request.formData(), 'id');
		const item = await db
			.select()
			.from(stockItems)
			.where(and(eq(stockItems.id, id), eq(stockItems.householdId, household.id)))
			.get();
		if (!item) return fail(404, { message: 'Article introuvable' });
		await db.delete(stockItems).where(eq(stockItems.id, id));
		await deletePhoto(platform?.env.BUCKET, item.photoKey);
		return { ok: `« ${item.name} » retiré du stock` };
	}
};
