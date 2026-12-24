import { describe, expect, it } from 'vitest';
import { splitSuggestions, type FrequentItem } from './frequent';

const it_ = (name: string, favorite: boolean, timesBought: number, lastBoughtAt: string | null = null): FrequentItem => ({
	id: name,
	name,
	nameKey: name.toLowerCase(),
	favorite,
	timesBought,
	lastBoughtAt
});

describe('splitSuggestions', () => {
	it('met les favoris à part, par ordre alphabétique', () => {
		const { favorites } = splitSuggestions([it_('Yaourts', true, 0), it_('Beurre', true, 5), it_('Pain', false, 9)]);
		expect(favorites.map((f) => f.name)).toEqual(['Beurre', 'Yaourts']);
	});
	it('propose les articles achetés au moins deux fois, les plus achetés d’abord', () => {
		const { frequent } = splitSuggestions([
			it_('Lait', false, 3, '2026-12-01'),
			it_('Œufs', false, 3, '2026-12-20'),
			it_('Café', false, 1),
			it_('Pain', false, 7),
			it_('Beurre', true, 9)
		]);
		expect(frequent.map((f) => f.name)).toEqual(['Pain', 'Œufs', 'Lait']);
	});
});
