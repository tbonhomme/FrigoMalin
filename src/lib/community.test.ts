import { describe, expect, it } from 'vitest';
import { communityBlockReason, searchKey } from './community';

describe('communityBlockReason', () => {
	it('autorise les recettes écrites par la famille ou proposées par l’IA', () => {
		expect(communityBlockReason('manuel')).toBeNull();
		expect(communityBlockReason('ia')).toBeNull();
	});
	it('bloque les recettes de magazine, de site ou déjà reprises de la communauté', () => {
		expect(communityBlockReason('magazine')).toMatch(/magazine/);
		expect(communityBlockReason('web')).toMatch(/site/);
		expect(communityBlockReason('manuel', 'https://exemple.fr/recette')).toMatch(/site/);
		expect(communityBlockReason('communaute')).toMatch(/communauté/);
	});
});

describe('searchKey', () => {
	it('ignore accents et majuscules', () => {
		expect(searchKey(' Crème Brûlée ')).toBe('creme brulee');
	});
});
