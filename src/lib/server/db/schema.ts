import { sql } from 'drizzle-orm';
import {
	sqliteTable,
	text,
	integer,
	real,
	primaryKey,
	index,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';

const now = sql`(unixepoch() * 1000)`;
const createdAt = () =>
	integer('created_at', { mode: 'timestamp_ms' }).notNull().default(now);

export const ROLES = ['admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

export const ZONES = ['frigo', 'congelateur', 'sec'] as const;
export type Zone = (typeof ZONES)[number];

export const SLOTS = ['midi', 'soir'] as const;
export type Slot = (typeof SLOTS)[number];

/* ------------------------------------------------------------------ */
/* Socle authentification & foyers                                     */
/* ------------------------------------------------------------------ */

export const users = sqliteTable('users', {
	id: text('id').primaryKey(),
	email: text('email').notNull().unique(),
	name: text('name').notNull(),
	passwordHash: text('password_hash').notNull(),
	/** Dernière invitation à donner son avis (répondue ou « plus tard ») */
	feedbackAskedAt: integer('feedback_asked_at', { mode: 'timestamp_ms' }),
	createdAt: createdAt()
});

export const households = sqliteTable('households', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	/** Surcharge facultative des couleurs du thème (menu d'administration) */
	themePrimary: text('theme_primary'),
	themeAccent: text('theme_accent'),
	/** Foyer de démonstration : effacé automatiquement après cette date */
	demoExpiresAt: integer('demo_expires_at', { mode: 'timestamp_ms' }),
	/** Fermeture annoncée par le propriétaire de l'appli : message affiché au foyer et date prévue */
	/** Crédits IA quotidiens de la famille, en neurones (null = réglage général, 0 = IA coupée) */
	aiDailyLimit: integer('ai_daily_limit'),
	/** Famille inscrite en attente de validation par le superutilisateur (null = validée) */
	pendingSince: integer('pending_since', { mode: 'timestamp_ms' }),
	closureMessage: text('closure_message'),
	closureNoticeAt: integer('closure_notice_at', { mode: 'timestamp_ms' }),
	closureAt: integer('closure_at', { mode: 'timestamp_ms' }),
	createdAt: createdAt()
});

export const memberships = sqliteTable(
	'memberships',
	{
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		role: text('role', { enum: ROLES }).notNull().default('member'),
		/** Dernière ouverture de la cloche : les notifications plus récentes sont « non lues » */
		notificationsSeenAt: integer('notifications_seen_at', { mode: 'timestamp_ms' }),
		createdAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.userId, t.householdId] }), index('memberships_household_idx').on(t.householdId)]
);

export const sessions = sqliteTable(
	'sessions',
	{
		/** SHA-256 du jeton envoyé dans le cookie : le jeton en clair n'est jamais stocké */
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		activeHouseholdId: text('active_household_id').references(() => households.id, {
			onDelete: 'set null'
		}),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		createdAt: createdAt()
	},
	(t) => [index('sessions_user_idx').on(t.userId)]
);

