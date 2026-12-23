/**
 * Avis des utilisateurs : libellés et règles de l'invitation à donner son avis.
 */

export const FEEDBACK_KIND_LABELS = {
	probleme: { label: 'Un problème', emoji: '🐞' },
	idee: { label: 'Une idée', emoji: '💡' },
	bravo: { label: 'Un compliment', emoji: '👏' }
} as const;

export const FEEDBACK_STATUS_LABELS = {
	nouveau: 'Nouveau',
	vu: 'Lu',
	prevu: 'Prévu',
	traite: 'Réalisé',
	refuse: 'Pas retenu'
} as const;

/** Statut vu par l'auteur, dans sa « Boîte à idées » */
export const AUTHOR_STATUS = {
	nouveau: { label: 'Envoyé', tone: 'neutral' },
	vu: { label: 'Lu par l’équipe', tone: 'neutral' },
	prevu: { label: 'Prévu', tone: 'accent' },
	traite: { label: 'Réalisé 🎉', tone: 'ok' },
	refuse: { label: 'Pas retenu', tone: 'muted' }
} as const;

/** Statuts qui méritent de prévenir l'auteur (point sur l'ampoule) */
export const NOTIFY_AUTHOR_STATUSES: readonly string[] = ['prevu', 'traite', 'refuse'];

/** L'invitation apparaît après ce nombre de jours d'utilisation */
export const ASK_AFTER_DAYS = 5;
/** Puis au plus une fois tous les … jours, tant qu'aucun avis récent n'a été donné */
export const REASK_DAYS = 60;

const DAY = 86_400_000;

export function shouldAskFeedback(
	accountCreatedAt: Date,
	askedAt: Date | null,
	lastFeedbackAt: Date | null,
	now = new Date()
): boolean {
	if (now.getTime() - accountCreatedAt.getTime() < ASK_AFTER_DAYS * DAY) return false;
	if (askedAt && now.getTime() - askedAt.getTime() < REASK_DAYS * DAY) return false;
	if (lastFeedbackAt && now.getTime() - lastFeedbackAt.getTime() < REASK_DAYS * DAY) return false;
	return true;
}

export interface FeedbackSummary {
	count: number;
	rated: number;
	/** Note moyenne sur 5, arrondie au dixième (null sans note) */
	average: number | null;
	/** Nombre d'avis par note, de 1 à 5 */
	stars: [number, number, number, number, number];
	byKind: Record<keyof typeof FEEDBACK_KIND_LABELS, number>;
	fresh: number;
}

export function summarizeFeedback(items: { rating: number | null; kind: string; status: string }[]): FeedbackSummary {
	const stars: FeedbackSummary['stars'] = [0, 0, 0, 0, 0];
	const byKind = { probleme: 0, idee: 0, bravo: 0 };
	let sum = 0;
	let rated = 0;
	let fresh = 0;
	for (const f of items) {
		if (f.rating && f.rating >= 1 && f.rating <= 5) {
			stars[f.rating - 1]++;
			sum += f.rating;
			rated++;
		}
		if (f.kind in byKind) byKind[f.kind as keyof typeof byKind]++;
		if (f.status === 'nouveau') fresh++;
	}
	return { count: items.length, rated, average: rated ? Math.round((sum / rated) * 10) / 10 : null, stars, byKind, fresh };
}
