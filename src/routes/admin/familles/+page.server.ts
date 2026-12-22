import { fail } from '@sveltejs/kit';
import { desc, eq, isNull, max } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';
import { households, memberships, sessions, users } from '$lib/server/db/schema';
import { requireOwner } from '$lib/server/guards';
import { deleteHousehold } from '$lib/server/account';
import { defaultAiLimit, setDefaultAiLimit, usedTodayByFamily } from '$lib/server/ai-quota';
import { parseLimit } from '$lib/ai-quota';
import { CLOSURE_DAYS, closureMailto, DEFAULT_CLOSURE_MESSAGE } from '$lib/closure';
import { createResetLink, pendingRequests, RESET_HOURS } from '$lib/server/password-reset';
import { passwordResetMailto } from '$lib/access';

/**
 * Pilotage de toutes les familles, réservé au propriétaire de l'appli.
 * On n'affiche que le nécessaire : nom du foyer, membres, dates. Jamais le contenu.
 */
export const load: PageServerLoad = async ({ locals, url, platform }) => {
	const { user, db } = requireOwner(locals, platform?.env, url);

	const [list, members, seen, aiUsed, aiDefault] = await Promise.all([
		db
			.select({
				id: households.id,
				name: households.name,
				createdAt: households.createdAt,
				closureAt: households.closureAt,
				closureNoticeAt: households.closureNoticeAt,
				closureMessage: households.closureMessage,
				pendingSince: households.pendingSince,
				aiDailyLimit: households.aiDailyLimit
			})
			.from(households)
			.where(isNull(households.demoExpiresAt))
			.orderBy(desc(households.createdAt)),
		db
			.select({ householdId: memberships.householdId, userId: users.id, name: users.name, email: users.email, role: memberships.role })
			.from(memberships)
			.innerJoin(users, eq(users.id, memberships.userId))
			.orderBy(users.name),
		// dernière connexion d'un membre du foyer (création de session)
		db
			.select({ householdId: memberships.householdId, last: max(sessions.createdAt) })
			.from(sessions)
			.innerJoin(memberships, eq(memberships.userId, sessions.userId))
			.groupBy(memberships.householdId),
		usedTodayByFamily(db),
		defaultAiLimit(db)
	]);

	const lastSeen = new Map(seen.map((s) => [s.householdId, s.last]));
	const now = Date.now();
	const resetRequests = (await pendingRequests(db)).filter((r) => r.userId !== user.id);
	return {
		resetRequests,
		closureDays: CLOSURE_DAYS,
		aiDefault,
		defaultMessage: DEFAULT_CLOSURE_MESSAGE,
		// familles à valider en premier
		families: [...list.filter((h) => h.pendingSince), ...list.filter((h) => !h.pendingSince)].map((h) => {
			const m = members.filter((x) => x.householdId === h.id);
			return {
				id: h.id,
				name: h.name,
				createdAt: h.createdAt.toISOString(),
				lastSeen: lastSeen.get(h.id) ? new Date(lastSeen.get(h.id)!).toISOString() : null,
				aiUsed: aiUsed.get(h.id) ?? 0,
				aiLimit: h.aiDailyLimit,
				members: m.map((x) => ({ name: x.name, email: x.email, role: x.role })),
				mine: m.some((x) => x.userId === user.id),
				closureAt: h.closureAt?.toISOString() ?? null,
				closureNoticeAt: h.closureNoticeAt?.toISOString() ?? null,
				closureMessage: h.closureMessage,
				due: !!h.closureAt && h.closureAt.getTime() <= now,
				pendingSince: h.pendingSince?.toISOString() ?? null,
				mailto: h.closureAt
					? closureMailto(
							m.map((x) => x.email),
							h.name,
							h.closureMessage ?? DEFAULT_CLOSURE_MESSAGE,
							h.closureAt
						)
					: null
			};
		})
	};
};

async function target(db: App.Locals['db'], userId: string, id: string) {
	const h = await db.select().from(households).where(eq(households.id, id)).get();
	if (!h || h.demoExpiresAt) return { error: fail(404, { message: 'Foyer introuvable' }) };
	const mine = await db
		.select({ u: memberships.userId })
		.from(memberships)
		.where(eq(memberships.householdId, id))
		.all();
	if (mine.some((m) => m.u === userId)) return { error: fail(400, { message: 'Impossible de viser votre propre foyer' }) };
	return { h };
}