export const householdInvitations = sqliteTable(
	'household_invitations',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		token: text('token').notNull().unique(),
		role: text('role', { enum: ROLES }).notNull().default('member'),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
		acceptedAt: integer('accepted_at', { mode: 'timestamp_ms' }),
		acceptedBy: text('accepted_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [index('invitations_household_idx').on(t.householdId)]
);

/* ------------------------------------------------------------------ */
/* Tables métier (toutes cloisonnées par household_id)                 */
/* ------------------------------------------------------------------ */

export const stockItems = sqliteTable(
	'stock_items',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		/** Nom normalisé (minuscules, sans accents ni pluriel) pour les rapprochements */
		nameKey: text('name_key').notNull(),
		quantity: real('quantity').notNull(),
		/** Unité normalisée : g, ml ou piece */
		unit: text('unit').notNull().default('piece'),
		zone: text('zone', { enum: ZONES }).notNull(),
		barcode: text('barcode'),
		/** Inutilisé (stockage de photos désactivé), conservé pour compatibilité */
		photoKey: text('photo_key'),
		/** Référence de l'image Open Food Facts (selected_images) */
		photoUrl: text('photo_url'),
		/** Date limite (AAAA-MM-JJ), facultative */
		expiresOn: text('expires_on'),
		createdAt: createdAt(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(t) => [index('stock_household_idx').on(t.householdId, t.zone), index('stock_name_idx').on(t.householdId, t.nameKey)]
);

/** Cache partagé des réponses Open Food Facts (limite 15 req/min/IP) */
export const productCache = sqliteTable('product_cache', {
	barcode: text('barcode').primaryKey(),
	found: integer('found', { mode: 'boolean' }).notNull(),
	name: text('name'),
	quantityText: text('quantity_text'),
	quantity: real('quantity'),
	unit: text('unit'),
	imageUrl: text('image_url'),
	/** Nutri-Score : a…e, 'unknown' ou 'not-applicable' ; null = fiche mise en cache avant le Nutri-Score */
	nutriscore: text('nutriscore'),
	/** Groupe NOVA (1 = brut … 4 = ultra-transformé) */
	nova: integer('nova'),
	/** Repères nutritionnels en JSON : { fat, 'saturated-fat', sugars, salt } → low | moderate | high */
	nutrientLevels: text('nutrient_levels'),
	fetchedAt: integer('fetched_at', { mode: 'timestamp_ms' }).notNull()
});

/** Réglages généraux de l'appli, modifiables par le superutilisateur */
export const appSettings = sqliteTable('app_settings', {
	key: text('key').primaryKey(),
	value: text('value').notNull(),
	updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
});

/** Notifications de la cloche : un membre a ajouté un article (stock ou courses) */
export const notifications = sqliteTable(
	'notifications',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
		/** Prénom de l'auteur au moment de l'action (gardé si le compte est supprimé) */
		actorName: text('actor_name').notNull(),
		/** stock | courses | compte */
		kind: text('kind').notNull(),
		text: text('text').notNull(),
		createdAt: createdAt()
	},
	(t) => [index('notifications_household_idx').on(t.householdId, t.createdAt)]
);

/**
 * Mot de passe oublié. Deux sortes de lignes :
 * - demande (tokenHash vide) : faite depuis la page de connexion, visible des administrateurs ;
 * - lien (tokenHash rempli) : créé par un administrateur, valable 24 h, utilisable une fois.
 */
export const passwordResets = sqliteTable(
	'password_resets',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		/** SHA-256 du jeton envoyé (le jeton lui-même n'est jamais stocké) */
		tokenHash: text('token_hash').unique(),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }),
		/** Lien utilisé, ou demande traitée */
		usedAt: integer('used_at', { mode: 'timestamp_ms' }),
		createdAt: createdAt()
	},
	(t) => [index('password_resets_user_idx').on(t.userId)]
);

