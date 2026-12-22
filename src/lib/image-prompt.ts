/**
 * Consigne envoyée au modèle d'image (flux-1-schnell) pour la photo d'une recette.
 * Le modèle comprend mal le français : les ingrédients courants sont traduits,
 * et la consigne insiste pour que chacun soit reconnaissable dans l'assiette.
 */
import { nameKey } from './units';

const EN: Record<string, string> = {
	courgette: 'zucchini',
	aubergine: 'eggplant',
	tomate: 'tomatoes',
	'tomate cerise': 'cherry tomatoes',
	carotte: 'carrots',
	poireau: 'leeks',
	oignon: 'onions',
	echalote: 'shallots',
	ail: 'garlic',
	'pomme terre': 'potatoes',
	patate: 'potatoes',
	poivron: 'bell peppers',
	champignon: 'mushrooms',
	epinard: 'spinach',
	brocoli: 'broccoli',
	'chou fleur': 'cauliflower',
	chou: 'cabbage',
	salade: 'green salad',
	concombre: 'cucumber',
	'haricot vert': 'green beans',
	'petit poi': 'green peas',
	potiron: 'pumpkin',
	citrouille: 'pumpkin',
	'butternut': 'butternut squash',
	navet: 'turnips',
	betterave: 'beetroot',
	celeri: 'celery',
	avocat: 'avocado',
	pomme: 'apples',
	poire: 'pears',
	banane: 'bananas',
	citron: 'lemon',
	orange: 'oranges',
	fraise: 'strawberries',
	framboise: 'raspberries',
	oeuf: 'eggs',
	lait: 'milk',
	beurre: 'butter',
	creme: 'cream',
	'creme fraiche': 'crème fraîche',
	fromage: 'cheese',
	'gruyere rape': 'grated gruyère cheese',
	gruyere: 'gruyère cheese',
	emmental: 'emmental cheese',
	comte: 'comté cheese',
	parmesan: 'parmesan',
	mozzarella: 'mozzarella',
	chevre: 'goat cheese',
	'fromage chevre': 'goat cheese',
	yaourt: 'yogurt',
	jambon: 'ham',
	lardon: 'bacon lardons',
	bacon: 'bacon',
	saucisse: 'sausages',
	'boudin noir': 'black pudding',
	boudin: 'black pudding',
	poulet: 'chicken',
	dinde: 'turkey',
	boeuf: 'beef',
	'boeuf hache': 'ground beef',
	'viande hachee': 'ground beef',
	steak: 'steak',
	porc: 'pork',
	veau: 'veal',
	agneau: 'lamb',
	canard: 'duck',
	saumon: 'salmon',
	thon: 'tuna',
	cabillaud: 'cod',
	crevette: 'shrimp',
	moule: 'mussels',
	pate: 'pasta',
	spaghetti: 'spaghetti',
	riz: 'rice',
	semoule: 'couscous semolina',
	lentille: 'lentils',
	'pois chiche': 'chickpeas',
	farine: 'flour',
	sucre: 'sugar',
	chocolat: 'chocolate',
	pain: 'bread',
	'pate feuilletee': 'puff pastry',
	'pate brisee': 'shortcrust pastry',
	'pate a pizza': 'pizza dough',
	'huile olive': 'olive oil',
	persil: 'parsley',
	basilic: 'basil',
	ciboulette: 'chives',
	coriandre: 'coriander',
	thym: 'thyme',
	romarin: 'rosemary',
	'noix muscade': 'nutmeg',
	noix: 'walnuts',
	amande: 'almonds',
	miel: 'honey'
};

/** Ingrédients sans intérêt visuel (assaisonnements) */
const INVISIBLE = new Set(['sel', 'poivre', 'eau', 'huile', 'sel poivre', 'levure', 'sucre vanille']);

/** Nom d'ingrédient en anglais si connu, sinon tel quel */
export function translateIngredient(name: string): string {
	const key = nameKey(name);
	if (EN[key]) return EN[key];
	// « Courgettes bio », « Lardons fumés » : on cherche la plus longue clé connue au début du nom
	const words = key.split(' ');
	for (let n = words.length - 1; n > 0; n--) {
		const hit = EN[words.slice(0, n).join(' ')];
		if (hit) return hit;
	}
	return name.trim();
}

/** Nettoie la description du plat fini renvoyée par le modèle texte (une ligne, sans guillemets) */
export function cleanDishDescription(text: string | null | undefined): string | null {
	const d = String(text ?? '')
		.replace(/<think>[\s\S]*?<\/think>/g, '')
		.replace(/[\r\n]+/g, ' ')
		.replace(/^["'\s]+|["'\s]+$/g, '')
		.replace(/\s{2,}/g, ' ')
		.trim();
	return d.length >= 15 ? d.slice(0, 500) : null;
}

/**
 * Consigne pour l'image. Avec `dish` (aspect du plat fini, décrit en anglais par le
 * modèle texte), l'image montre le vrai plat : un parmentier est un gratin de purée,
 * pas des pommes de terre en morceaux. Sans description, on retombe sur le titre et
 * les ingrédients.
 */
export function recipeImagePrompt(title: string, ingredients: string[], dish?: string | null): string {
	const visible = [
		...new Set(
			ingredients
				.map((i) => i.trim())
				.filter((i) => i && !INVISIBLE.has(nameKey(i)))
				.map(translateIngredient)
		)
	].slice(0, 10);
	const name = title.slice(0, 120);
	const style =
		' Natural daylight, appetizing, realistic, sharp focus, no text, no people, no raw ingredients scattered around.';
	if (dish) {
		return (
			`Professional food photography of ${dish} This is the French home-cooked dish "${name}", shown finished and ready to eat.` +
			(visible.length ? ` It is made with ${visible.join(', ')}.` : '') +
			style
		);
	}
	return (
		`Professional food photography of the finished French home-cooked dish "${name}", as it is traditionally served.` +
		(visible.length ? ` It is made with ${visible.join(', ')}.` : '') +
		' On a rustic wooden kitchen table.' +
		style
	);
}
