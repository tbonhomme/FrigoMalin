# FrigoMalin

Application de foyer pour planifier les repas de la semaine, suivre le stock (frigo, congélateur, stock sec) et faire des courses anti-gaspi.

Stack : **SvelteKit 2** (Svelte 5) sur **Cloudflare Workers**, base **D1** avec **Drizzle ORM**, IA via **Workers AI**, scan de codes-barres dans le navigateur avec **zxing-wasm** et données produits **Open Food Facts v3**.

## Fonctionnalités

| Module | Ce qui est en place |
| :--- | :--- |
| Comptes et foyer | Inscription, connexion, sessions sécurisées, création d'un foyer, liens d'invitation (7 jours), plusieurs foyers par compte |
| Administration (`admin`) | Membres (rôle, retrait, au moins un admin garanti), invitations (création, révocation), nom et couleurs du foyer, supervision (compteurs, bindings, modèles IA) |
| Stock multi-zones | Frigo / congélateur / stock sec, quantité + unité, date limite facultative avec pastilles de fraîcheur, image Open Food Facts en lien, fusion automatique des doublons |
| Scan codes-barres | Caméra du mobile (zxing-wasm, servi par l'appli), photo du code ou saisie du numéro, fiche pré-remplie par Open Food Facts (l'image reste hébergée chez Open Food Facts), photo du produit facultative, repli manuel |
| Carnet de recettes | Saisie, modification, recherche par titre ou ingrédient, portions ajustables, disponibilité de chaque ingrédient dans le stock |
| Photos | Compressées sur le téléphone (1200 px, WebP), rangées dans R2 par foyer (`<foyer>/recettes|stock/<uuid>`), servies uniquement aux membres du foyer via `/photos/...`. Photo du magazine gardée comme photo de recette ; génération possible par l'IA (`@cf/black-forest-labs/flux-1-schnell`) |
| Numérisation magazine | Photo d'une page → Workers AI (vision) → titre, ingrédients, quantités et étapes à relire avant enregistrement |
| Idées depuis le stock | Workers AI propose 3 recettes en priorisant les produits à consommer vite ; enregistrement ou planification directe |
| Agenda | Semaine par semaine, créneaux midi et soir, recette ou simple note ; « Cuisiné » déduit les ingrédients du stock |
| Courses | Calcul différentiel agenda − stock, ajout manuel, cases à cocher partagées (rafraîchies toutes les 15 s), « Ranger » remet les achats dans le stock |

## Identité visuelle

La charte graphique est appliquée avec la variante **bleu turquoise** :
`--primary: #0891B2` (survol `#0E7490`, fond `#ECFEFF`, texte `#155E75`, mode sombre `#22D3EE`), accent orange clémentine `#F97316`, polices Plus Jakarta Sans et Inter. Le statut « frais » du stock reste vert (`#10B981`) pour ne pas se confondre avec le bleu du congélateur. Toutes les couleurs sont des variables CSS dans `src/app.css` ; chaque foyer peut les surcharger depuis le menu d'administration. Le logo a été recoloré en turquoise (`static/logo.png`, icônes `static/icon-*.png`).

## Démarrer en local

```bash
npm install
npm run dev        # http://localhost:5173 (D1 simulée localement)
npm test           # tests unitaires (unités, normalisation, calcul des courses)
npm run check      # vérification TypeScript / Svelte
```

Workers AI n'a pas d'émulation locale : la numérisation et les idées de recettes demandent d'être connecté à Cloudflare (`npx wrangler login`).

## Déployer sur Cloudflare

Le dépôt est prêt pour l'intégration Git de Cloudflare Workers :

- **Build command** : `npm run build`
- **Deploy command** : `npx wrangler deploy`

`wrangler.jsonc` déclare trois bindings : `DB` (D1), `AI` (Workers AI) et `BUCKET` (R2, bucket `frigomalin-photos`). **Le bucket R2 doit être créé avant le déploiement** (tableau de bord Cloudflare > R2 > Create bucket), Wrangler ne le crée pas tout seul. L'identifiant D1 est volontairement absent : Wrangler (≥ 4.45) a créé la base `frigomalin` au premier déploiement et la garde associée au Worker. Si besoin, on peut la créer à la main :

