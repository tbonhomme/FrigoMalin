import { sameIngredient, type BaseUnit } from './units';

/** Produit du stock proposé lors de la saisie d'une recette (quantités cumulées par nom et unité) */
export interface StockPick {
	name: string;
	key: string;
	quantity: number;
	unit: BaseUnit;
	/** Date limite la plus proche (AAAA-MM-JJ) */
	expiresOn: string | null;
}

/** Produits du stock qui correspondent à un ingrédient (même nom normalisé, ou nom plus précis) */
export function stockMatches(stock: StockPick[], ingredientKey: string): StockPick[] {
	return ingredientKey ? stock.filter((s) => sameIngredient(s.key, ingredientKey)) : [];
}
