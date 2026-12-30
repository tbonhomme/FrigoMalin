/** Prix des articles et coût estimé d'une recette */
import { round, sameIngredient } from '$lib/units';

export interface KnownPrice {
	nameKey: string;
	/** Unité de base : g, ml ou piece */
	unit: string;
	/** € par unité de base */
	unitPrice: number;
}

export interface CostLine {
	nameKey: string;
	quantity: number | null;
	unit: string;
}

export const euro = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

/** Prix payé pour une quantité (en unité de base) → € par unité de base ; null si incohérent */
export function unitPriceOf(price: number, quantity: number): number | null {
	if (!Number.isFinite(price) || !Number.isFinite(quantity) || price <= 0 || quantity <= 0 || price > 10_000) return null;
	return price / quantity;
}

/** « 2,49 €/kg », « 1,10 €/L », « 0,35 €/pièce » */
export function formatUnitPrice(p: { unit: string; unitPrice: number }): string {
	if (p.unit === 'g') return `${euro(p.unitPrice * 1000)}/kg`;
	if (p.unit === 'ml') return `${euro(p.unitPrice * 1000)}/L`;
	return `${euro(p.unitPrice)}/pièce`;
}

/** Prix connu pour un ingrédient : même nom d'abord, sinon un nom proche (« lait » ↔ « lait demi écrémé »), même unité */
export function findPrice<T extends KnownPrice>(prices: T[], nameKey: string, unit: string): T | null {
	const sameUnit = prices.filter((p) => p.unit === unit);
	return sameUnit.find((p) => p.nameKey === nameKey) ?? sameUnit.find((p) => sameIngredient(p.nameKey, nameKey)) ?? null;
}

export interface RecipeCost {
	/** Coût de chaque ligne (null = sans prix ou sans quantité) */
	lines: (number | null)[];
	total: number;
	priced: number;
	/** Lignes avec une quantité mais sans prix connu */
	unpriced: number;
}

/** Coût estimé : somme des quantités × prix connus (factor = changement du nombre de personnes) */
export function recipeCost(lines: CostLine[], prices: KnownPrice[], factor = 1): RecipeCost {
	let total = 0;
	let priced = 0;
	let unpriced = 0;
	const out = lines.map((l) => {
		if (l.quantity == null || l.quantity <= 0) return null;
		const p = findPrice(prices, l.nameKey, l.unit);
		if (!p) {
			unpriced++;
			return null;
		}
		const cost = l.quantity * factor * p.unitPrice;
		total += cost;
		priced++;
		return round(cost);
	});
	return { lines: out, total: round(total), priced, unpriced };
}
