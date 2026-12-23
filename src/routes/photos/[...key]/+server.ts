import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isCommunityPhoto } from '$lib/server/community';

/** Sert une photo R2 aux membres du foyer propriétaire, ou à tout compte si la recette est partagée avec la communauté. */
export const GET: RequestHandler = async ({ params, locals, platform, request }) => {
	if (!locals.household) error(404, 'Photo introuvable');
	if (!params.key.startsWith(`${locals.household.id}/`) && !(await isCommunityPhoto(locals.db, params.key))) error(404, 'Photo introuvable');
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
