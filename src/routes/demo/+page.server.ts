import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createSession, destroySession } from '$lib/server/auth';
import { createDemo, deleteDemo, DEMO_AI_LIMIT, DEMO_HOURS, DEMO_LOGIN, DEMO_PASSWORD } from '$lib/server/demo';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user && locals.household) redirect(303, '/');
	return { hours: DEMO_HOURS, aiLimit: DEMO_AI_LIMIT, login: DEMO_LOGIN, password: DEMO_PASSWORD };
};

export const actions: Actions = {
	/** Crée un foyer de démo pré-rempli et y connecte le visiteur */
	entrer: async ({ locals, cookies, url, platform }) => {
		if (locals.user) await destroySession(locals.db, cookies);
		const demo = await createDemo(locals.db, platform?.env.BUCKET);
		if (!demo) return fail(503, { message: 'La démo est très demandée en ce moment, réessayez dans quelques minutes.' });
		await createSession(locals.db, cookies, demo.userId, demo.householdId, url.protocol === 'https:');
		redirect(303, '/');
	},
	/** Quitte la démo, efface ses données et ouvre l'inscription */
	quitter: async ({ locals, cookies, platform }) => {
		const { user, household } = locals;
		await destroySession(locals.db, cookies);
		if (user && household?.demoExpiresAt) await deleteDemo(locals.db, platform?.env.BUCKET, household.id, user.id);
		redirect(303, '/inscription');
	}
};