export const actions: Actions = {
	/** Lien pour choisir un nouveau mot de passe (tout compte, y compris un administrateur de famille) */
	motdepasse: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const userId = String((await request.formData()).get('userId') ?? '');
		if (userId === user.id) return fail(400, { message: 'Pour votre propre compte, utilisez « Mot de passe oublié »' });
		const target = await db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, userId)).get();
		if (!target) return fail(404, { message: 'Compte introuvable' });
		const link = `${url.origin}/mot-de-passe/${await createResetLink(db, userId, user.id)}`;
		return {
			ok: `Lien créé pour ${target.name}, valable ${RESET_HOURS} h : l'e-mail s'ouvre dans votre messagerie.`,
			resetLink: link,
			mailto: passwordResetMailto(link, target.email, target.name, user.name, RESET_HOURS)
		};
	},
	/** Crédits IA quotidiens par défaut de chaque famille */
	creditsDefaut: async ({ request, locals, url, platform }) => {
		const { db } = requireOwner(locals, platform?.env, url);
		const n = parseLimit((await request.formData()).get('limit'));
		if (n === null) return fail(400, { message: 'Indiquez un nombre de crédits (0 ou plus)' });
		await setDefaultAiLimit(db, n);
		return { ok: `Crédits IA par défaut : ${n.toLocaleString('fr-FR')} par famille et par jour.` };
	},
	/** Crédits IA d'une famille (vide = réglage par défaut, 0 = IA coupée). La famille du superutilisateur reste illimitée. */
	credits: async ({ request, locals, url, platform }) => {
		const { db } = requireOwner(locals, platform?.env, url);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const raw = String(form.get('limit') ?? '').trim();
		const n = raw === '' ? null : parseLimit(raw);
		if (raw !== '' && n === null) return fail(400, { message: 'Indiquez un nombre de crédits (0 ou plus), ou laissez vide' });
		const h = await db.select({ name: households.name }).from(households).where(eq(households.id, id)).get();
		if (!h) return fail(404, { message: 'Foyer introuvable' });
		await db.update(households).set({ aiDailyLimit: n }).where(eq(households.id, id));
		return {
			ok:
				n === null
					? `« ${h.name} » revient aux crédits IA par défaut.`
					: `Crédits IA de « ${h.name} » : ${n.toLocaleString('fr-FR')} par jour${n === 0 ? ' (IA coupée)' : ''}.`
		};
	},
	valider: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const id = String((await request.formData()).get('id') ?? '');
		const t = await target(db, user.id, id);
		if (t.error) return t.error;
		if (!t.h.pendingSince) return fail(400, { message: 'Cette famille est déjà validée' });
		await db.update(households).set({ pendingSince: null }).where(eq(households.id, id));
		return { ok: `« ${t.h.name} » est validée : la famille a maintenant accès à l'appli.` };
	},
	refuser: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const id = String((await request.formData()).get('id') ?? '');
		const t = await target(db, user.id, id);
		if (t.error) return t.error;
		if (!t.h.pendingSince) return fail(400, { message: 'Une famille validée se ferme avec un préavis' });
		const { deletedAccounts } = await deleteHousehold(db, platform?.env.BUCKET, id);
		return { ok: `Inscription de « ${t.h.name} » refusée : famille et ${deletedAccounts} compte${deletedAccounts > 1 ? 's' : ''} supprimés.` };
	},
	prevenir: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const message = String(form.get('message') ?? '').trim() || DEFAULT_CLOSURE_MESSAGE;
		const days = Math.round(Number(form.get('days') ?? CLOSURE_DAYS));
		if (message.length > 1000) return fail(400, { message: 'Message trop long (1 000 caractères au plus)' });
		if (!Number.isFinite(days) || days < 1 || days > 365) return fail(400, { message: 'Délai invalide (1 à 365 jours)' });
		const t = await target(db, user.id, id);
		if (t.error) return t.error;
		const noticeAt = new Date();
		const closureAt = new Date(noticeAt.getTime() + days * 86_400_000);
		await db.update(households).set({ closureMessage: message, closureNoticeAt: noticeAt, closureAt }).where(eq(households.id, id));
		return { ok: `« ${t.h.name} » est prévenu : le message s'affiche dans son appli. Envoyez aussi l'e-mail préparé.`, notified: id };
	},
	annuler: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const id = String((await request.formData()).get('id') ?? '');
		const t = await target(db, user.id, id);
		if (t.error) return t.error;
		await db
			.update(households)
			.set({ closureMessage: null, closureNoticeAt: null, closureAt: null })
			.where(eq(households.id, id));
		return { ok: `Fermeture de « ${t.h.name} » annulée : le message n'est plus affiché.` };
	},
	supprimer: async ({ request, locals, url, platform }) => {
		const { user, db } = requireOwner(locals, platform?.env, url);
		const form = await request.formData();
		const id = String(form.get('id') ?? '');
		const confirm = String(form.get('confirm') ?? '').trim();
		const t = await target(db, user.id, id);
		if (t.error) return t.error;
		if (!t.h.closureAt) return fail(400, { message: 'Prévenez d’abord le foyer avant de le supprimer' });
		if (confirm !== t.h.name.trim()) return fail(400, { message: 'Recopiez exactement le nom du foyer pour confirmer' });
		const { deletedAccounts } = await deleteHousehold(db, platform?.env.BUCKET, id);
		return {
			ok: `« ${t.h.name} » est supprimé avec ses données${deletedAccounts ? ` et ${deletedAccounts} compte${deletedAccounts > 1 ? 's' : ''}` : ''}.`
		};
	}
};
