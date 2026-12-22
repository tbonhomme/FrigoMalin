import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadFreePhoto, photoCredit, plainText, searchFreePhotos } from './commons';

afterEach(() => vi.unstubAllGlobals());

const page = (title: string, index: number, mime = 'image/jpeg') => ({
	title,
	index,
	imageinfo: [
		{
			thumburl: `https://upload.wikimedia.org/thumb/${index}.jpg`,
			mime,
			descriptionurl: `https://commons.wikimedia.org/wiki/${title}`,
			extmetadata: { Artist: { value: '<a href="//x">Marie&nbsp;Dupont</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } }
		}
	]
});

describe('photos libres (Wikimedia Commons)', () => {
	it('nettoie le HTML de l’auteur', () => {
		expect(plainText('<a href="x">Jean &amp; Paul</a>')).toBe('Jean & Paul');
	});

	it('écrit le crédit avec auteur et licence', () => {
		expect(photoCredit({ author: 'Marie Dupont', license: 'CC BY 4.0' })).toBe(
			'Photo : Marie Dupont / Wikimedia Commons, CC BY 4.0'
		);
	});

	it('trie les résultats et écarte les formats non pris en charge', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				Response.json({
					query: { pages: { a: page('File:B.jpg', 2), b: page('File:A.jpg', 1), c: page('File:C.svg', 3, 'image/svg+xml') } }
				})
			)
		);
		const photos = await searchFreePhotos('hachis parmentier');
		expect(photos.map((p) => p.file)).toEqual(['File:A.jpg', 'File:B.jpg']);
		expect(photos[0].author).toBe('Marie Dupont');
		expect(photos[0].license).toBe('CC BY-SA 4.0');
	});

	it('refuse un nom de fichier invalide sans rien télécharger', async () => {
		const f = vi.fn();
		vi.stubGlobal('fetch', f);
		await expect(downloadFreePhoto('https://evil.example/x.jpg', 1000)).rejects.toThrow();
		expect(f).not.toHaveBeenCalled();
	});

	it('télécharge la vignette de Commons uniquement', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async (url: string) =>
				String(url).startsWith('https://commons.wikimedia.org')
					? Response.json({ query: { pages: { a: page('File:A.jpg', 1) } } })
					: new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } })
			)
		);
		const r = await downloadFreePhoto('File:A.jpg', 1000);
		expect(r.mime).toBe('image/jpeg');
		expect(r.bytes.byteLength).toBe(3);
		expect(r.photo.author).toBe('Marie Dupont');
	});
});
