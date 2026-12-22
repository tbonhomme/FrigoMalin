import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions } from './$types';
import { users } from '$lib/server/db/schema';
import { createResetLink, recoveryCodeMatches, requestReset } from '$lib/server/password-reset';
import { isOwnerEmail } from '$lib/closure';

export const actions: Actions = {
	default: async ({ request, locals, platform }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 200);
		const code = String(form.get('code') ?? '').slice(0, 200);
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { email, recovery: false, message: 'Saisissez l’e-mail de votre compte' });

		// Superutilisateur : personne au-dessus de lui pour envoyer un lien, il utilise son code de secours
		// (secret Cloudflare OWNER_RECOVERY_CODE)
		if (code) {
			const env = platform?.env;
			if (!isOwnerEmail(email, env?.OWNER_EMAILS) || !recoveryCodeMatches(code, env?.OWNER_RECOVERY_CODE)) {
				await new Promise((r) => setTimeout(r, 1500));
				return fail(400, { email, recovery: true, message: 'Code de secours incorrect' });
			}
			const user = await locals.db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
			if (!user) return fail(400, { email, recovery: true, message: 'Code de secours incorrect' });
			redirect(303, `/mot-de-passe/${await createResetLink(locals.db, user.id, user.id)}`);
		}

		await requestReset(locals.db, email);
		// Même réponse que le compte existe ou non
		return { sent: true };
	}
};
