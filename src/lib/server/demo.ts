/**
 * Compte de démonstration : chaque visiteur qui clique sur « Essayer la démo »
 * reçoit son propre foyer pré-rempli, effacé automatiquement au bout de 24 h.
 * Les visiteurs ne se voient donc jamais entre eux.
 */

import { and, count, eq, inArray, isNotNull, like, lt } from 'drizzle-orm';
import type { Database } from './db';
import { aiUsage, households, mealPlans, memberships, shoppingItems, stockItems, users, type Zone } from './db/schema';
import { hashPassword, randomToken } from './auth';
import { createRecipe } from './recipes';
import { AiError } from './ai';
import { addDays, toISODate } from '$lib/dates';
import { nameKey } from '$lib/units';
import type { RecipeInput } from '$lib/recipe-types';
import { ACCESS_EMAIL } from '$lib/access';

/** Domaine réservé (.invalid ne peut recevoir aucun e-mail) */
export const DEMO_EMAIL_DOMAIN = '@demo.frigomalin.invalid';
export const DEMO_HOURS = 24;
/** Identifiants publics de la démo, affichés sur /demo : chaque connexion ouvre une démo neuve */
export const DEMO_LOGIN = 'demo';
export const DEMO_PASSWORD = 'frigomalin';
/** Nombre d'utilisations de l'IA offertes par foyer de démo */
export const DEMO_AI_LIMIT = 5;
/** Garde-fou contre les robots : nombre maximal de démos actives */
const MAX_ACTIVE_DEMOS = 300;

export const isDemoEmail = (email: string | null | undefined) => !!email?.endsWith(DEMO_EMAIL_DOMAIN);

type Bucket = R2Bucket | undefined;

/** Efface les foyers et comptes de démo expirés (et leurs photos). */
export async function purgeExpiredDemos(db: Database, bucket: Bucket, now = new Date()) {
	const expired = await db
		.select({ id: households.id })
		.from(households)
		.where(and(isNotNull(households.demoExpiresAt), lt(households.demoExpiresAt, now)))
		.limit(50);
	const ids = expired.map((h) => h.id);
	if (ids.length) {
		if (bucket) {
			for (const id of ids) {
				let cursor: string | undefined;
				do {
					const list = await bucket.list({ prefix: `${id}/`, cursor });
					if (list.objects.length) await bucket.delete(list.objects.map((o) => o.key));
					cursor = list.truncated ? list.cursor : undefined;
				} while (cursor);
			}
		}
		await db.delete(households).where(inArray(households.id, ids));
	}
	// Comptes de démo plus vieux que la durée de vie d'un foyer (+1 h de marge)
	const limit = new Date(now.getTime() - (DEMO_HOURS + 1) * 3_600_000);
	await db.delete(users).where(and(like(users.email, `%${DEMO_EMAIL_DOMAIN}`), lt(users.createdAt, limit)));
}

/** Crée un visiteur, son foyer de démo pré-rempli, et renvoie leurs identifiants. */
export async function createDemo(db: Database, bucket: Bucket, now = new Date()) {
	await purgeExpiredDemos(db, bucket, now).catch((e) => console.error('purge démo', e));

	const active = await db.select({ n: count() }).from(households).where(isNotNull(households.demoExpiresAt)).get();
	if ((active?.n ?? 0) >= MAX_ACTIVE_DEMOS) return null;

	const userId = crypto.randomUUID();
	const householdId = crypto.randomUUID();
	await db.batch([
		db.insert(users).values({
			id: userId,
			name: 'Invité',
			email: `demo-${userId}${DEMO_EMAIL_DOMAIN}`,
			// Mot de passe aléatoire jamais communiqué : on n'entre dans la démo que par le bouton
			passwordHash: await hashPassword(randomToken(24))
		}),
		db.insert(households).values({
			id: householdId,
			name: 'Famille Démo',
			demoExpiresAt: new Date(now.getTime() + DEMO_HOURS * 3_600_000)
		}),
		db.insert(memberships).values({ userId, householdId, role: 'admin' })
	]);
	try {
		await seedDemo(db, householdId, userId, now);
	} catch (e) {
		await db.batch([db.delete(households).where(eq(households.id, householdId)), db.delete(users).where(eq(users.id, userId))]);
		throw e;
	}
	return { userId, householdId };
}

/** Efface tout de suite la démo du visiteur (bouton « Demander un accès »). */
export async function deleteDemo(db: Database, bucket: Bucket, householdId: string, userId: string) {
	const h = await db.select({ demo: households.demoExpiresAt }).from(households).where(eq(households.id, householdId)).get();
	if (!h?.demo) return;
	await db.update(households).set({ demoExpiresAt: new Date(0) }).where(eq(households.id, householdId));
	await purgeExpiredDemos(db, bucket);
	await db.delete(users).where(and(eq(users.id, userId), like(users.email, `%${DEMO_EMAIL_DOMAIN}`)));
}

