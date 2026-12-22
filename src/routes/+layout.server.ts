import type { LayoutServerLoad } from './$types';
import { isOwner } from '$lib/server/guards';

export const load: LayoutServerLoad = async ({ locals, platform }) => {
	return {
		user: locals.user,
		household: locals.household,
		/** Superutilisateur (secret OWNER_EMAILS) : au-dessus de toutes les familles */
		isSuperuser: isOwner(locals, platform?.env)
	};
};
