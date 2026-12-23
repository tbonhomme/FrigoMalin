import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { listMyFeedback, markMyFeedbackSeen, saveFeedback } from '$lib/server/feedback';

/** Boîte à idées : proposer une évolution et suivre ce que deviennent ses idées et avis */
export const load: PageServerLoad = async ({ locals, url }) => {
	const { user, db } = requireHousehold(locals, url);
	const mine = await listMyFeedback(db, user.id);
	// La visite vaut lecture : le point de l'ampoule disparaît (les nouveautés restent surlignées sur cette page)
	if (mine.some((f) => f.unread)) await markMyFeedbackSeen(db, user.id);
	return { mine: mine.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() })) };
};

export const actions: Actions = {
	proposer: async ({ request, locals, url }) => {
		const { user, household, db } = requireHousehold(locals, url);
		if (household.demoExpiresAt) return fail(403, { message: 'Créez votre famille pour proposer une idée : la démo est effacée sous 24 h' });
		const form = await request.formData();
		const message = String(form.get('message') ?? '').trim().slice(0, 2000);
		if (message.length < 5) return fail(400, { message: 'Décrivez votre idée en quelques mots' });
		const rawPage = String(form.get('page') ?? '');
		const page = rawPage.startsWith('/') && !rawPage.startsWith('//') ? rawPage.slice(0, 200) : null;
		await saveFeedback(db, { userId: user.id, name: user.name, householdId: household.id }, { kind: 'idee', rating: null, message, page });
		return { sent: true };
	}
};
