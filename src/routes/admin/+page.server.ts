import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import {
	householdInvitations,
	households,
	mealPlans,
	memberships,
	productCache,
	recipes,
	ROLES,
	shoppingItems,
	stockItems,
	users,
	type Role
} from '$lib/server/db/schema';
import { isOwner, requireAdmin } from '$lib/server/guards';
import { randomToken } from '$lib/server/auth';
import { loadAiUsage } from '$lib/server/ai-usage';
import { familyInviteMailto, passwordResetMailto } from '$lib/access';
import { createResetLink, familyCanReset, pendingRequests, RESET_HOURS, sharedMembers } from '$lib/server/password-reset';
import { familyAiQuota } from '$lib/server/ai-quota';

const INVITE_DAYS = 7;
const HEX = /^#[0-9a-fA-F]{6}$/;

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	const { household, db } = requireAdmin(locals, url);
	const hid = household.id;

	const [members, invitations, stats, aiUsage, aiQuota] = await Promise.all([
		db
			.select({ id: users.id, name: users.name, email: users.email, role: memberships.role, since: memberships.createdAt })
			.from(memberships)
			.innerJoin(users, eq(users.id, memberships.userId))
			.where(eq(memberships.householdId, hid))
			.orderBy(users.name),
		db
			.select()
			.from(householdInvitations)
			.where(
				and(
					eq(householdInvitations.householdId, hid),
					isNull(householdInvitations.acceptedAt),
					gt(householdInvitations.expiresAt, new Date())
				)
			)
			.orderBy(desc(householdInvitations.createdAt)),
		db.batch([
			db.select({ n: count() }).from(stockItems).where(eq(stockItems.householdId, hid)),
			db.select({ n: count() }).from(recipes).where(eq(recipes.householdId, hid)),
			db.select({ n: count() }).from(mealPlans).where(eq(mealPlans.householdId, hid)),
			db.select({ n: count() }).from(shoppingItems).where(eq(shoppingItems.householdId, hid)),
			db.select({ n: count() }).from(productCache)
		]),
		// consommation de tout le compte Cloudflare : réservée au superutilisateur
		household.demoExpiresAt || !isOwner(locals, platform?.env) ? null : loadAiUsage(db, hid),
		household.demoExpiresAt ? null : familyAiQuota(db, hid, platform?.env)
	]);
	const [resetRequests, shared] = await Promise.all([
		pendingRequests(db, members.map((m) => m.id)),
		sharedMembers(db, hid)
	]);

	return {
		me: locals.user?.name ?? '',
		isOwner: isOwner(locals, platform?.env),
		members: members.map((m) => ({ ...m, resettable: !shared.has(m.id) && m.id !== locals.user?.id })),
		resetRequests: resetRequests
			.filter((r) => r.userId !== locals.user?.id)
			.map((r) => ({ ...r, resettable: !shared.has(r.userId) })),
		invitations: invitations.map((i) => ({
			id: i.id,
			role: i.role,
			expiresAt: i.expiresAt.toISOString(),
			link: `${url.origin}/invitation/${i.token}`
		})),
		stats: {
			stock: stats[0][0].n,
			recipes: stats[1][0].n,
			meals: stats[2][0].n,
			shopping: stats[3][0].n,
			productCache: stats[4][0].n
		},
		aiUsage,
		aiQuota,
		models: {
			vision: platform?.env.AI_MODEL_VISION ?? '(défaut)',
			text: platform?.env.AI_MODEL_TEXT ?? '(défaut)',
			image: platform?.env.AI_MODEL_IMAGE ?? '(défaut)'
		},
		bindings: {
			d1: Boolean(platform?.env.DB),
			ai: Boolean(platform?.env.AI),
			groq: Boolean(platform?.env.GROQ_API_KEY)
		}
	};
};

async function adminCount(db: App.Locals['db'], hid: string) {
	const r = await db
		.select({ n: count() })
		.from(memberships)
		.where(and(eq(memberships.householdId, hid), eq(memberships.role, 'admin')))
		.get();
	return r?.n ?? 0;
}