export const FEEDBACK_KINDS = ['probleme', 'idee', 'bravo'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const FEEDBACK_STATUSES = ['nouveau', 'vu', 'prevu', 'traite', 'refuse'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

/** Avis des utilisateurs (« Donner mon avis »), lus par le superutilisateur */
export const feedback = sqliteTable(
	'feedback',
	{
		id: text('id').primaryKey(),
		userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
		householdId: text('household_id').references(() => households.id, { onDelete: 'set null' }),
		/** Prénom au moment de l'avis (gardé si le compte est supprimé) */
		authorName: text('author_name').notNull(),
		/** Note de 1 à 5, facultative */
		rating: integer('rating'),
		kind: text('kind', { enum: FEEDBACK_KINDS }).notNull(),
		message: text('message').notNull().default(''),
		/** Page d'où l'avis a été donné */
		page: text('page'),
		status: text('status', { enum: FEEDBACK_STATUSES }).notNull().default('nouveau'),
		/** Le statut a changé (prévu, réalisé, pas retenu) depuis la dernière visite de l'auteur dans « Boîte à idées » */
		authorUnread: integer('author_unread', { mode: 'boolean' }).notNull().default(false),
		createdAt: createdAt()
	},
	(t) => [index('feedback_created_idx').on(t.createdAt), index('feedback_user_idx').on(t.userId)]
);

/** Annonces (superutilisateur à toutes les familles, ou administrateur à sa famille) : une fenêtre affichée une fois à chaque compte, entre deux dates */
export const announcements = sqliteTable(
	'announcements',
	{
		id: text('id').primaryKey(),
		/** null = annonce de FrigoMalin (superutilisateur) à toutes les familles ; sinon annonce d'un administrateur à sa famille */
		householdId: text('household_id').references(() => households.id, { onDelete: 'cascade' }),
		/** Prénom de l'administrateur qui signe une annonce de famille */
		authorName: text('author_name'),
		title: text('title').notNull(),
		/** Texte simple, retours à la ligne gardés (pas de HTML) */
		body: text('body').notNull().default(''),
		buttonLabel: text('button_label'),
		/** Adresse du bouton : page de l'appli (/…) ou site en https */
		buttonUrl: text('button_url'),
		startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
		/** null = jusqu'à l'arrêt */
		endsAt: integer('ends_at', { mode: 'timestamp_ms' }),
		/** Arrêtée par le superutilisateur */
		stoppedAt: integer('stopped_at', { mode: 'timestamp_ms' }),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [index('announcements_starts_idx').on(t.startsAt), index('announcements_household_idx').on(t.householdId)]
);

/** Qui a déjà vu (et fermé) quelle annonce */
export const announcementViews = sqliteTable(
	'announcement_views',
	{
		announcementId: text('announcement_id')
			.notNull()
			.references(() => announcements.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		seenAt: createdAt()
	},
	(t) => [primaryKey({ columns: [t.announcementId, t.userId] })]
);

/** Journal des appels Workers AI, pour suivre la consommation de neurones */
export const aiUsage = sqliteTable(
	'ai_usage',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id').references(() => households.id, { onDelete: 'set null' }),
		userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
		/** scan | idees | image (voir $lib/ai-usage) */
		feature: text('feature').notNull(),
		model: text('model').notNull(),
		inputTokens: integer('input_tokens').notNull().default(0),
		outputTokens: integer('output_tokens').notNull().default(0),
		/** Neurones estimés d'après la grille tarifaire */
		neurons: real('neurons').notNull(),
		/** 1 si les tokens viennent de la réponse de l'IA, 0 si estimés */
		measured: integer('measured', { mode: 'boolean' }).notNull().default(false),
		createdAt: createdAt()
	},
	(t) => [index('ai_usage_created_idx').on(t.createdAt)]
);

export const recipes = sqliteTable(
	'recipes',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		servings: integer('servings').notNull().default(4),
		/** Étapes de préparation, une par ligne */
		steps: text('steps').notNull().default(''),
		source: text('source', { enum: ['manuel', 'magazine', 'ia', 'web', 'communaute'] }).notNull().default('manuel'),
		/** Page web d'origine d'une recette importée par son adresse */
		sourceUrl: text('source_url'),
		/** Catégories (clés de $lib/recipe-tags), tableau JSON */
		tags: text('tags').notNull().default('[]'),
		/** Photo de la recette dans R2 (`<foyer>/recettes/<uuid>.webp`) */
		photoKey: text('photo_key'),
		/** Photo de la page du magazine, gardée pour pouvoir y revenir */
		magazinePhotoKey: text('magazine_photo_key'),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		/** Partagée avec la communauté (toutes les familles) depuis cette date ; null = famille seule */
		communityAt: integer('community_at', { mode: 'timestamp_ms' }),
		/** Prénom affiché dans la communauté (celui de la personne qui a partagé) */
		communityAuthor: text('community_author'),
		/** Photo montrée dans la communauté : seulement une photo personnelle, libre de droits ou créée par l'IA */
		communityPhotoKey: text('community_photo_key'),
		/** Recette copiée depuis la communauté : id de la recette d'origine */
		copiedFrom: text('copied_from'),
		createdAt: createdAt()
	},
	(t) => [index('recipes_household_idx').on(t.householdId), index('recipes_community_idx').on(t.communityAt)]
);

export const recipeIngredients = sqliteTable(
	'recipe_ingredients',
	{
		id: text('id').primaryKey(),
		recipeId: text('recipe_id')
			.notNull()
			.references(() => recipes.id, { onDelete: 'cascade' }),
		position: integer('position').notNull().default(0),
		name: text('name').notNull(),
		nameKey: text('name_key').notNull(),
		/** Quantité en unité normalisée ; null = « selon le goût » */
		quantity: real('quantity'),
		unit: text('unit').notNull().default('piece')
	},
	(t) => [index('ingredients_recipe_idx').on(t.recipeId)]
);

export const mealPlans = sqliteTable(
	'meal_plans',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		/** AAAA-MM-JJ */
		date: text('date').notNull(),
		slot: text('slot', { enum: SLOTS }).notNull(),
		recipeId: text('recipe_id').references(() => recipes.id, { onDelete: 'set null' }),
		note: text('note'),
		servings: integer('servings'),
		doneAt: integer('done_at', { mode: 'timestamp_ms' }),
		createdBy: text('created_by').references(() => users.id, { onDelete: 'set null' }),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('meal_plans_slot_uq').on(t.householdId, t.date, t.slot)]
);

export const shoppingItems = sqliteTable(
	'shopping_items',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		nameKey: text('name_key').notNull(),
		quantity: real('quantity'),
		unit: text('unit').notNull().default('piece'),
		/** Zone de rangement proposée au retour des courses */
		zone: text('zone', { enum: ZONES }).notNull().default('frigo'),
		checked: integer('checked', { mode: 'boolean' }).notNull().default(false),
		/** Mis de côté : « à acheter prochainement », hors des courses du moment */
		later: integer('later', { mode: 'boolean' }).notNull().default(false),
		source: text('source', { enum: ['auto', 'manuel'] }).notNull().default('manuel'),
		createdAt: createdAt()
	},
	(t) => [index('shopping_household_idx').on(t.householdId)]
);

