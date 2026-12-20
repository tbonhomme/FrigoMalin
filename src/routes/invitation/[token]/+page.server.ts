import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { acceptInvitation, findValidInvitation } from '$lib/server/households';
import { setActiveHousehold } from '$lib/server/auth';

export const load: PageServerLoad = async ({ locals, params }) => {
	const inv = await findValidInvitation(locals.db, params.token);
	if (inv && !locals.user) redirect(303, `/inscription?invitation=${encodeURIComponent(params.token)}`);
	return { householdName: inv?.householdName ?? null, valid: Boolean(inv) };
};

export const actions: Actions = {
	default: async ({ locals, params }) => {
		if (!locals.user) redirect(303, `/connexion?suite=/invitation/${params.token}`);
		const id = await acceptInvitation(locals.db, params.token, locals.user.id);
		if (!id) return fail(400, { message: 'Invitation invalide, expirée ou déjà utilisée' });
		await setActiveHousehold(locals.db, locals.sessionId!, id);
		redirect(303, '/');
	}
};
