import { and, eq, gt } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import type { Database } from './db';
import { sessions, users, memberships, households } from './db/schema';

export const SESSION_COOKIE = 'fm_session';
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100_000; // maximum accepté par Web Crypto sur Workers

const enc = new TextEncoder();

function toB64(bytes: ArrayBuffer | Uint8Array): string {
	const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let s = '';
	for (const b of arr) s += String.fromCharCode(b);
	return btoa(s);
}

function fromB64(s: string): Uint8Array<ArrayBuffer> {
	return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

function toB64Url(bytes: Uint8Array): string {
	return toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(bytes = 32): string {
	return toB64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number): Promise<Uint8Array> {
	const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
		key,
		256
	);
	return new Uint8Array(bits);
}

/** Format stocké : pbkdf2$<itérations>$<sel b64>$<hash b64> */
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
	return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [scheme, iter, saltB64, hashB64] = stored.split('$');
	if (scheme !== 'pbkdf2' || !iter || !saltB64 || !hashB64) return false;
	const expected = fromB64(hashB64);
	const actual = await pbkdf2(password, fromB64(saltB64), Number(iter));
	if (actual.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
	return diff === 0;
}

export async function sha256(value: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', enc.encode(value));
	return toB64Url(new Uint8Array(digest));
}

export async function createSession(
	db: Database,
	cookies: Cookies,
	userId: string,
	activeHouseholdId: string | null,
	secure: boolean
) {
	const token = randomToken();
	const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
	await db.insert(sessions).values({ id: await sha256(token), userId, activeHouseholdId, expiresAt });
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		expires: expiresAt
	});
}

export async function destroySession(db: Database, cookies: Cookies) {
	const token = cookies.get(SESSION_COOKIE);
	if (token) await db.delete(sessions).where(eq(sessions.id, await sha256(token)));
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function loadSession(db: Database, token: string) {
	const sessionId = await sha256(token);
	const row = await db
		.select({ session: sessions, user: { id: users.id, email: users.email, name: users.name } })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, new Date())))
		.get();
	if (!row) return null;

	let household: App.Locals['household'] = null;
	if (row.session.activeHouseholdId) {
		const m = await db
			.select({
				id: households.id,
				name: households.name,
				role: memberships.role,
				themePrimary: households.themePrimary,
				themeAccent: households.themeAccent,
				demoExpiresAt: households.demoExpiresAt,
				closureAt: households.closureAt,
				pendingSince: households.pendingSince,
				closureMessage: households.closureMessage
			})
			.from(memberships)
			.innerJoin(households, eq(households.id, memberships.householdId))
			.where(and(eq(memberships.userId, row.user.id), eq(memberships.householdId, row.session.activeHouseholdId)))
			.get();
		household = m
			? {
					id: m.id,
					name: m.name,
					role: m.role,
					themePrimary: m.themePrimary,
					themeAccent: m.themeAccent,
					demoExpiresAt: m.demoExpiresAt?.toISOString() ?? null,
					closureAt: m.closureAt?.toISOString() ?? null,
					pendingSince: m.pendingSince?.toISOString() ?? null,
					closureMessage: m.closureMessage
				}
			: null;
	}
	return { sessionId, user: row.user, household };
}

export async function setActiveHousehold(db: Database, sessionId: string, householdId: string | null) {
	await db.update(sessions).set({ activeHouseholdId: householdId }).where(eq(sessions.id, sessionId));
}
