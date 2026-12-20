export const ZONE_LABELS = {
	frigo: 'Frigo',
	congelateur: 'Congélateur',
	sec: 'Stock sec'
} as const;

export const SLOT_LABELS = {
	midi: 'Midi',
	soir: 'Soir'
} as const;

export const FRESHNESS_LABELS = {
	fresh: 'Frais',
	soon: 'À consommer bientôt',
	urgent: 'Urgent',
	frozen: 'Surgelé'
} as const;
