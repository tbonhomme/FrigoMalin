import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Sert une photo R2, uniquement aux membres du foyer propriétaire. */
export const GET: RequestHandler = async ({ params, locals, platform, request }) => {
	if (!locals.household || !params.key.startsWith(`${locals.household.id}/`)) error(404, 'Photo introuvable');
	const bucket = platform?.env.BUCKET;
	if (!bucket) error(404, 'Photo introuvable');
	const obj = await bucket.get(params.key, { onlyIf: request.headers });
	if (!obj) error(404, 'Photo introuvable');
	const headers = new Headers();
	obj.writeHttpMetadata(headers);
	headers.set('etag', obj.httpEtag);
	headers.set('cache-control', 'private, max-age=31536000, immutable');
	if (!('body' in obj)) return new Response(null, { status: 304, headers });
	return new Response(obj.body, { headers });
};
