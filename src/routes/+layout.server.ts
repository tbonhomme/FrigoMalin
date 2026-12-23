import type { LayoutServerLoad } from './$types';
import { isOwner } from '$lib/server/guards';
import { unreadCount } from '$lib/server/notifications';
import { familyAiQuota } from '$lib/server/ai-quota';
import { exhaustedMessage } from '$lib/ai-quota';
import { myUnreadFeedback } from '$lib/server/feedback';
import { pendingAnnouncement } from '$lib/server/announcements';

export const load: LayoutServerLoad = async ({ locals, platform, url }) => {
	// recalculé à chaque changement de page : la cloche reste à jour
	void url.pathname;
	const household = locals.household;
	const bell =
		locals.user && household && !household.pendingSince ? await unreadCount(locals.db, household.id, locals.user.id) : 0;
	// Point sur l'ampoule : une de mes idées a changé de statut
	const ideas = locals.user && household && !household.pendingSince ? await myUnreadFeedback(locals.db, locals.user.id) : 0;
	// Annonce du superutilisateur pas encore fermée par ce compte
	const announcement = locals.user && household && !household.pendingSince ? await pendingAnnouncement(locals.db, locals.user.id, household.id) : null;
	// Forfait IA de la famille épuisé : bandeau d'information (l'appli reste utilisable)
	let aiOff: string | null = null;
	if (locals.user && household && !household.pendingSince && !household.demoExpiresAt) {
		const q = await familyAiQuota(locals.db, household.id, platform?.env);
		if (q.exhausted) aiOff = exhaustedMessage(q);
	}
	return {
		bell,
		ideas,
		announcement,
		aiOff,
		user: locals.user,
		household: locals.household,
		/** Superutilisateur (secret OWNER_EMAILS) : au-dessus de toutes les familles */
		isSuperuser: isOwner(locals, platform?.env)
	};
};
