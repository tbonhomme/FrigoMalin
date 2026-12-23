import { fail } from '@sveltejs/kit';
import { inArray } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { requireOwner } from '$lib/server/guards';
import { households, type FeedbackStatus } from '$lib/server/db/schema';
import { deleteFeedback, listFeedback, setFeedbackStatus } from '$lib/server/feedback';
import { summarizeFeedback } from '$lib/feedback';

/** Avis des utilisateurs : réservé au superutilisateur */
export const load: PageServerLoad = async ({ locals, url, platform }) => {
	const { db } = requireOwner(locals, platform?.env, url);
	const items = await listFeedback(db);
	const hids = [...new Set(items.map((f) => f.householdId).filter((h): h is string => !!h))];
	const names = hids.length
		? new Map((await db.select({ id: households.id, name: households.name }).from(households).where(inArray(households.id, hids))).map((h) => [h.id, h.name]))
		: new Map<string, string>();
	return {
		summary: summarizeFeedback(items),
		items: items.map((f) => ({
			id: f.id,
			author: f.authorName,
			family: f.householdId ? (names.get(f.householdId) ?? 'famille supprimée') : null,
			rating: f.rating,
			kind: f.kind,
			message: f.message,
			page: f.page,
			status: f.status,
			createdAt: f.createdAt.toISOString()
		}))
	};
};

export const actions: Actions = {
	statut: async ({ request, locals, url, platform }) => {
		const { db } = requireOwner(locals, platform?.env, url);
		const form = await request.formData();
		const ok = await setFeedbackStatus(db, String(form.get('id') ?? ''), String(form.get('status') ?? '') as FeedbackStatus);
		if (!ok) return fail(400, { message: 'Statut inconnu' });
	},
	supprimer: async ({ request, locals, url, platform }) => {
		const { db } = requireOwner(locals, platform?.env, url);
		await deleteFeedback(db, String((await request.formData()).get('id') ?? ''));
		return { ok: 'Avis supprimé' };
	}
};
