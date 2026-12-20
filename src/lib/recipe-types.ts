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
	photoKey?: string | null;
	source?: 'manuel' | 'magazine' | 'ia';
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
