import { error, redirect } from '@sveltejs/kit';

type Locals = App.Locals;

export function requireUser(locals: Locals, url?: URL) {
	if (!locals.user) {
		const to = url ? `?suite=${encodeURIComponent(url.pathname + url.search)}` : '';
		redirect(303, `/connexion${to}`);
	}
	return locals.user;
}

/** Utilisateur connecté + foyer actif : base de toutes les pages métier */
export function requireHousehold(locals: Locals, url?: URL) {
	const user = requireUser(locals, url);
	if (!locals.household) redirect(303, '/foyer');
	return { user, household: locals.household, db: locals.db };
}

export function requireAdmin(locals: Locals, url?: URL) {
	const ctx = requireHousehold(locals, url);
	if (ctx.household.role !== 'admin') error(403, "Réservé aux administrateurs du foyer");
	return ctx;
}