/** Refuse l'IA quand un foyer de démo a utilisé son quota. */
export async function assertDemoAiAllowed(db: Database, household: App.Locals['household']) {
	if (!household?.demoExpiresAt) return;
	const used = await db.select({ n: count() }).from(aiUsage).where(eq(aiUsage.householdId, household.id)).get();
	if ((used?.n ?? 0) >= DEMO_AI_LIMIT)
		throw new AiError(
			`La démo est limitée à ${DEMO_AI_LIMIT} utilisations de l'IA. Demandez un accès à ${ACCESS_EMAIL} pour continuer`
		);
}

/* ------------------------------------------------------------------ */
/* Données d'exemple                                                   */
/* ------------------------------------------------------------------ */

type DemoStock = [name: string, quantity: number, unit: string, zone: Zone, expiresInDays: number | null];

const STOCK: DemoStock[] = [
	['Courgettes', 3, 'piece', 'frigo', 2],
	['Crème fraîche', 200, 'ml', 'frigo', 1],
	['Yaourts nature', 4, 'piece', 'frigo', 0],
	['Lait demi-écrémé', 1000, 'ml', 'frigo', 5],
	['Œufs', 6, 'piece', 'frigo', 9],
	['Lardons', 200, 'g', 'frigo', 3],
	['Gruyère râpé', 150, 'g', 'frigo', 12],
	['Beurre', 250, 'g', 'frigo', 20],
	['Potiron', 1, 'piece', 'frigo', 6],
	['Pain de mie', 1, 'piece', 'sec', 1],
	['Pâtes', 500, 'g', 'sec', 240],
	['Farine', 1000, 'g', 'sec', 180],
	['Sucre', 750, 'g', 'sec', null],
	['Thon en boîte', 280, 'g', 'sec', 400],
	['Riz basmati', 1000, 'g', 'sec', 300],
	['Petits pois', 1000, 'g', 'congelateur', 120],
	['Épinards hachés', 750, 'g', 'congelateur', 90],
	['Poisson pané', 10, 'piece', 'congelateur', 60]
];

