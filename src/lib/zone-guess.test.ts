import { describe, expect, it } from 'vitest';
import { guessZone } from './zone-guess';

describe('guessZone', () => {
	it.each([
		['Yaourts nature – Danone', 'frigo'],
		['Crème fraîche épaisse', 'frigo'],
		['Œufs plein air', 'frigo'],
		['Lait demi-écrémé', 'frigo'],
		['Jambon blanc', 'frigo'],
		['Courgettes', 'frigo'],
		['Petits pois surgelés', 'congelateur'],
		['Glace vanille', 'congelateur'],
		['Lait demi-écrémé UHT', 'sec'],
		['Pâtes coquillettes', 'sec'],
		['Riz basmati', 'sec'],
		['Thon au naturel', 'sec'],
		['Pommes de terre', 'sec'],
		['Farine de blé T55', 'sec'],
		['Huile d’olive', 'sec'],
		['Chocolat noir 70 %', 'sec']
	])('%s → %s', (name, zone) => {
		expect(guessZone(name)).toBe(zone);
	});

	it('ne devine rien sans indice', () => {
		expect(guessZone('Truc inconnu')).toBeNull();
		expect(guessZone('')).toBeNull();
	});
});
