import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { requestReset } from '$lib/server/password-reset';

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const email = String((await request.formData()).get('email') ?? '').trim().toLowerCase().slice(0, 200);
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { email, message: 'Saisissez l’e-mail de votre compte' });
		await requestReset(locals.db, email);
		// Même réponse que le compte existe ou non
		return { sent: true };
	}
};
