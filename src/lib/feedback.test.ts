import { describe, expect, it } from 'vitest';
import { shouldAskFeedback, summarizeFeedback } from './feedback';

const now = new Date('2026-12-23T10:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

describe('shouldAskFeedback', () => {
	it('attend quelques jours d’utilisation', () => {
		expect(shouldAskFeedback(daysAgo(2), null, null, now)).toBe(false);
		expect(shouldAskFeedback(daysAgo(6), null, null, now)).toBe(true);
	});
	it('ne redemande pas trop souvent', () => {
		expect(shouldAskFeedback(daysAgo(90), daysAgo(10), null, now)).toBe(false);
		expect(shouldAskFeedback(daysAgo(90), daysAgo(61), null, now)).toBe(true);
		expect(shouldAskFeedback(daysAgo(90), null, daysAgo(5), now)).toBe(false);
	});
});

describe('summarizeFeedback', () => {
	it('calcule la moyenne et les totaux', () => {
		const s = summarizeFeedback([
			{ rating: 5, kind: 'bravo', status: 'nouveau' },
			{ rating: 4, kind: 'idee', status: 'vu' },
			{ rating: null, kind: 'probleme', status: 'nouveau' },
			{ rating: 2, kind: 'probleme', status: 'traite' }
		]);
		expect(s.average).toBe(3.7);
		expect(s.rated).toBe(3);
		expect(s.stars).toEqual([0, 1, 0, 1, 1]);
		expect(s.byKind).toEqual({ probleme: 2, idee: 1, bravo: 1 });
		expect(s.fresh).toBe(2);
	});
	it('sans note', () => {
		expect(summarizeFeedback([]).average).toBeNull();
	});
});
