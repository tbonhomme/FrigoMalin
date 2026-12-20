import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { destroySession } from '$lib/server/auth';

export const load: PageServerLoad = () => redirect(303, '/foyer');

export const actions: Actions = {
	default: async ({ locals, cookies }) => {
		await destroySession(locals.db, cookies);
		redirect(303, '/connexion');
	}
};
