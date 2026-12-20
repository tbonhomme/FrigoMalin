# FrigoMalin

Application de gestion des repas de la semaine, de suivi des stocks alimentaires et d'aide à la cuisine anti-gaspillage.

## À propos du projet

**FrigoMalin** réunit en un seul outil la capture de recettes, l'inventaire des ingrédients disponibles à la maison, la planification hebdomadaire des repas et la génération automatique des listes de courses.

L'objectif est de fonctionner en boucle fermée : numériser des recettes ou en créer à partir de ce qui est déjà disponible, suivre fidèlement ses réserves et n'acheter que les ingrédients manquants.

## Fonctionnalités principales

- **Numérisation de recettes (magazine)** : prise ou import d'une photo d'une page de magazine pour extraire automatiquement le titre, les ingrédients, les quantités et les étapes de préparation.
- **Carnet de recettes** : enregistrement, consultation et recherche des recettes extraites ou créées.
- **Gestion de stock multi-zones** : suivi des ingrédients classés selon leur lieu de rangement réel : **frigo**, **congélateur** et **stock sec**. Chaque fiche article comprend :
  - Nom de l'article *(obligatoire)*
  - Quantité *(obligatoire)*
  - Zone de stockage *(obligatoire)*
  - Photo *(facultative)*
- **Scan de codes-barres alimentaires** : identification rapide d'un produit au retour des courses via **Open Food Facts (API v3)** pour pré-remplir le nom, la quantité et la photo, avec saisie manuelle possible si le produit est absent.
- **Agenda semaine par semaine** : planification des repas sur deux créneaux quotidiens (**midi** et **soir**) à partir du carnet de recettes ou des suggestions issues du stock.
- **Listes de courses intelligentes** : agrégation des ingrédients nécessaires pour la semaine planifiée et déduction automatique des quantités déjà présentes en stock, avec ajout manuel possible.
- **Création de recettes sur mesure** : suggestion ou génération de recettes en fonction des ingrédients disponibles dans le frigo, le congélateur et le stock sec.

## Flux de synchronisation entre modules

1. **Alimentation du stock** : ajout d'articles par scan de code-barres ou saisie manuelle dans l'une des trois zones.
2. **Enrichissement du carnet** : extraction structurée d'une recette depuis la photo d'un magazine et sauvegarde.
3. **Planification hebdomadaire** : affectation des recettes aux créneaux **midi** et **soir** de l'agenda.
4. **Calcul des courses** : génération différentielle de la liste de courses à partir des besoins de l'agenda et du stock disponible.
5. **Mise à jour continue** : déduction des ingrédients lorsqu'un repas est réalisé et réapprovisionnement lors de la validation des achats.

## Contraintes techniques retenues

### Hébergement Cloudflare

L'ensemble de l'application (interface utilisateur, logique applicative, persistance des données et stockage des photos) doit être hébergé sur **Cloudflare**, à partir du compte Cloudflare existant du porteur de projet.

### Base de données alimentaires : Open Food Facts (API v3)

- **Accès** : aucune clé API requise en lecture, mais envoi obligatoire d'un en-tête `User-Agent` personnalisé identifiant l'application.
- **Limitation de débit** : **15 requêtes / minute / IP** en lecture. Les données récupérées (nom, quantité, photo via `selected_images`) doivent être persistées dans la base propre à FrigoMalin dès l'ajout au stock pour éviter les appels répétés.
- **Repli manuel** : possibilité de créer un article manuellement avec photo facultative si le code-barres n'est pas référencé.

### Identité visuelle

- **Nom officiel** : `FrigoMalin`
- **Thème et logo** : les variables de thème (couleurs principales et secondaires) ainsi que l'emplacement du logo doivent être centralisés afin d'intégrer facilement les couleurs définitives et le logo du projet.

## Feuille de route de développement (Claude Code)

Avant de démarrer l'implémentation, l'architecture détaillée sur **Cloudflare**, le schéma de données unifié ainsi que les choix techniques ouverts (services Cloudflare exacts, méthode OCR/Vision pour les magazines, moteur de création de recettes et lecteur de codes-barres côté client) doivent être proposés et validés.

Le développement suit cinq étapes incrémentales :

1. **Cadrage technique et initialisation** : validation de l'architecture Cloudflare, initialisation du dépôt et modélisation unifiée des données.
2. **Socle Stock & Scan codes-barres** : gestion du stock (**frigo**, **congélateur**, **stock sec**) et intégration d'**Open Food Facts API v3** avec persistance locale.
3. **Numérisation & Carnet de recettes** : capture photo de magazine, extraction structurée et sauvegarde dans le carnet.
4. **Agenda hebdomadaire & Listes de courses** : planning semaine par semaine (**midi** / **soir**) et calcul différentiel des courses.
5. **Création de recettes sur mesure & Finitions** : génération de recettes à partir du stock, intégration du logo et des couleurs finales, et déploiement sur Cloudflare.

## Documentation complémentaire

Se référer au **Cahier des charges technique et fonctionnel : Application FrigoMalin** disponible dans le panneau Studio du projet pour le détail complet des spécifications destinées à Claude Code.