```bash
npx wrangler d1 create frigomalin        # puis collez le database_id dans wrangler.jsonc
```

Les prévisualisations de PR (`npx wrangler preview`) utilisent le bloc `previews` de `wrangler.jsonc` : Workers AI et variables, sans base D1 pour ne pas toucher aux données de production (ajouter une base de test avec son `database_id` pour des prévisualisations utilisables).

Le schéma de base est appliqué **automatiquement au démarrage** du Worker (migrations SQL de `migrations/`, suivies dans la table `_app_migrations`) : aucune commande de migration à lancer pendant le déploiement.

### Inscription sur demande

L'inscription libre est fermée : les nouveaux venus écrivent à contact@thomasbonhomme.tech et reçoivent un **code d'accès**. Ce code est le secret `SIGNUP_CODE` du Worker (tableau de bord Cloudflare > Workers & Pages > frigomalin > Settings > Variables and Secrets > Add, type **Secret**). Sans ce secret, personne ne peut s'inscrire. Les personnes invitées dans un foyer par lien d'invitation n'ont pas besoin de code. La démo (`/demo`) reste ouverte à tous.

Après modification de `src/lib/server/db/schema.ts`, générez la migration avec `npm run db:generate` et committez le fichier SQL produit.

## Choix techniques

- **Authentification** : mots de passe hachés en PBKDF2-SHA256 (100 000 itérations, Web Crypto natif des Workers) ; cookie `HttpOnly`, `Secure`, `SameSite=Lax` contenant un jeton aléatoire de 256 bits, dont seule l'empreinte SHA-256 est stockée dans `sessions` (un vol de la base ne permet pas de rejouer une session). Le foyer actif est porté par `sessions.active_household_id`. Les gardes `requireUser`, `requireHousehold` et `requireAdmin` (`src/lib/server/guards.ts`) protègent chaque page et action ; toutes les requêtes métier filtrent sur `household_id`.
- **Modèles Workers AI** : `@cf/google/gemma-4-26b-a4b-it` (vision + texte, inclus dans l’offre Workers Free) par défaut, avec repli automatique sur `@cf/meta/llama-4-scout-17b-16e-instruct` (vision) et `@cf/zai-org/glm-4.7-flash` (texte). Plusieurs modèles peuvent être donnés, séparés par des virgules. Le catalogue change souvent : les modèles se règlent sans toucher au code via `AI_MODEL_VISION` et `AI_MODEL_TEXT` dans `wrangler.jsonc`.
- **Open Food Facts** : en-tête `User-Agent` dédié (`OFF_USER_AGENT`), cache D1 partagé (`product_cache`, 30 jours, 1 jour pour les produits inconnus) pour respecter la limite de 15 requêtes/minute ; nom, quantité et image (`selected_images`) sont copiés dans le stock à l'ajout.
- **Quantités** : stockées en unités de base (g, ml, pièce) et noms normalisés (`name_key`) pour rapprocher recettes, stock et courses (`src/lib/units.ts`).

## Arborescence

```
src/
  hooks.server.ts            session, foyer actif, migrations
  lib/
    units.ts, dates.ts       logique pure (testée)
    scanner.ts               lecture zxing-wasm
    components/              Wordmark, StockForm, RecipeEditor, AuthCard
    server/
      db/schema.ts           schéma Drizzle complet (auth/foyers + métier)
      db/migrate.ts          migrations au démarrage
      auth.ts, guards.ts     sessions et contrôle d'accès
      off.ts, ai.ts          Open Food Facts, Workers AI (texte, vision, image)
      photos.ts              Photos R2 (dépôt, contrôle d'accès par foyer, suppression)
      stock.ts, shopping.ts, recipes.ts, meals.ts, week.ts
  routes/
    connexion, inscription, foyer, invitation/[token]
    stock, stock/scanner, recettes (+ nouvelle, idees, [id], [id]/modifier)
    agenda, courses, admin
    api/produit/[code], api/recettes/extraire
migrations/                  SQL générés par drizzle-kit
```