/**
 * Mes articles : ce que la famille achète. Le compteur monte à chaque « Ranger dans le stock » ;
 * le cœur (favori) permet de les remettre dans la liste de courses d'un geste.
 */
export const frequentItems = sqliteTable(
	'frequent_items',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		nameKey: text('name_key').notNull(),
		/** Dernière quantité achetée (unité de base) ; null = sans quantité */
		quantity: real('quantity'),
		unit: text('unit').notNull().default('piece'),
		zone: text('zone', { enum: ZONES }).notNull().default('frigo'),
		favorite: integer('favorite', { mode: 'boolean' }).notNull().default(false),
		timesBought: integer('times_bought').notNull().default(0),
		lastBoughtAt: integer('last_bought_at', { mode: 'timestamp_ms' }),
		createdAt: createdAt()
	},
	(t) => [uniqueIndex('frequent_items_uq').on(t.householdId, t.nameKey)]
);

/**
 * Prix des articles, saisis par la famille (facultatif) : servent à estimer le coût des recettes.
 * Le prix est ramené à l'unité de base : € par gramme, par millilitre ou par pièce.
 */
export const itemPrices = sqliteTable(
	'item_prices',
	{
		id: text('id').primaryKey(),
		householdId: text('household_id')
			.notNull()
			.references(() => households.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		nameKey: text('name_key').notNull(),
		unit: text('unit').notNull().default('piece'),
		unitPrice: real('unit_price').notNull(),
		updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(now)
	},
	(t) => [uniqueIndex('item_prices_uq').on(t.householdId, t.nameKey, t.unit)]
);

export type User = typeof users.$inferSelect;
export type Household = typeof households.$inferSelect;
export type StockItem = typeof stockItems.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
export type RecipeIngredient = typeof recipeIngredients.$inferSelect;
export type MealPlan = typeof mealPlans.$inferSelect;
export type ShoppingItem = typeof shoppingItems.$inferSelect;
