import { and, desc, eq, gt, inArray, isNotNull, isNull, ne } from 'drizzle-orm';
import type { Database } from './db';
import { memberships, passwordResets, sessions, users } from './db/schema';
import { hashPassword, randomToken, sha256 } from './auth';
import { notifyFamily } from './notifications';
import { DEMO_EMAIL_DOMAIN } from './demo';

/** Durée de validité d'un lien de réinitialisation */
export const RESET_HOURS = 24;
/** Une seule demande par compte et par heure (page publique) */
const REQUEST_EVERY_MS = 3_600_000;

/**
 * Demande faite depuis « Mot de passe oublié » : les administrateurs de la famille
 * (cloche) et le superutilisateur la voient. Ne dit jamais si le compte existe.
 */
export async function requestReset(db: Database, email: string): Promise<void> {
	const user = await db.select({ id: users.id, name: users.name, email: users.email }).from(users).where(eq(users.email, email)).get();
	if (!user || user.email.endsWith(DEMO_EMAIL_DOMAIN)) return;
	const recent = await db
		.select({ id: passwordResets.id })
		.from(passwordResets)
		.where(
			and(
				eq(passwordResets.userId, user.id),
				isNull(passwordResets.tokenHash),
				gt(passwordResets.createdAt, new Date(Date.now() - REQUEST_EVERY_MS))
			)
		)
		.get();
	if (recent) return;
	await db.insert(passwordResets).values({ id: crypto.randomUUID(), userId: user.id });
	const families = await db.select({ hid: memberships.householdId }).from(memberships).where(eq(memberships.userId, user.id));
	for (const f of families)
		await notifyFamily(db, f.hid, user, 'compte', 'a oublié son mot de passe : un administrateur peut lui envoyer un lien depuis Admin');
}

/** Demandes en attente (une par compte, la plus récente), éventuellement limitées à certains comptes */
export async function pendingRequests(db: Database, userIds?: string[]) {
	if (userIds && !userIds.length) return [];
	const rows = await db
		.select({ userId: users.id, name: users.name, email: users.email, at: passwordResets.createdAt })
		.from(passwordResets)
		.innerJoin(users, eq(users.id, passwordResets.userId))
		.where(
			and(
				isNull(passwordResets.tokenHash),
				isNull(passwordResets.usedAt),
				userIds ? inArray(passwordResets.userId, userIds) : undefined
			)
		)
		.orderBy(desc(passwordResets.createdAt));
	const seen = new Set<string>();
	return rows
		.filter((r) => !seen.has(r.userId) && seen.add(r.userId))
		.map((r) => ({ ...r, at: r.at.toISOString() }));
}

/**
 * Un administrateur de famille ne peut réinitialiser que le mot de passe d'un membre
 * qui n'appartient à aucune autre famille (sinon : le superutilisateur).
 */
export async function familyCanReset(db: Database, householdId: string, userId: string): Promise<boolean> {
	const rows = await db.select({ hid: memberships.householdId }).from(memberships).where(eq(memberships.userId, userId));
	return rows.length === 1 && rows[0].hid === householdId;
}

/** Comptes de la famille qui appartiennent aussi à une autre famille */
export async function sharedMembers(db: Database, householdId: string): Promise<Set<string>> {
	const mine = db.select({ u: memberships.userId }).from(memberships).where(eq(memberships.householdId, householdId));
	const rows = await db
		.select({ u: memberships.userId })
		.from(memberships)
		.where(and(inArray(memberships.userId, mine), ne(memberships.householdId, householdId)));
	return new Set(rows.map((r) => r.u));
}

/** Crée un lien de réinitialisation (les anciens liens du compte sont annulés, les demandes traitées). */
export async function createResetLink(db: Database, userId: string, createdBy: string): Promise<string> {
	const token = randomToken(24);
	const now = new Date();
	await db.batch([
		db.delete(passwordResets).where(and(eq(passwordResets.userId, userId), isNotNull(passwordResets.tokenHash))),
		db
			.update(passwordResets)
			.set({ usedAt: now })
			.where(and(eq(passwordResets.userId, userId), isNull(passwordResets.tokenHash), isNull(passwordResets.usedAt))),
		db.insert(passwordResets).values({
			id: crypto.randomUUID(),
			userId,
			tokenHash: await sha256(token),
			createdBy,
			expiresAt: new Date(now.getTime() + RESET_HOURS * 3_600_000)
		})
	]);
	return token;
}

/** Compte visé par un lien encore valable, ou null */
export async function findValidReset(db: Database, token: string) {
	if (!token || token.length > 100) return null;
	return (
		(await db
			.select({ id: passwordResets.id, userId: users.id, name: users.name, email: users.email })
			.from(passwordResets)
			.innerJoin(users, eq(users.id, passwordResets.userId))
			.where(
				and(
					eq(passwordResets.tokenHash, await sha256(token)),
					isNull(passwordResets.usedAt),
					gt(passwordResets.expiresAt, new Date())
				)
			)
			.get()) ?? null
	);
}

/** Comparaison en temps constant (code de secours) */
export function sameSecret(a: string, b: string): boolean {
	const x = new TextEncoder().encode(a);
	const y = new TextEncoder().encode(b);
	let diff = x.length ^ y.length;
	for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
	return diff === 0;
}

/** Code de secours du superutilisateur : actif seulement s'il fait au moins 16 caractères */
export function recoveryCodeMatches(code: string, secret: string | undefined): boolean {
	return !!secret && secret.length >= 16 && !!code && sameSecret(code.trim(), secret.trim());
}

/** Nouveau mot de passe : le lien est consommé et toutes les sessions du compte sont fermées. */
export async function applyReset(db: Database, resetId: string, userId: string, password: string) {
	await db.batch([
		db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, userId)),
		db.update(passwordResets).set({ usedAt: new Date() }).where(eq(passwordResets.id, resetId)),
		db.delete(sessions).where(eq(sessions.userId, userId))
	]);
}
