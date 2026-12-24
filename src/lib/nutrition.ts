/** Nutri-Score, groupe NOVA et repères nutritionnels (données Open Food Facts) */

export type Nutriscore = 'a' | 'b' | 'c' | 'd' | 'e' | 'unknown' | 'not-applicable';
export type Level = 'low' | 'moderate' | 'high';
export const NUTRIENTS = ['fat', 'saturated-fat', 'sugars', 'salt'] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type NutrientLevels = Partial<Record<Nutrient, Level>>;

export const GRADES = ['a', 'b', 'c', 'd', 'e'] as const;

const GRADE_TEXT: Record<(typeof GRADES)[number], string> = {
	a: 'Très bonne qualité nutritionnelle',
	b: 'Bonne qualité nutritionnelle',
	c: 'Qualité nutritionnelle moyenne',
	d: 'Qualité nutritionnelle médiocre : à consommer avec modération',
	e: 'Mauvaise qualité nutritionnelle : à consommer occasionnellement'
};

export const NOVA_TEXT: Record<number, string> = {
	1: 'Aliment brut ou peu transformé',
	2: 'Ingrédient culinaire transformé',
	3: 'Aliment transformé',
	4: 'Aliment ultra-transformé'
};

export const NUTRIENT_LABELS: Record<Nutrient, string> = {
	fat: 'Matières grasses',
	'saturated-fat': 'Graisses saturées',
	sugars: 'Sucres',
	salt: 'Sel'
};

export const LEVEL_LABELS: Record<Level, string> = { low: 'faible', moderate: 'modéré', high: 'élevé' };

export function parseNutriscore(value: unknown): Nutriscore | null {
	const v = String(value ?? '').toLowerCase();
	if ((GRADES as readonly string[]).includes(v) || v === 'unknown' || v === 'not-applicable') return v as Nutriscore;
	return null;
}

export function parseNutrientLevels(value: unknown): NutrientLevels {
	const out: NutrientLevels = {};
	if (!value || typeof value !== 'object') return out;
	for (const n of NUTRIENTS) {
		const l = (value as Record<string, unknown>)[n];
		if (l === 'low' || l === 'moderate' || l === 'high') out[n] = l;
	}
	return out;
}

/** Phrase courte pour une note ; null si la note est inconnue */
export function gradeText(grade: Nutriscore | null): string | null {
	if (!grade) return null;
	if (grade === 'not-applicable') return 'Le Nutri-Score ne s’applique pas à ce produit (eau, café, thé, épices…).';
	if (grade === 'unknown') return null;
	return GRADE_TEXT[grade];
}
