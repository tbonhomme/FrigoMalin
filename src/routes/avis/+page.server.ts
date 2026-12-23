import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireUser } from '$lib/server/guards';
import { parseFeedback, postponeFeedback, saveFeedback } from '$lib/server/feedback';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireUser(locals, url);
	return {};
};

export const actions: Actions = {
	envoyer: async ({ request, locals, url }) => {
		const user = requireUser(locals, url);
		if (locals.household?.demoExpiresAt) return fail(403, { message: 'Créez votre famille pour donner votre avis : la démo est effacée sous 24 h' });
		const input = parseFeedback(await request.formData());
		if (typeof input === 'string') return fail(400, { message: input });
		await saveFeedback(locals.db, { userId: user.id, name: user.name, householdId: locals.household?.id ?? null }, input);
		return { sent: true };
	},
	/** « Plus tard » sur l'invitation de l'accueil */
	plustard: async ({ locals, url }) => {
		const user = requireUser(locals, url);
		await postponeFeedback(locals.db, user.id);
		redirect(303, '/');
	}
};
