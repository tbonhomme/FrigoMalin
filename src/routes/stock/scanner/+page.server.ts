import type { PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';

export const load: PageServerLoad = async ({ locals, url }) => {
	requireHousehold(locals, url);
};
