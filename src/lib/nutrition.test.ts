import { describe, expect, it } from 'vitest';
import { gradeText, parseNutrientLevels, parseNutriscore } from './nutrition';

describe('nutrition', () => {
	it('lit la note Open Food Facts', () => {
		expect(parseNutriscore('B')).toBe('b');
		expect(parseNutriscore('not-applicable')).toBe('not-applicable');
		expect(parseNutriscore('z')).toBeNull();
		expect(parseNutriscore(undefined)).toBeNull();
	});
	it('ne garde que les repères connus', () => {
		expect(parseNutrientLevels({ sugars: 'high', salt: 'low', fat: 'énorme', 'saturated-fat': 'moderate', other: 'x' })).toEqual({
			sugars: 'high',
			salt: 'low',
			'saturated-fat': 'moderate'
		});
		expect(parseNutrientLevels(null)).toEqual({});
	});
	it('explique la note', () => {
		expect(gradeText('e')).toMatch(/occasionnellement/);
		expect(gradeText('unknown')).toBeNull();
	});
});
