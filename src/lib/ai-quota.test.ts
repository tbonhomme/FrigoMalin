import { describe, expect, it } from 'vitest';
import { computeQuota, exhaustedMessage, parseLimit, resetLabel } from './ai-quota';

describe('crédits IA par famille', () => {
	it('coupe l’IA quand la limite du jour est atteinte, sauf famille illimitée', () => {
		expect(computeQuota(1000, 999, false).exhausted).toBe(false);
		expect(computeQuota(1000, 1000, false).exhausted).toBe(true);
		expect(computeQuota(1000, 5000, true).exhausted).toBe(false);
		expect(computeQuota(0, 0, false).exhausted).toBe(true);
	});

	it('annonce le retour des crédits à minuit UTC, en heure de Paris', () => {
		expect(resetLabel(new Date('2026-12-22T15:00:00Z'))).toBe('1 h');
		expect(resetLabel(new Date('2027-07-01T10:00:00Z'))).toBe('2 h');
		expect(exhaustedMessage({ limit: 1000, resetLabel: '1 h' })).toContain('Forfait IA désactivé');
		expect(exhaustedMessage({ limit: 0, resetLabel: '1 h' })).not.toContain('cette nuit');
	});

	it('lit les réglages saisis', () => {
		expect(parseLimit(' 1 500 ')).toBe(1500);
		expect(parseLimit('')).toBeNull();
		expect(parseLimit('-3')).toBeNull();
		expect(parseLimit('abc')).toBeNull();
		expect(parseLimit('0')).toBe(0);
	});
});
