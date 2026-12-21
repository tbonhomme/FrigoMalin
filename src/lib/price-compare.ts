/**
 * Comparaison des prix d'un produit entre les grandes enseignes françaises, à
 * partir des relevés Open Prices (Open Food Facts) : des prix photographiés en
 * rayon ou sur des tickets par les consommateurs. Les enseignes ne publient pas
 * leurs prix ; un produit peut donc n'avoir aucun relevé dans une enseigne.
 */

export interface Chain {
	key: string;
	label: string;
	/** Reconnaît l'enseigne dans la marque ou le nom OpenStreetMap du magasin */
	match: RegExp;
}

/** Enseignes comparées, choisies par Thomas (Auchan exclu). */
export const CHAINS: Chain[] = [
	{ key: 'leclerc', label: 'E.Leclerc', match: /leclerc/i },
	{ key: 'carrefour', label: 'Carrefour', match: /carrefour/i },
	{ key: 'intermarche', label: 'Intermarché', match: /intermarch/i },
	{ key: 'u', label: 'Hyper U / Super U', match: /\b(hyper|super)\s*u\b|^u\s*express\b|syst[eè]me\s*u\b|^march[eé]\s*u\b|^u$/i },
	{ key: 'lidl', label: 'Lidl', match: /\blidl\b/i },
	{ key: 'aldi', label: 'Aldi', match: /\baldi\b/i }
];

/** Au-delà, le prix est signalé comme ancien. */
export const STALE_DAYS = 180;

/** Champs utiles d'un relevé Open Prices (GET /api/v1/prices). */
export interface OpenPrice {
	price: number;
	currency: string;
	date: string;
	price_per?: string | null;
	price_is_discounted?: boolean | null;
	price_without_discount?: number | null;
	location?: {
		osm_brand?: string | null;
		osm_name?: string | null;
		osm_address_city?: string | null;
		osm_address_country_code?: string | null;
		type?: string | null;
	} | null;
}

export interface ChainPrice {
	key: string;
	label: string;
	price: number;
	date: string;
	store: string | null;
	city: string | null;
	discounted: boolean;
	priceWithoutDiscount: number | null;
	ageDays: number;
	stale: boolean;
	/** Nombre de relevés trouvés pour cette enseigne */
	count: number;
	cheapest: boolean;
}

export interface PriceComparison {
	prices: ChainPrice[];
	/** Enseignes sans aucun relevé */
	missing: string[];
	/** Relevés de ces enseignes au total */
	total: number;
}

export function chainOf(loc: OpenPrice['location']): Chain | null {
	if (!loc) return null;
	const hay = [loc.osm_brand, loc.osm_name].filter(Boolean) as string[];
	// Auchan et autres enseignes non suivies : ignorées
	return CHAINS.find((c) => hay.some((h) => c.match.test(h.trim()))) ?? null;
}

const daysBetween = (iso: string, now: Date) =>
	Math.max(0, Math.floor((now.getTime() - new Date(iso + 'T12:00:00Z').getTime()) / 86_400_000));

/** Garde le relevé le plus récent de chaque enseigne et trie du moins cher au plus cher. */
export function comparePrices(items: OpenPrice[], now = new Date()): PriceComparison {
	const byChain = new Map<string, { chain: Chain; latest: OpenPrice; count: number }>();
	let total = 0;
	for (const it of items) {
		if (it.currency !== 'EUR' || !(it.price > 0) || !it.date) continue;
		if (it.price_per && it.price_per !== 'UNIT') continue;
		const country = it.location?.osm_address_country_code;
		if (country && country.toUpperCase() !== 'FR') continue;
		const chain = chainOf(it.location);
		if (!chain) continue;
		total++;
		const cur = byChain.get(chain.key);
		if (!cur) byChain.set(chain.key, { chain, latest: it, count: 1 });
		else {
			cur.count++;
			if (it.date > cur.latest.date) cur.latest = it;
		}
	}

	const prices: ChainPrice[] = [...byChain.values()].map(({ chain, latest, count }) => {
		const ageDays = daysBetween(latest.date, now);
		return {
			key: chain.key,
			label: chain.label,
			price: latest.price,
			date: latest.date,
			store: latest.location?.osm_name ?? null,
			city: latest.location?.osm_address_city ?? null,
			discounted: Boolean(latest.price_is_discounted),
			priceWithoutDiscount: latest.price_without_discount ?? null,
			ageDays,
			stale: ageDays > STALE_DAYS,
			count,
			cheapest: false
		};
	});
	prices.sort((a, b) => a.price - b.price || a.ageDays - b.ageDays);

	// « Le moins cher » parmi les prix récents ; à défaut, parmi tous
	const pool = prices.some((p) => !p.stale) ? prices.filter((p) => !p.stale) : prices;
	if (pool.length > 1) pool[0].cheapest = true;

	return {
		prices,
		missing: CHAINS.filter((c) => !byChain.has(c.key)).map((c) => c.label),
		total
	};
}
