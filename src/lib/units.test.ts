import { describe, expect, it } from 'vitest';
import { computeMissing, formatQuantity, nameKey, parseQuantityText, toBase } from './units';

describe('nameKey', () => {
	it('normalise accents, pluriels et articles', () => {
		expect(nameKey('Tomates cerises')).toBe('tomate cerise');
		expect(nameKey("Huile d'olive")).toBe('huile olive');
		expect(nameKey('Œufs')).toBe('oeuf');
		expect(nameKey('Crème fraîche')).toBe('creme fraiche');
	});
});

describe('unités', () => {
	it('convertit vers les unités de base', () => {
		expect(toBase(1.5, 'kg')).toEqual({ quantity: 1500, unit: 'g' });
		expect(toBase(25, 'cl')).toEqual({ quantity: 250, unit: 'ml' });
		expect(toBase(2, 'c.s.')).toEqual({ quantity: 30, unit: 'ml' });
		expect(toBase(3, '')).toEqual({ quantity: 3, unit: 'piece' });
	});
	it('lit les quantités Open Food Facts', () => {
		expect(parseQuantityText('500 g')).toEqual({ quantity: 500, unit: 'g' });
		expect(parseQuantityText('1,5 L')).toEqual({ quantity: 1500, unit: 'ml' });
		expect(parseQuantityText('6 x 125 g')).toEqual({ quantity: 750, unit: 'g' });
		expect(parseQuantityText('')).toBeNull();
	});
	it('formate pour l’affichage', () => {
		expect(formatQuantity(1500, 'g')).toBe('1,5 kg');
		expect(formatQuantity(250, 'ml')).toBe('25 cl');
		expect(formatQuantity(3, 'piece')).toBe('3');
	});
});

describe('computeMissing', () => {
	it('agrège les besoins et déduit le stock', () => {
		const missing = computeMissing(
			[
				{ name: 'Farine', nameKey: 'farine', quantity: 200, unit: 'g' },
				{ name: 'Farine', nameKey: 'farine', quantity: 300, unit: 'g' },
				{ name: 'Lait', nameKey: 'lait', quantity: 500, unit: 'ml' },
				{ name: 'Oeufs', nameKey: 'oeuf', quantity: 4, unit: 'piece' },
				{ name: 'Sel', nameKey: 'sel', quantity: null, unit: 'piece' }
			],
			[
				{ nameKey: 'farine', quantity: 250, unit: 'g' },
				{ nameKey: 'lait demi ecreme', quantity: 1000, unit: 'ml' },
				{ nameKey: 'sel', quantity: 1, unit: 'g' }
			]
		);
		expect(missing).toEqual([
			{ name: 'Farine', nameKey: 'farine', quantity: 250, unit: 'g' },
			{ name: 'Oeufs', nameKey: 'oeuf', quantity: 4, unit: 'piece' }
		]);
	});
});
