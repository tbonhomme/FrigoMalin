import { and, eq, gte, sql } from 'drizzle-orm';
import type { Database } from './db';
import { aiUsage, appSettings, households, memberships, users } from './db/schema';
import { AiError } from './ai';
import { assertDemoAiAllowed } from './demo';
import { parseOwnerEmails } from '$lib/closure';
import { utcDayStart } from '$lib/ai-usage';
import { AI_FAMILY_DAILY_DEFAULT, AI_LIMIT_SETTING, computeQuota, exhaustedMessage, type AiQuota } from '$lib/ai-quota';

type Env = App.Platform['env'] | undefined;

/** Crédits IA quotidiens par défaut (réglage du superutilisateur) */
export async function defaultAiLimit(db: Database) {
	const row = await db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, AI_LIMIT_SETTING)).get();
	const n = row ? Number(row.value) : NaN;
	return Number.isFinite(n) && n >= 0 ? n : AI_FAMILY_DAILY_DEFAULT;
}

export async function setDefaultAiLimit(db: Database, value: number) {
	await db
		.insert(appSettings)
		.values({ key: AI_LIMIT_SETTING, value: String(value) })
		.onConflictDoUpdate({ target: appSettings.key, set: { value: String(value), updatedAt: new Date() } });
}

/** Neurones utilisés aujourd'hui (jour UTC) par famille */
export async function usedTodayByFamily(db: Database, now = new Date()) {
	const rows = await db
		.select({ householdId: aiUsage.householdId, neurons: sql<number>`sum(${aiUsage.neurons})` })
		.from(aiUsage)
		.where(gte(aiUsage.createdAt, new Date(utcDayStart(now))))
		.groupBy(aiUsage.householdId)
		.all();
	return new Map(rows.map((r) => [r.householdId, Math.round(r.neurons ?? 0)]));
}

/** La famille du superutilisateur n'a pas de limite */
async function hasSuperuser(db: Database, householdId: string, env: Env) {
	const owners = parseOwnerEmails(env?.OWNER_EMAILS);
	if (!owners.length) return false;
	const members = await db
		.select({ email: users.email })
		.from(memberships)
		.innerJoin(users, eq(users.id, memberships.userId))
		.where(eq(memberships.householdId, householdId))
		.all();
	return members.some((m) => owners.includes(m.email.toLowerCase()));
}

export async function familyAiQuota(db: Database, householdId: string, env: Env, now = new Date()): Promise<AiQuota> {
	const [h, used, unlimited, fallback] = await Promise.all([
		db.select({ limit: households.aiDailyLimit }).from(households).where(eq(households.id, householdId)).get(),
		db
			.select({ n: sql<number>`coalesce(sum(${aiUsage.neurons}), 0)` })
			.from(aiUsage)
			.where(and(eq(aiUsage.householdId, householdId), gte(aiUsage.createdAt, new Date(utcDayStart(now)))))
			.get(),
		hasSuperuser(db, householdId, env),
		defaultAiLimit(db)
	]);
	return computeQuota(h?.limit ?? fallback, Math.round(used?.n ?? 0), unlimited, now);
}

/**
 * À appeler avant chaque utilisation de l'IA : quota de la démo, puis crédits
 * du jour de la famille. Le reste de l'appli n'est jamais bloqué.
 */
export async function assertAiAllowed(db: Database, household: App.Locals['household'], env: Env) {
	if (!household) return;
	if (household.demoExpiresAt) return assertDemoAiAllowed(db, household);
	const q = await familyAiQuota(db, household.id, env);
	if (q.exhausted) throw new AiError(exhaustedMessage(q));
}
