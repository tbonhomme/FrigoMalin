import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isValidBarcode } from '$lib/server/off';
import { fetchOpenPrices } from '$lib/server/prices';
import { comparePrices } from '$lib/price-compare';

/** Comparaison des prix d'un produit entre les grandes enseignes (Open Prices). */
export const GET: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	if (!isValidBarcode(params.code)) error(400, 'Code-barres invalide');
	try {
		const items = await fetchOpenPrices(params.code, platform?.env.OFF_USER_AGENT || 'FrigoMalin/0.1');
		return json(comparePrices(items));
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'Service de prix indisponible');
	}
};
