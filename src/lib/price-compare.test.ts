import { describe, expect, it } from 'vitest';
import { chainOf, comparePrices, type OpenPrice } from './price-compare';

const p = (price: number, date: string, brand: string | null, name: string | null = null, extra: Partial<OpenPrice> = {}): OpenPrice => ({
	price,
	currency: 'EUR',
	date,
	location: { osm_brand: brand, osm_name: name, osm_address_city: 'Nantes', osm_address_country_code: 'FR' },
	...extra
});

describe('chainOf', () => {
	it('reconnaît les enseignes', () => {
		expect(chainOf({ osm_brand: 'E.Leclerc' })?.key).toBe('leclerc');
		expect(chainOf({ osm_brand: 'Carrefour Market' })?.key).toBe('carrefour');
		expect(chainOf({ osm_brand: 'Intermarché Super' })?.key).toBe('intermarche');
		expect(chainOf({ osm_brand: 'Hyper U' })?.key).toBe('u');
		expect(chainOf({ osm_brand: 'Super U' })?.key).toBe('u');
		expect(chainOf({ osm_brand: 'U Express' })?.key).toBe('u');
		expect(chainOf({ osm_brand: null, osm_name: 'Lidl' })?.key).toBe('lidl');
		expect(chainOf({ osm_brand: 'ALDI' })?.key).toBe('aldi');
	});
	it('ignore Auchan et les autres', () => {
		expect(chainOf({ osm_brand: 'Auchan' })).toBeNull();
		expect(chainOf({ osm_brand: 'Monoprix' })).toBeNull();
		expect(chainOf({ osm_brand: 'Utile' })).toBeNull();
		expect(chainOf({ osm_brand: 'Biocoop' })).toBeNull();
	});
});

describe('comparePrices', () => {
	const now = new Date('2026-12-21T10:00:00Z');
	it('garde le plus récent par enseigne et trie par prix', () => {
		const r = comparePrices(
			[
				p(2.5, '2026-11-01', 'Carrefour'),
				p(2.3, '2026-12-10', 'Carrefour'),
				p(1.99, '2026-12-01', 'Lidl'),
				p(1.5, '2025-01-01', 'Aldi'),
				p(1.2, '2026-12-15', 'Auchan')
			],
			now
		);
		expect(r.prices.map((x) => [x.key, x.price])).toEqual([
			['aldi', 1.5],
			['lidl', 1.99],
			['carrefour', 2.3]
		]);
		expect(r.prices.find((x) => x.key === 'carrefour')?.count).toBe(2);
		expect(r.prices.find((x) => x.key === 'aldi')?.stale).toBe(true);
		// Le moins cher parmi les prix récents : Lidl, pas Aldi (prix ancien)
		expect(r.prices.find((x) => x.cheapest)?.key).toBe('lidl');
		expect(r.missing).toEqual(['E.Leclerc', 'Intermarché', 'Hyper U / Super U']);
		expect(r.total).toBe(4);
	});
	it('écarte les prix au kilo, hors euros ou hors France', () => {
		const r = comparePrices(
			[
				p(9.9, '2026-12-01', 'Lidl', null, { price_per: 'KILOGRAM' }),
				p(2, '2026-12-01', 'Lidl', null, { currency: 'CHF' }),
				{ ...p(2, '2026-12-01', 'Lidl'), location: { osm_brand: 'Lidl', osm_address_country_code: 'DE' } }
			],
			now
		);
		expect(r.prices).toEqual([]);
		expect(r.missing).toHaveLength(6);
	});
	it("pas de « moins cher » avec une seule enseigne", () => {
		expect(comparePrices([p(2, '2026-12-01', 'Lidl')], now).prices[0].cheapest).toBe(false);
	});
});
