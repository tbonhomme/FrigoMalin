import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { users } from '$lib/server/db/schema';
import { createSession, hashPassword } from '$lib/server/auth';
import { acceptInvitation, createHousehold, findValidInvitation } from '$lib/server/households';
import { isOwnerEmail } from '$lib/closure';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, '/');
	const token = url.searchParams.get('invitation');
	const invitation = token ? await findValidInvitation(locals.db, token) : null;
	return {
		token: invitation ? token : null,
		householdName: invitation?.householdName ?? null,
		email: (url.searchParams.get('email') ?? '').slice(0, 200)
	};
};

/**
 * Deux cas :
 * - sans invitation : « Créer sa famille gratuitement » → compte du chef de famille + foyer, dont il est administrateur,
 *   en attente de validation par le superutilisateur ;
 * - avec une invitation : compte qui rejoint directement le foyer qui l'a invité.
 */
export const actions: Actions = {
	default: async ({ request, locals, cookies, url, platform }) => {
		const form = await request.formData();
		const family = String(form.get('family') ?? '').trim();
		const name = String(form.get('name') ?? '').trim();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		const password = String(form.get('password') ?? '');
		const token = String(form.get('invitation') ?? '') || null;
		const keep = { family, name, email };

		// Champ piège invisible : rempli seulement par les robots (l'ancien nom « site » était rempli par l'autoremplissage des navigateurs)
		if (String(form.get('fm_piege') ?? ''))
			return fail(400, {
				...keep,
				message: "Votre navigateur a rempli un champ caché : réessayez en tapant les champs vous-même, sans le remplissage automatique."
			});

		const invitation = token ? await findValidInvitation(locals.db, token) : null;
		if (token && !invitation)
			return fail(400, { ...keep, message: "Ce lien d'invitation n'est plus valable : demandez-en un nouveau." });
		if (!invitation && (!family || family.length > 80)) return fail(400, { ...keep, message: 'Indiquez le nom de votre famille' });
		if (!name || name.length > 80) return fail(400, { ...keep, message: 'Indiquez votre prénom' });
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { ...keep, message: 'E-mail invalide' });
		if (password.length < 8) return fail(400, { ...keep, message: 'Le mot de passe doit faire au moins 8 caractères' });

		const existing = await locals.db.select({ id: users.id }).from(users).where(eq(users.email, email)).get();
		if (existing) return fail(400, { ...keep, message: 'Un compte existe déjà avec cet e-mail : connectez-vous.' });

		const id = crypto.randomUUID();
		await locals.db.insert(users).values({ id, name, email, passwordHash: await hashPassword(password) });

		const householdId = invitation ? await acceptInvitation(locals.db, token!, id) : await createHousehold(locals.db, id, family, !isOwnerEmail(email, platform?.env.OWNER_EMAILS));
		await createSession(locals.db, cookies, id, householdId, url.protocol === 'https:');
		redirect(303, householdId ? '/' : '/foyer');
	}
};
