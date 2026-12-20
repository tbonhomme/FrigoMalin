import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { isValidBarcode, lookupProduct } from '$lib/server/off';

export const GET: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { db } = requireHousehold(locals);
	if (!isValidBarcode(params.code)) error(400, 'Code-barres invalide');
	try {
		const product = await lookupProduct(db, params.code, platform?.env.OFF_USER_AGENT || 'FrigoMalin/0.1');
		return json(product);
	} catch (e) {
		error(502, e instanceof Error ? e.message : 'Open Food Facts indisponible');
	}
};