const RECIPES: RecipeInput[] = [
	{
		title: 'Gratin de courgettes',
		servings: 4,
		tags: ['sale', 'plat', 'vegetarien', 'petit-budget', 'anti-gaspi'],
		ingredients: [
			{ name: 'Courgettes', quantity: 3, unit: 'piece' },
			{ name: 'Crème fraîche', quantity: 20, unit: 'cl' },
			{ name: 'Œufs', quantity: 2, unit: 'piece' },
			{ name: 'Gruyère râpé', quantity: 80, unit: 'g' }
		],
		steps: [
			'Préchauffer le four à 200 °C.',
			'Couper les courgettes en rondelles et les faire revenir 10 minutes à la poêle.',
			'Battre les œufs avec la crème, saler et poivrer.',
			'Disposer les courgettes dans un plat, verser le mélange et parsemer de gruyère.',
			'Enfourner 25 minutes, jusqu’à ce que le dessus soit doré.'
		]
	},
	{
		title: 'Velouté de potiron',
		servings: 4,
		tags: ['sale', 'soupe', 'entree', 'vegetarien', 'hiver', 'congelable'],
		ingredients: [
			{ name: 'Potiron', quantity: 1, unit: 'piece' },
			{ name: 'Lait demi-écrémé', quantity: 20, unit: 'cl' },
			{ name: 'Crème fraîche', quantity: 5, unit: 'cl' }
		],
		steps: [
			'Éplucher le potiron et le couper en cubes.',
			'Le faire cuire 20 minutes dans une casserole d’eau salée.',
			'Égoutter, ajouter le lait et mixer finement.',
			'Servir avec un trait de crème fraîche.'
		]
	},
	{
		title: 'Pâtes à la carbonara',
		servings: 4,
		tags: ['sale', 'plat', 'rapide', 'enfants'],
		ingredients: [
			{ name: 'Pâtes', quantity: 400, unit: 'g' },
			{ name: 'Lardons', quantity: 200, unit: 'g' },
			{ name: 'Œufs', quantity: 3, unit: 'piece' },
			{ name: 'Gruyère râpé', quantity: 50, unit: 'g' }
		],
		steps: [
			'Cuire les pâtes dans une grande casserole d’eau salée.',
			'Faire dorer les lardons à la poêle, sans matière grasse.',
			'Battre les œufs avec le fromage et beaucoup de poivre.',
			'Hors du feu, mélanger les pâtes égouttées, les lardons et les œufs.'
		]
	},
	{
		title: 'Rillettes de thon express',
		servings: 6,
		tags: ['sale', 'apero', 'rapide', 'entre-amis'],
		ingredients: [
			{ name: 'Thon en boîte', quantity: 140, unit: 'g' },
			{ name: 'Crème fraîche', quantity: 5, unit: 'cl' },
			{ name: 'Citron', quantity: 1, unit: 'piece' }
		],
		steps: [
			'Égoutter le thon et l’écraser à la fourchette.',
			'Ajouter la crème et le jus du citron, saler et poivrer.',
			'Réserver au frais et servir sur des toasts.'
		]
	},
	{
		title: 'Gâteau au yaourt',
		servings: 8,
		tags: ['sucre', 'dessert', 'gouter', 'enfants', 'petit-budget'],
		ingredients: [
			{ name: 'Yaourts nature', quantity: 1, unit: 'piece' },
			{ name: 'Œufs', quantity: 3, unit: 'piece' },
			{ name: 'Farine', quantity: 250, unit: 'g' },
			{ name: 'Sucre', quantity: 150, unit: 'g' },
			{ name: 'Beurre', quantity: 50, unit: 'g' }
		],
		steps: [
			'Préchauffer le four à 180 °C.',
			'Mélanger le yaourt, le sucre et les œufs.',
			'Ajouter la farine puis le beurre fondu.',
			'Verser dans un moule beurré et cuire 35 minutes.'
		]
	},
	{
		title: 'Pain perdu anti-gaspi',
		servings: 4,
		tags: ['sucre', 'gouter', 'petit-dejeuner', 'anti-gaspi', 'rapide'],
		ingredients: [
			{ name: 'Pain de mie', quantity: 1, unit: 'piece' },
			{ name: 'Lait demi-écrémé', quantity: 25, unit: 'cl' },
			{ name: 'Œufs', quantity: 2, unit: 'piece' },
			{ name: 'Sucre', quantity: 40, unit: 'g' },
			{ name: 'Beurre', quantity: 20, unit: 'g' }
		],
		steps: [
			'Battre les œufs avec le lait et le sucre.',
			'Tremper les tranches de pain dans le mélange.',
			'Les dorer 2 minutes de chaque côté dans le beurre chaud.'
		]
	}
];

const SHOPPING: [string, number | null, string, Zone][] = [
	['Tomates', 6, 'piece', 'frigo'],
	['Pommes', 1000, 'g', 'sec'],
	['Fromage blanc', 500, 'g', 'frigo'],
	['Citron', 2, 'piece', 'frigo'],
	['Bananes', 6, 'piece', 'sec']
];

async function seedDemo(db: Database, householdId: string, userId: string, now: Date) {
	const day = (n: number) => toISODate(addDays(now, n));
	// Une requête par article : D1 limite chaque requête à 100 paramètres
	const [first, ...rest] = STOCK.map(([name, quantity, unit, zone, exp]) =>
		db.insert(stockItems).values({
			id: crypto.randomUUID(),
			householdId,
			name,
			nameKey: nameKey(name),
			quantity,
			unit,
			zone,
			expiresOn: exp == null ? null : day(exp)
		})
	);
	await db.batch([first, ...rest]);
	const ids: string[] = [];
	for (const r of RECIPES) ids.push(await createRecipe(db, householdId, userId, { ...r, source: 'manuel' }));
	const [gratin, veloute, carbo, , , painPerdu] = ids;
	await db.batch([
		db.insert(mealPlans).values([
			{ id: crypto.randomUUID(), householdId, date: day(0), slot: 'soir', recipeId: gratin, servings: 4, createdBy: userId },
			{ id: crypto.randomUUID(), householdId, date: day(1), slot: 'midi', recipeId: carbo, servings: 4, createdBy: userId },
			{ id: crypto.randomUUID(), householdId, date: day(1), slot: 'soir', recipeId: veloute, servings: 4, createdBy: userId },
			{ id: crypto.randomUUID(), householdId, date: day(2), slot: 'midi', recipeId: painPerdu, servings: 4, createdBy: userId },
			{ id: crypto.randomUUID(), householdId, date: day(3), slot: 'soir', recipeId: null, note: 'Restes du frigo', createdBy: userId }
		]),
		db.insert(shoppingItems).values(
			SHOPPING.map(([name, quantity, unit, zone]) => ({
				id: crypto.randomUUID(),
				householdId,
				name,
				nameKey: nameKey(name),
				quantity,
				unit,
				zone,
				source: 'manuel' as const
			}))
		)
	]);
}

