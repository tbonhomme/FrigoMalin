/**
 * Crédits IA par famille et par jour, en neurones (l'unité de Workers AI).
 * Le compte Cloudflare a 10 000 neurones gratuits par jour pour toutes les
 * familles : une numérisation coûte ≈ 35 neurones, une image ≈ 70, une demande
 * d'idées ≈ 40. 1 000 neurones ≈ 15 à 25 utilisations par jour et par famille.
 */
export const AI_FAMILY_DAILY_DEFAULT = 1_000;
export const AI_LIMIT_SETTING = 'ai_family_daily_neurons';

export interface AiQuota {
	unlimited: boolean;
	limit: number;
	used: number;
	exhausted: boolean;
	/** Heure (Paris) à laquelle les crédits reviennent : 0 h UTC */
	resetLabel: string;
}

/** Heure de Paris correspondant au prochain minuit UTC, par ex. « 1 h » en hiver */
export function resetLabel(now = new Date()) {
	const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
	const h = new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Paris' })
		.formatToParts(new Date(next))
		.find((p) => p.type === 'hour')?.value;
	return `${Number(h ?? 1)} h`;
}

export function computeQuota(limit: number, used: number, unlimited: boolean, now = new Date()): AiQuota {
	return { unlimited, limit, used, exhausted: !unlimited && used >= limit, resetLabel: resetLabel(now) };
}

export function exhaustedMessage(q: Pick<AiQuota, 'limit' | 'resetLabel'>) {
	return q.limit === 0
		? "Forfait IA désactivé pour votre famille. Le reste de l'appli fonctionne normalement"
		: `Forfait IA désactivé : les crédits IA de votre famille pour aujourd'hui sont utilisés. Ils reviennent cette nuit à ${q.resetLabel}. Le reste de l'appli fonctionne normalement`;
}

/** Lit un réglage saisi (nombre entier ≥ 0, plafonné), sinon null */
export function parseLimit(raw: unknown): number | null {
	const s = String(raw ?? '').replace(/\s/g, '');
	if (s === '') return null;
	const n = Number(s);
	if (!Number.isFinite(n) || n < 0) return null;
	return Math.min(Math.round(n), 1_000_000);
}
