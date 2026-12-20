import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { users } from '$lib/server/db/schema';
import { createSession, verifyPassword } from '$lib/server/auth';
import { firstHouseholdOf } from '$lib/server/households';

function safeNext(next: string | null) {
	return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('suite')));
};

export const actions: Actions = {
	default: async ({ request, locals, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim().toLowerCase();
		const password = String(form.get('password') ?? '');
		if (!email || !password) return fail(400, { email, message: 'E-mail et mot de passe requis' });

		const user = await locals.db.select().from(users).where(eq(users.email, email)).get();
		if (!user || !(await verifyPassword(password, user.passwordHash))) {
			return fail(400, { email, message: 'E-mail ou mot de passe incorrect' });
		}

		const householdId = await firstHouseholdOf(locals.db, user.id);
		await createSession(locals.db, cookies, user.id, householdId, url.protocol === 'https:');
		redirect(303, householdId ? safeNext(url.searchParams.get('suite')) : '/foyer');
	}
};
