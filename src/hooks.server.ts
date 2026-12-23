import { error, redirect, type Handle } from '@sveltejs/kit';
import { createDb } from '$lib/server/db';
import { ensureMigrated } from '$lib/server/db/migrate';
import { SESSION_COOKIE, loadSession } from '$lib/server/auth';

const PENDING_ALLOWED = ['/en-attente', '/avis', '/foyer', '/deconnexion', '/confidentialite', '/credits', '/nouveautes', '/manifest.webmanifest'];

export const handle: Handle = async ({ event, resolve }) => {
	const env = event.platform?.env;
	if (!env?.DB) error(500, 'Base D1 indisponible (binding DB manquant)');

	await ensureMigrated(env.DB);
	const db = createDb(env.DB);
	event.locals.db = db;
	event.locals.sessionId = null;
	event.locals.user = null;
	event.locals.household = null;

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const session = await loadSession(db, token);
		if (session) {
			event.locals.sessionId = session.sessionId;
			event.locals.user = session.user;
			event.locals.household = session.household;
		} else {
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}

	// Famille pas encore validée par le superutilisateur : seule la page d'attente (et le compte) reste accessible
	if (event.locals.household?.pendingSince && !PENDING_ALLOWED.some((p) => event.url.pathname === p || event.url.pathname.startsWith(`${p}/`))) {
		if (event.request.method === 'GET' && !event.url.pathname.startsWith('/api/')) redirect(303, '/en-attente');
		error(403, 'Votre famille attend la validation de son inscription');
	}

	return resolve(event);
};
