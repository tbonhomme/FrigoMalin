import { describe, expect, it } from 'vitest';
import { CHANGELOG } from './changelog';

describe('CHANGELOG', () => {
	// Un id en double fait planter la page Nouveautés (clé de liste dupliquée)
	it('a des id uniques', () => {
		const ids = CHANGELOG.map((e) => e.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('est trié du plus récent au plus ancien', () => {
		const dates = CHANGELOG.map((e) => e.date);
		expect([...dates].sort().reverse()).toEqual(dates);
	});
});