export const actions: Actions = {
	inviter: async ({ request, locals, url }) => {
		const { household, user, db } = requireAdmin(locals, url);
		if (household.demoExpiresAt) return fail(403, { message: 'Les invitations sont désactivées dans la démo' });
		const form = await request.formData();
		const role = String(form.get('role') ?? 'member') as Role;
		if (!ROLES.includes(role)) return fail(400, { message: 'Rôle inconnu' });
		// Invitation par e-mail : la messagerie du chef de famille s'ouvre avec le lien du foyer
		const email = String(form.get('email') ?? '').trim();
		const firstName = String(form.get('firstName') ?? '').trim().slice(0, 60);
		if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(400, { message: 'E-mail invalide' });
		const token = randomToken(24);
		await db.insert(householdInvitations).values({
			id: crypto.randomUUID(),
			householdId: household.id,
			token,
			role,
			createdBy: user.id,
			expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000)
		});
		if (email) {
			const link = `${url.origin}/invitation/${token}`;
			return {
				ok: `E-mail d'invitation préparé pour ${email} dans votre messagerie.`,
				mailto: familyInviteMailto(link, email, household.name, firstName, user.name)
			};
		}
		return { ok: 'Invitation créée : copiez le lien et envoyez-le.' };
	},
	motdepasse: async ({ request, locals, url }) => {
		const { household, user, db } = requireAdmin(locals, url);
		if (household.demoExpiresAt) return fail(403, { message: 'Désactivé dans la démo' });
		const userId = String((await request.formData()).get('userId') ?? '');
		if (userId === user.id) return fail(400, { message: 'Pour votre propre compte, utilisez « Mot de passe oublié » sur la page de connexion' });
		if (!(await familyCanReset(db, household.id, userId)))
			return fail(403, { message: 'Ce compte appartient aussi à une autre famille : seul le superutilisateur peut lui envoyer un lien' });
		const target = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, userId)).get();
		if (!target) return fail(404, { message: 'Membre introuvable' });
		const link = `${url.origin}/mot-de-passe/${await createResetLink(db, userId, user.id)}`;
		return {
			ok: `Lien créé pour ${target.name}, valable ${RESET_HOURS} h : l'e-mail s'ouvre dans votre messagerie. Vous pouvez aussi copier le lien.`,
			resetLink: link,
			mailto: passwordResetMailto(link, target.email, target.name, user.name, RESET_HOURS)
		};
	},
	revoquer: async ({ request, locals, url }) => {
		const { household, db } = requireAdmin(locals, url);
		const id = String((await request.formData()).get('id') ?? '');
		await db
			.delete(householdInvitations)
			.where(and(eq(householdInvitations.id, id), eq(householdInvitations.householdId, household.id)));
		return { ok: 'Invitation révoquée' };
	},
	role: async ({ request, locals, url }) => {
		const { household, db } = requireAdmin(locals, url);
		const form = await request.formData();
		const userId = String(form.get('userId') ?? '');
		const role = String(form.get('role') ?? '') as Role;
		if (!ROLES.includes(role)) return fail(400, { message: 'Rôle inconnu' });
		const target = await db
			.select()
			.from(memberships)
			.where(and(eq(memberships.householdId, household.id), eq(memberships.userId, userId)))
			.get();
		if (!target) return fail(404, { message: 'Membre introuvable' });
		if (target.role === 'admin' && role !== 'admin' && (await adminCount(db, household.id)) <= 1) {
			return fail(400, { message: 'Le foyer doit garder au moins un administrateur' });
		}
		await db
			.update(memberships)
			.set({ role })
			.where(and(eq(memberships.householdId, household.id), eq(memberships.userId, userId)));
		return { ok: 'Rôle mis à jour' };
	},
	retirer: async ({ request, locals, url }) => {
		const { household, db } = requireAdmin(locals, url);
		const userId = String((await request.formData()).get('userId') ?? '');
		const target = await db
			.select()
			.from(memberships)
			.where(and(eq(memberships.householdId, household.id), eq(memberships.userId, userId)))
			.get();
		if (!target) return fail(404, { message: 'Membre introuvable' });
		if (target.role === 'admin' && (await adminCount(db, household.id)) <= 1) {
			return fail(400, { message: 'Impossible de retirer le dernier administrateur' });
		}
		await db
			.delete(memberships)
			.where(and(eq(memberships.householdId, household.id), eq(memberships.userId, userId)));
		return { ok: 'Membre retiré du foyer' };
	},
	foyer: async ({ request, locals, url }) => {
		const { household, db } = requireAdmin(locals, url);
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const reset = form.get('reset') === '1';
		const primary = String(form.get('primary') ?? '');
		const accent = String(form.get('accent') ?? '');
		if (!name || name.length > 80) return fail(400, { message: 'Nom de foyer invalide' });
		if (!reset && (!HEX.test(primary) || !HEX.test(accent))) return fail(400, { message: 'Couleur invalide' });
		await db
			.update(households)
			.set({
				name,
				themePrimary: reset ? null : primary.toLowerCase(),
				themeAccent: reset ? null : accent.toLowerCase()
			})
			.where(eq(households.id, household.id));
		return { ok: reset ? 'Couleurs de la charte rétablies' : 'Paramètres enregistrés' };
	}
};
