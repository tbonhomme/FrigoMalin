/** Mes articles : favoris (cœur) et articles achetés souvent, proposés dans la liste de courses */

export interface FrequentItem {
	id: string;
	name: string;
	nameKey: string;
	favorite: boolean;
	timesBought: number;
	lastBoughtAt: string | null;
}

/** Un article est « souvent acheté » à partir de ce nombre d'achats */
export const FREQUENT_MIN = 2;
/** Nombre maximal d'articles « souvent achetés » proposés */
export const FREQUENT_MAX = 16;

/** Favoris par ordre alphabétique, puis les plus achetés (hors favoris) */
export function splitSuggestions<T extends FrequentItem>(items: T[]) {
	const favorites = items.filter((i) => i.favorite).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
	const frequent = items
		.filter((i) => !i.favorite && i.timesBought >= FREQUENT_MIN)
		.sort((a, b) => b.timesBought - a.timesBought || (b.lastBoughtAt ?? '').localeCompare(a.lastBoughtAt ?? ''))
		.slice(0, FREQUENT_MAX);
	return { favorites, frequent };
}
