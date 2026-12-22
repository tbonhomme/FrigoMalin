import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireUser } from '$lib/server/guards';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireUser(locals, url);
	if (!locals.household?.pendingSince) redirect(303, '/');
	return { familyName: locals.household.name };
};
