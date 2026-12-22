import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { downloadFreePhoto, photoCredit, searchFreePhotos } from '$lib/server/commons';
import { MAX_PHOTO_BYTES, putPhoto, requireBucket } from '$lib/server/photos';

/** Recherche de photos libres de droits (Wikimedia Commons) */
export const GET: RequestHandler = async ({ url, locals }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const q = (url.searchParams.get('q') ?? '').trim();
	if (q.length < 2) return json({ photos: [] });
	try {
		return json({ photos: await searchFreePhotos(q) });
	} catch (e) {
		console.error('Photos libres :', e instanceof Error ? e.message : e);
		return json({ message: 'La recherche de photos libres ne répond pas, réessayez dans un instant.' }, { status: 502 });
	}
};

/** La photo choisie est copiée dans le stockage du foyer, avec son auteur et sa licence */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household } = requireHousehold(locals);
	const bucket = requireBucket(platform!.env);
	const body = (await request.json().catch(() => ({}))) as { file?: unknown };
	const file = typeof body.file === 'string' ? body.file : '';
	try {
		const { bytes, mime, photo } = await downloadFreePhoto(file, MAX_PHOTO_BYTES);
		const credit = photoCredit(photo);
		const key = await putPhoto(bucket, household.id, 'recettes', bytes, mime, {
			source: 'libre',
			credit: encodeURIComponent(credit),
			page: encodeURIComponent(photo.page)
		});
		return json({ key, credit });
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		return json({ message: e instanceof Error ? e.message : "La photo n'a pas pu être récupérée" }, { status: 502 });
	}
};
