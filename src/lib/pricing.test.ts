import { describe, expect, it } from 'vitest';
import { findPrice, formatUnitPrice, recipeCost, unitPriceOf } from './pricing';

const prices = [
	{ nameKey: 'farine', unit: 'g', unitPrice: 0.0012 }, // 1,20 €/kg
	{ nameKey: 'lait', unit: 'ml', unitPrice: 0.001 }, // 1 €/L
	{ nameKey: 'oeuf', unit: 'piece', unitPrice: 0.3 }
];

describe('pricing', () => {
	it('ramène le prix payé à l’unité', () => {
		expect(unitPriceOf(2.4, 2000)).toBeCloseTo(0.0012);
		expect(unitPriceOf(0, 100)).toBeNull();
		expect(unitPriceOf(2, 0)).toBeNull();
	});
	it('affiche le prix au kilo, au litre ou à la pièce', () => {
		expect(formatUnitPrice(prices[0]).replace(/\s/g, ' ')).toBe('1,20 €/kg');
		expect(formatUnitPrice(prices[2]).replace(/\s/g, ' ')).toBe('0,30 €/pièce');
	});
	it('retrouve un prix par nom proche et même unité', () => {
		expect(findPrice(prices, 'lait demi ecreme', 'ml')?.nameKey).toBe('lait');
		expect(findPrice(prices, 'lait', 'g')).toBeNull();
	});
	it('estime le coût d’une recette', () => {
		const c = recipeCost(
			[
				{ nameKey: 'farine', quantity: 250, unit: 'g' },
				{ nameKey: 'oeuf', quantity: 3, unit: 'piece' },
				{ nameKey: 'lait', quantity: 500, unit: 'ml' },
				{ nameKey: 'sel', quantity: null, unit: 'piece' },
				{ nameKey: 'sucre', quantity: 50, unit: 'g' }
			],
			prices,
			2
		);
		expect(c.lines).toEqual([0.6, 1.8, 1, null, null]);
		expect(c.total).toBe(3.4);
		expect(c.priced).toBe(3);
		expect(c.unpriced).toBe(1);
	});
});
