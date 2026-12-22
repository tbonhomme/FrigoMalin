import { and, gte, lt, notLike, sql } from 'drizzle-orm';
import { GROQ_PREFIX } from '$lib/server/ai';
import { aiUsage } from '$lib/server/db/schema';
import {
	FEATURES,
	FEATURE_UNITS,
	FREE_DAILY_NEURONS,
	paidOverage,
	usageAdvice,
	utcDayKey,
	utcDayStart,
	type AiFeature
} from '$lib/ai-usage';
import type { OnAiCall } from '$lib/server/ai';

type Db = App.Locals['db'];
const DAY = 86_400_000;
/** Durée de conservation du journal des appels IA */
export const RETENTION_DAYS = 395;

/**
 * Renvoie un callback qui enregistre chaque appel IA réussi. L'écriture se fait
 * après la réponse (waitUntil) et ne fait jamais échouer la demande.
 */
export function aiUsageRecorder(
	db: Db,
	platform: App.Platform | undefined,
	who: { householdId: string; userId: string },
	feature: AiFeature
): OnAiCall {
	return (call) => {
		const write = db
			.insert(aiUsage)
			.values({
				id: crypto.randomUUID(),
				householdId: who.householdId,
				userId: who.userId,
				feature,
				model: call.model,
				inputTokens: call.inputTokens,
				outputTokens: call.outputTokens,
				neurons: call.neurons,
				measured: call.measured
			})
			.run()
			.catch((e) => console.error('suivi conso IA', e));
		platform?.ctx?.waitUntil(write);
	};
}

export interface DayUsage {
	day: string;
	neurons: number;
	calls: number;
}

export interface PeriodUsage {
	neurons: number;
	calls: number;
	/** Nombre de jours de la période (pour la moyenne et la limite cumulée) */
	days: number;
	limit: number;
	byFeature: {
		feature: AiFeature;
		label: string;
		calls: number;
		neurons: number;
		avg: number;
	}[];
}

/** Synthèse de la consommation du compte Cloudflare (tous foyers confondus). */
export async function loadAiUsage(db: Db, householdId: string, now = new Date()) {
	// Conservation limitée à 13 mois (voir la politique de confidentialité)
	await db.delete(aiUsage).where(lt(aiUsage.createdAt, new Date(now.getTime() - RETENTION_DAYS * DAY)));
	const today = utcDayStart(now);
	const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
	const from = Math.min(monthStart, today - 29 * DAY);

	const dayExpr = sql<number>`cast(${aiUsage.createdAt} / ${sql.raw(String(DAY))} as integer)`;
	const rows = await db
		.select({
			day: dayExpr,
			feature: aiUsage.feature,
			calls: sql<number>`count(*)`,
			neurons: sql<number>`sum(${aiUsage.neurons})`,
			mine: sql<number>`sum(case when ${aiUsage.householdId} = ${householdId} then ${aiUsage.neurons} else 0 end)`
		})
		.from(aiUsage)
		// Les appels Groq (IA de secours) ne consomment pas les neurones du compte Cloudflare
		.where(and(gte(aiUsage.createdAt, new Date(from)), notLike(aiUsage.model, `${GROQ_PREFIX}%`)))
		.groupBy(dayExpr, aiUsage.feature)
		.all();

	const period = (start: number): PeriodUsage => {
		const sel = rows.filter((r) => r.day * DAY >= start);
		const days = Math.round((today - start) / DAY) + 1;
		const byFeature = (Object.keys(FEATURES) as AiFeature[]).map((feature) => {
			const fr = sel.filter((r) => r.feature === feature);
			const calls = fr.reduce((s, r) => s + r.calls, 0);
			const neurons = fr.reduce((s, r) => s + r.neurons, 0);
			return {
				feature,
				label: FEATURES[feature],
				calls,
				neurons,
				avg: calls ? neurons / calls : 0
			};
		});
		return {
			neurons: sel.reduce((s, r) => s + r.neurons, 0),
			calls: sel.reduce((s, r) => s + r.calls, 0),
			days,
			limit: days * FREE_DAILY_NEURONS,
			byFeature
		};
	};

	const daily: DayUsage[] = [];
	for (let t = today - 29 * DAY; t <= today; t += DAY) {
		const dr = rows.filter((r) => r.day * DAY === t);
		daily.push({
			day: utcDayKey(t),
			neurons: dr.reduce((s, r) => s + r.neurons, 0),
			calls: dr.reduce((s, r) => s + r.calls, 0)
		});
	}

	const todayP = period(today);
	const week = period(today - 6 * DAY);
	const month = period(monthStart);
	const last30 = daily.map((d) => d.neurons);
	const remaining = Math.max(0, FREE_DAILY_NEURONS - todayP.neurons);
	const avgCost = (f: AiFeature) => {
		const x = period(today - 29 * DAY).byFeature.find((b) => b.feature === f)!;
		return x.calls ? x.avg : null;
	};

	return {
		today: todayP,
		week,
		month,
		daily,
		mineToday: rows.filter((r) => r.day * DAY === today).reduce((s, r) => s + r.mine, 0),
		mineMonth: rows.filter((r) => r.day * DAY >= monthStart).reduce((s, r) => s + r.mine, 0),
		remaining,
		/** Combien d'opérations restent possibles aujourd'hui, d'après le coût moyen observé */
		leftToday: (Object.keys(FEATURES) as AiFeature[]).map((f) => {
			const avg = avgCost(f);
			return {
				feature: f,
				label: FEATURE_UNITS[f],
				avg,
				left: avg ? Math.floor(remaining / avg) : null
			};
		}),
		advice: usageAdvice(last30.slice(-7)),
		/** Coût sur l'offre payante si on avait consommé pareil les 30 derniers jours */
		paidEstimate: paidOverage(last30),
		/** Heure (UTC) de la remise à zéro du quota */
		resetAt: new Date(today + DAY).toISOString()
	};
}
