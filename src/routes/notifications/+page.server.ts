import type { PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { NOTIFICATION_DAYS, openBell } from '$lib/server/notifications';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, user, db } = requireHousehold(locals, url);
	return { items: await openBell(db, household.id, user.id), days: NOTIFICATION_DAYS };
};
