import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { markAnnouncementSeen } from '$lib/server/announcements';

/** Le compte a fermé l'annonce : elle ne lui sera plus montrée */
export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.user) error(401, 'Connexion requise');
	const { id } = (await request.json().catch(() => ({}))) as { id?: unknown };
	if (typeof id !== 'string' || !id) error(400, 'Annonce inconnue');
	await markAnnouncementSeen(locals.db, id, locals.user.id, locals.household?.id ?? null);
	return json({ ok: true });
};
