/**
 * Catégories (tags) des recettes. Une recette peut en avoir plusieurs :
 * par exemple « Salé » + « Apéro » + « Rapide ».
 * Les clés sont stockées en base : ne pas les renommer, seulement en ajouter.
 */

export interface TagGroup {
	id: string;
	label: string;
	/** Affiché en premier dans les filtres du carnet */
	primary?: boolean;
	tags: { key: string; label: string; emoji: string }[];
}

export const TAG_GROUPS: TagGroup[] = [
	{
		id: 'saveur',
		label: 'Saveur',
		primary: true,
		tags: [
			{ key: 'sale', label: 'Salé', emoji: '🧂' },
			{ key: 'sucre', label: 'Sucré', emoji: '🍯' }
		]
	},
	{
		id: 'type',
		label: 'Type de plat',
		primary: true,
		tags: [
			{ key: 'apero', label: 'Apéro', emoji: '🥂' },
			{ key: 'entree', label: 'Entrée', emoji: '🥗' },
			{ key: 'plat', label: 'Plat principal', emoji: '🍲' },
			{ key: 'accompagnement', label: 'Accompagnement', emoji: '🥔' },
			{ key: 'dessert', label: 'Dessert', emoji: '🍰' },
			{ key: 'petit-dejeuner', label: 'Petit-déjeuner', emoji: '🥐' },
			{ key: 'gouter', label: 'Goûter', emoji: '🍪' },
			{ key: 'soupe', label: 'Soupe', emoji: '🥣' },
			{ key: 'sauce', label: 'Sauce', emoji: '🫙' },
			{ key: 'boisson', label: 'Boisson', emoji: '🍹' }
		]
	},
	{
		id: 'regime',
		label: 'Régime',
		tags: [
			{ key: 'vegetarien', label: 'Végétarien', emoji: '🥕' },
			{ key: 'vegan', label: 'Vegan', emoji: '🌱' },
			{ key: 'sans-gluten', label: 'Sans gluten', emoji: '🌾' },
			{ key: 'sans-lactose', label: 'Sans lactose', emoji: '🥛' }
		]
	},
	{
		id: 'pratique',
		label: 'Pratique',
		tags: [
			{ key: 'rapide', label: 'Rapide (- de 30 min)', emoji: '⏱️' },
			{ key: 'petit-budget', label: 'Petit budget', emoji: '💶' },
			{ key: 'anti-gaspi', label: 'Anti-gaspi', emoji: '♻️' },
			{ key: 'enfants', label: 'Les enfants adorent', emoji: '🧒' },
			{ key: 'a-l-avance', label: 'À préparer à l’avance', emoji: '📦' },
			{ key: 'congelable', label: 'Se congèle', emoji: '❄️' }
		]
	},
	{
		id: 'occasion',
		label: 'Occasion et saison',
		tags: [
			{ key: 'fetes', label: 'Fêtes', emoji: '🎄' },
			{ key: 'entre-amis', label: 'Entre amis', emoji: '🎉' },
			{ key: 'pique-nique', label: 'Pique-nique', emoji: '🧺' },
			{ key: 'printemps', label: 'Printemps', emoji: '🌷' },
			{ key: 'ete', label: 'Été', emoji: '☀️' },
			{ key: 'automne', label: 'Automne', emoji: '🍂' },
			{ key: 'hiver', label: 'Hiver', emoji: '⛄' }
		]
	}
];

export const ALL_TAGS = TAG_GROUPS.flatMap((g) => g.tags);
export const TAG_KEYS = ALL_TAGS.map((t) => t.key);
const BY_KEY = new Map(ALL_TAGS.map((t) => [t.key, t]));
const ORDER = new Map(TAG_KEYS.map((k, i) => [k, i]));

export function tagInfo(key: string) {
	return BY_KEY.get(key);
}

/** Garde uniquement les clés connues, sans doublon, dans l'ordre du catalogue. */
export function normalizeTags(input: unknown): string[] {
	const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(',') : [];
	const keys = new Set(list.map((t) => String(t).trim().toLowerCase()).filter((k) => BY_KEY.has(k)));
	return [...keys].sort((a, b) => ORDER.get(a)! - ORDER.get(b)!);
}

/** Lecture de la colonne SQL (JSON) en tolérant les valeurs vides ou abîmées. */
export function parseTagsColumn(raw: string | null | undefined): string[] {
	if (!raw) return [];
	try {
		return normalizeTags(JSON.parse(raw));
	} catch {
		return [];
	}
}
