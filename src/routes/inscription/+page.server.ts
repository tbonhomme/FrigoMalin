import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { users } from '$lib/server/db/schema';
import { createSession, hashPassword } from '$lib/server/auth';
import { acceptInvitation, findValidInvitation } from '$lib/server/households';
import { WELCOME_CODE } from '$lib/access';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, '/');
	const token = url.searchParams.get('invitation');
	const invitation = token ? await findValidInvitation(locals.db, token) : null;
	return {
		token,
		householdName: invitation?.householdName ?? null,
		// Lien reçu par e-mail : code de bienvenue et adresse préremplis
		code: (url.searchParams.get('code') ?? '').slice(0, 80),
		email: (url.searchParams.get('email') ?? '').slice(0, 200)
	};
};

/** Compare deux codes sans tenir compte de la casse ni des espaces autour */
const sameCode = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const actions: Actions = {
	default: async ({ request, locals, cookies, url, platform }) => {
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		const password = String(form.get('password') ?? '');
		const token = String(form.get('invitation') ?? '') || null;
		const code = String(form.get('code') ?? '');

		if (!name || name.length > 80) return fail(400, { name, email, message: 'Indiquez votre prénom' });
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { name, email, message: 'E-mail invalide' });
		if (password.length < 8) return fail(400, { name, email, message: 'Le mot de passe doit faire au moins 8 caractères' });

		// Sans invitation valide, l'inscription demande le code d'accès fourni par Thomas
		const invited = token ? Boolean(await findValidInvitation(locals.db, token)) : false;
		const expected = platform?.env.SIGNUP_CODE ?? '';
		const codeOk = sameCode(code, WELCOME_CODE) || (Boolean(expected) && sameCode(code, expected));
		if (!invited && !codeOk)
			return fail(403, {
				name,
				email,
				message: code.trim()
					? "Code d'accès incorrect. Demandez-le par e-mail si vous ne l'avez pas."
					: "Les inscriptions se font sur demande : écrivez-nous pour obtenir un accès."
			});

		const existing = await locals.db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
		if (existing) return fail(400, { name, email, message: 'Un compte existe déjà avec cet e-mail' });

		const id = crypto.randomUUID();
		await locals.db.insert(users).values({ id, name, email, passwordHash: await hashPassword(password) });

		const householdId = token ? await acceptInvitation(locals.db, token, id) : null;
		await createSession(locals.db, cookies, id, householdId, url.protocol === 'https:');
		redirect(303, householdId ? '/' : '/foyer');
	}
};
