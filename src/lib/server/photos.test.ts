import { describe, expect, it } from 'vitest';
import { ownedPhotoKey } from './photos';

const H = '11111111-2222-3333-4444-555555555555';
const K = `${H}/recettes/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.webp`;

describe('ownedPhotoKey', () => {
	it('accepte une clé du foyer', () => {
		expect(ownedPhotoKey(H, 'recettes', K)).toBe(K);
	});
	it("refuse la clé d'un autre foyer, d'un autre dossier ou mal formée", () => {
		expect(ownedPhotoKey('99999999-2222-3333-4444-555555555555', 'recettes', K)).toBeNull();
		expect(ownedPhotoKey(H, 'stock', K)).toBeNull();
		expect(ownedPhotoKey(H, 'recettes', `${H}/recettes/../../x.webp`)).toBeNull();
		expect(ownedPhotoKey(H, 'recettes', 42)).toBeNull();
	});
});
