import { describe, expect, it } from 'vitest';
import { recoveryCodeMatches, sameSecret } from './password-reset';

describe('code de secours', () => {
	it('compare exactement', () => {
		expect(sameSecret('abc', 'abc')).toBe(true);
		expect(sameSecret('abc', 'abd')).toBe(false);
		expect(sameSecret('abc', 'abcd')).toBe(false);
	});
	it('exige un secret d’au moins 16 caractères', () => {
		expect(recoveryCodeMatches('court', 'court')).toBe(false);
		expect(recoveryCodeMatches(' Un-Code-Tres-Long-42 ', 'Un-Code-Tres-Long-42')).toBe(true);
		expect(recoveryCodeMatches('', 'Un-Code-Tres-Long-42')).toBe(false);
		expect(recoveryCodeMatches('Un-Code-Tres-Long-42', undefined)).toBe(false);
	});
});
