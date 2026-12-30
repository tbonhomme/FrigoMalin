import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { mealsForToken } from '$lib/server/calendar-feed';
import { mealsToICS } from '$lib/calendar';

/** Flux iCalendar des repas, lu par Google Agenda (abonnement « À partir de l'URL ») ; sans connexion, protégé par le jeton */
export const GET: RequestHandler = async ({ params, locals, url }) => {
	const found = await mealsForToken(locals.db, params.token.replace(/\.ics$/, ''), url.origin);
	if (!found) error(404, 'Agenda introuvable');
	return new Response(mealsToICS(found.meals, `Repas – ${found.household.name}`), {
		headers: {
			'Content-Type': 'text/calendar; charset=utf-8',
			'Cache-Control': 'private, max-age=900',
			'X-Robots-Tag': 'noindex'
		}
	});
};
