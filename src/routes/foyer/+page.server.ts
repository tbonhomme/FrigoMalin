import { fail, redirect } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { requireUser, isOwner } from '$lib/server/guards';
import { acceptInvitation, createHousehold } from '$lib/server/households';
import { isDemoEmail } from '$lib/server/demo';
import { deleteAccount } from '$lib/server/account';
import { destroySession, setActiveHousehold, verifyPassword } from '$lib/server/auth';
import { households, memberships, users } from '$lib/server/db/schema';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUser(locals, url);
	const list = await locals.db
		.select({ id: households.id, name: households.name, role: memberships.role })
		.from(memberships)
		.innerJoin(households, eq(households.id, memberships.householdId))
		.where(eq(memberships.userId, user.id))
		.orderBy(households.name);
	return { households: list, isDemo: isDemoEmail(user.email) };
};

/** Extrait le jeton d'un lien d'invitation complet ou d'un jeton collé seul */
function parseToken(raw: string) {
	const m = raw.trim().match(/invitation\/([A-Za-z0-9_-]+)/);
	return m ? m[1] : raw.trim();
}

export const actions: Actions = {
	creer: async ({ request, locals, url, platform }) => {
		const user = requireUser(locals, url);
		if (isDemoEmail(user.email)) return fail(403, { action: 'creer', message: 'Créez votre famille gratuitement pour avoir votre propre foyer' });
		const name = String((await request.formData()).get('name') ?? '').trim();
		if (!name || name.length > 80) return fail(400, { action: 'creer', message: 'Donnez un nom à votre foyer' });
		const id = await createHousehold(locals.db, user.id, name, !isOwner(locals, platform?.env));
		await setActiveHousehold(locals.db, locals.sessionId!, id);
		redirect(303, '/');
	},
	rejoindre: async ({ request, locals, url }) => {
		const user = requireUser(locals, url);
		if (isDemoEmail(user.email))
			return fail(403, { action: 'rejoindre', message: 'Créez un compte gratuit pour rejoindre un foyer' });
		const token = parseToken(String((await request.formData()).get('token') ?? ''));
		const id = token ? await acceptInvitation(locals.db, token, user.id) : null;
		if (!id) return fail(400, { action: 'rejoindre', message: 'Invitation invalide, expirée ou déjà utilisée' });
		await setActiveHousehold(locals.db, locals.sessionId!, id);
		redirect(303, '/');
	},
	/** Droit à l'effacement : supprime le compte après confirmation du mot de passe */
	supprimer: async ({ request, locals, url, cookies, platform }) => {
		const user = requireUser(locals, url);
		const password = String((await request.formData()).get('password') ?? '');
		const row = await locals.db.select().from(users).where(eq(users.id, user.id)).get();
		if (!row) redirect(303, '/');
		if (!isDemoEmail(user.email) && !(await verifyPassword(password, row.passwordHash)))
			return fail(400, { action: 'supprimer', message: 'Mot de passe incorrect : le compte n’a pas été supprimé' });
		await destroySession(locals.db, cookies);
		await deleteAccount(locals.db, platform?.env.BUCKET, user.id);
		redirect(303, '/?compte=supprime');
	},
	activer: async ({ request, locals, url }) => {
		const user = requireUser(locals, url);
		const id = String((await request.formData()).get('id') ?? '');
		const m = await locals.db
			.select()
			.from(memberships)
			.where(and(eq(memberships.userId, user.id), eq(memberships.householdId, id)))
			.get();
		if (!m) return fail(403, { action: 'activer', message: 'Vous ne faites pas partie de ce foyer' });
		await setActiveHousehold(locals.db, locals.sessionId!, id);
		redirect(303, '/');
	}
};
