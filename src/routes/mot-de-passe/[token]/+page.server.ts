import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { applyReset, findValidReset } from '$lib/server/password-reset';
import { createSession } from '$lib/server/auth';
import { firstHouseholdOf } from '$lib/server/households';

export const load: PageServerLoad = async ({ locals, params }) => {
	const reset = await findValidReset(locals.db, params.token);
	return { valid: Boolean(reset), name: reset?.name ?? '', email: reset?.email ?? '' };
};

export const actions: Actions = {
	default: async ({ request, locals, params, cookies, url }) => {
		const reset = await findValidReset(locals.db, params.token);
		if (!reset) return fail(400, { message: 'Ce lien a expiré ou a déjà servi : demandez-en un nouveau' });
		const form = await request.formData();
		const password = String(form.get('password') ?? '');
		const confirm = String(form.get('confirm') ?? '');
		if (password.length < 8) return fail(400, { message: 'Le mot de passe doit faire au moins 8 caractères' });
		if (password.length > 200) return fail(400, { message: 'Mot de passe trop long' });
		if (password !== confirm) return fail(400, { message: 'Les deux mots de passe ne sont pas identiques' });
		await applyReset(locals.db, reset.id, reset.userId, password);
		const householdId = await firstHouseholdOf(locals.db, reset.userId);
		await createSession(locals.db, cookies, reset.userId, householdId, url.protocol === 'https:');
		redirect(303, householdId ? '/' : '/foyer');
	}
};
