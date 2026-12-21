import type { OpenPrice } from '$lib/price-compare';

const API = 'https://prices.openfoodfacts.org/api/v1/prices';
/** Mise en cache par Cloudflare : les relevés changent peu dans la journée */
const CACHE_SECONDS = 6 * 3600;

/** Derniers relevés de prix d'un produit en France (Open Prices, lecture libre). */
export async function fetchOpenPrices(barcode: string, userAgent: string): Promise<OpenPrice[]> {
	const params = new URLSearchParams({
		product_code: barcode,
		location__osm_address_country_code: 'FR',
		currency: 'EUR',
		order_by: '-date',
		size: '100'
	});
	let res: Response;
	try {
		res = await fetch(`${API}?${params}`, {
			headers: { 'User-Agent': userAgent, Accept: 'application/json' },
			signal: AbortSignal.timeout(15000),
			cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true }
		} as RequestInit);
	} catch (e) {
		console.error('Open Prices', e);
		throw new Error('Le service de prix Open Prices ne répond pas pour le moment, réessayez plus tard.');
	}
	if (res.status === 429) throw new Error('Le service de prix est saturé, réessayez dans une minute.');
	if (!res.ok) throw new Error('Le service de prix Open Prices est indisponible pour le moment.');
	const body = (await res.json().catch(() => null)) as { items?: OpenPrice[] } | null;
	return Array.isArray(body?.items) ? body.items : [];
}
