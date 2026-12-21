import { describe, expect, it } from 'vitest';
import { imageNeurons, paidOverage, textNeurons, usageAdvice, utcDayStart } from './ai-usage';

describe('ai-usage', () => {
	it('calcule les neurones texte', () => {
		expect(textNeurons('@cf/google/gemma-4-26b-a4b-it', 1_000_000, 0)).toBeCloseTo(9091);
		expect(textNeurons('@cf/google/gemma-4-26b-a4b-it', 2000, 1000)).toBeCloseTo(18.182 + 27.273, 2);
		expect(textNeurons('@cf/inconnu', 1_000_000, 0)).toBe(25_000);
	});
	it('calcule les neurones image', () => {
		expect(imageNeurons('@cf/black-forest-labs/flux-1-schnell', 6)).toBeCloseTo(4 * 4.8 + 6 * 9.6);
	});
	it('estime le dépassement payant', () => {
		expect(paidOverage([5000, 12_000, 20_000])).toBeCloseTo(((2000 + 10_000) / 1000) * 0.011);
	});
	it('conseille', () => {
		expect(usageAdvice([100, 200])).toBe('ok');
		expect(usageAdvice([100, 8500])).toBe('attention');
		expect(usageAdvice([11_000, 11_000, 11_000, 0])).toBe('pro');
	});
	it('coupe le jour en UTC', () => {
		expect(utcDayStart(new Date('2026-12-21T23:30:00+01:00'))).toBe(Date.UTC(2026, 11, 21));
	});
});
