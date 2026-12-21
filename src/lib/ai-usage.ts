/**
 * Consommation Workers AI exprimée en « neurones », l'unité de facturation de
 * Cloudflare. Tarifs relevés sur
 * https://developers.cloudflare.com/workers-ai/platform/pricing/ (déc. 2026).
 * Ce sont des estimations : le tableau de bord Cloudflare fait foi.
 */

/** Allocation gratuite quotidienne (offres Free et Paid), remise à zéro à 0 h UTC. */
export const FREE_DAILY_NEURONS = 10_000;
/** Prix au-delà de l'allocation gratuite (offre Workers Paid), en dollars. */
export const PRICE_PER_1000_NEURONS = 0.011;
/** Abonnement mensuel Workers Paid, en dollars. */
export const WORKERS_PAID_MONTHLY = 5;

/** Neurones par million de tokens (entrée, sortie). */
const TEXT_RATES: Record<string, [number, number]> = {
	'@cf/google/gemma-4-26b-a4b-it': [9_091, 27_273],
	'@cf/meta/llama-4-scout-17b-16e-instruct': [24_545, 77_273],
	'@cf/zai-org/glm-4.7-flash': [5_500, 36_400]
};
/** Tarif prudent pour un modèle non répertorié. */
const UNKNOWN_TEXT_RATE: [number, number] = [25_000, 80_000];

/** flux-1-schnell : 4,80 neurones par tuile 512×512 et 9,60 par étape. */
const IMAGE_RATES: Record<string, { tile: number; step: number }> = {
	'@cf/black-forest-labs/flux-1-schnell': { tile: 4.8, step: 9.6 }
};

export const FEATURES = {
	scan: 'Numérisation de recettes',
	idees: 'Idées de recettes',
	image: 'Photos générées'
} as const;
export type AiFeature = keyof typeof FEATURES;
/** Libellé au pluriel pour « il reste ≈ N … » */
export const FEATURE_UNITS: Record<AiFeature, string> = {
	scan: 'numérisations',
	idees: "demandes d'idées (3 recettes chacune)",
	image: 'photos générées'
};

export function textNeurons(model: string, inputTokens: number, outputTokens: number): number {
	const [i, o] = TEXT_RATES[model] ?? UNKNOWN_TEXT_RATE;
	return (inputTokens * i + outputTokens * o) / 1_000_000;
}

/** Image carrée de `size` pixels de côté (1024 par défaut chez flux). */
export function imageNeurons(model: string, steps: number, size = 1024): number {
	const r = IMAGE_RATES[model] ?? { tile: 4.8, step: 9.6 };
	const tiles = Math.ceil(size / 512) ** 2;
	return tiles * r.tile + steps * r.step;
}

/** Début du jour UTC (le quota gratuit repart à 0 h UTC). */
export function utcDayStart(d: Date): number {
	return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** Clé AAAA-MM-JJ du jour UTC. */
export const utcDayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Coût estimé sur l'offre payante pour une série de consommations quotidiennes. */
export function paidOverage(dailyNeurons: number[]): number {
	const extra = dailyNeurons.reduce((s, n) => s + Math.max(0, n - FREE_DAILY_NEURONS), 0);
	return (extra / 1000) * PRICE_PER_1000_NEURONS;
}

export type UsageAdvice = 'ok' | 'attention' | 'pro';

/**
 * Conseil : « pro » si la limite a été atteinte plusieurs jours sur la période
 * ou si la moyenne dépasse 80 % ; « attention » au-delà de 50 % ou si un jour a
 * dépassé 80 %.
 */
export function usageAdvice(dailyNeurons: number[]): UsageAdvice {
	if (!dailyNeurons.length) return 'ok';
	const avg = dailyNeurons.reduce((s, n) => s + n, 0) / dailyNeurons.length;
	const over = dailyNeurons.filter((n) => n >= FREE_DAILY_NEURONS).length;
	const high = dailyNeurons.filter((n) => n >= FREE_DAILY_NEURONS * 0.8).length;
	if (over >= 3 || avg >= FREE_DAILY_NEURONS * 0.8) return 'pro';
	if (over >= 1 || high >= 1 || avg >= FREE_DAILY_NEURONS * 0.5) return 'attention';
	return 'ok';
}
