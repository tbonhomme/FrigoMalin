import { describe, expect, it } from 'vitest';
import { normalizeTags, parseTagsColumn, TAG_KEYS } from './recipe-tags';

describe('catégories de recettes', () => {
	it('les clés sont uniques', () => {
		expect(new Set(TAG_KEYS).size).toBe(TAG_KEYS.length);
	});
	it('normalise : inconnues retirées, doublons supprimés, ordre du catalogue', () => {
		expect(normalizeTags(['apero', 'SALE', 'inconnu', 'apero'])).toEqual(['sale', 'apero']);
		expect(normalizeTags('dessert, sucre')).toEqual(['sucre', 'dessert']);
		expect(normalizeTags(null)).toEqual([]);
	});
	it('lit la colonne SQL sans planter', () => {
		expect(parseTagsColumn('["plat","sale"]')).toEqual(['sale', 'plat']);
		expect(parseTagsColumn('')).toEqual([]);
		expect(parseTagsColumn('pas du json')).toEqual([]);
	});
});
