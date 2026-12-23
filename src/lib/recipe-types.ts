export interface IngredientInput {
	name: string;
	quantity: number | null;
	unit: string;
}

export interface RecipeInput {
	title: string;
	servings: number;
	ingredients: IngredientInput[];
	steps: string[];
	source?: 'manuel' | 'magazine' | 'ia' | 'web' | 'communaute';
	/** Page web d'origine (import par adresse) */
	sourceUrl?: string | null;
	/** Catégories : clés de $lib/recipe-tags */
	tags?: string[];
	/** Clé de la photo dans R2 (null = pas de photo) */
	photoKey?: string | null;
	/** Photo de la page du magazine, gardée même si une autre photo est choisie */
	magazinePhotoKey?: string | null;
}

export const RECIPE_UNITS = [
	{ value: 'piece', label: 'pièce(s)' },
	{ value: 'g', label: 'g' },
	{ value: 'kg', label: 'kg' },
	{ value: 'ml', label: 'ml' },
	{ value: 'cl', label: 'cl' },
	{ value: 'l', label: 'L' },
	{ value: 'c.s.', label: 'c. à soupe' },
	{ value: 'c.c.', label: 'c. à café' }
];
