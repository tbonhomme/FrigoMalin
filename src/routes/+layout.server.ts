import type { LayoutServerLoad } from './$types';
import { isOwner } from '$lib/server/guards';
import { unreadCount } from '$lib/server/notifications';

export const load: LayoutServerLoad = async ({ locals, platform, url }) => {
	// recalculé à chaque changement de page : la cloche reste à jour
	void url.pathname;
	const household = locals.household;
	const bell =
		locals.user && household && !household.pendingSince ? await unreadCount(locals.db, household.id, locals.user.id) : 0;
	return {
		bell,
		user: locals.user,
		household: locals.household,
		/** Superutilisateur (secret OWNER_EMAILS) : au-dessus de toutes les familles */
		isSuperuser: isOwner(locals, platform?.env)
	};
};
