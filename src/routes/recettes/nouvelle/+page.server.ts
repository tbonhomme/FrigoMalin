import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { createRecipe, parseRecipePayload } from '$lib/server/recipes';
import { stockForPicker } from '$lib/server/stock';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	return { stock: await stockForPicker(db, household.id) };
};

export const actions: Actions = {
	default: async ({ request, locals, url }) => {
		const { household, user, db } = requireHousehold(locals, url);
		const input = parseRecipePayload((await request.formData()).get('payload'));
		if (typeof input === 'string') return fail(400, { message: input });
		const id = await createRecipe(db, household.id, user.id, input);
		redirect(303, `/recettes/${id}`);
	}
};
