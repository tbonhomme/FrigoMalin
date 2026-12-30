/**
 * Journal des mises à jour de FrigoMalin, affiché sur la page /nouveautes.
 *
 * Pour annoncer une nouveauté : ajouter une entrée EN TÊTE de liste avec un
 * `id` jamais utilisé. Les utilisateurs qui ne l'ont pas encore vue voient
 * une pastille sur l'icône Nouveautés et un bandeau sur l'accueil.
 */

export type ChangeKind = 'nouveau' | 'amelioration' | 'correction';

export interface ChangelogEntry {
	id: string;
	version: string;
	date: string; // AAAA-MM-JJ
	title: string;
	summary: string;
	changes: { kind: ChangeKind; text: string; href?: string }[];
}

export const CHANGE_KIND_LABELS: Record<ChangeKind, string> = {
	nouveau: 'Nouveau',
	amelioration: 'Amélioration',
	correction: 'Correction'
};

export const CHANGELOG: ChangelogEntry[] = [
	{
		id: '2026-12-28-google-agenda',
		version: '1.36',
		date: '2026-12-28',
		title: 'Vos repas dans Google Agenda',
		summary: 'Ajoutez un repas planifié à Google Agenda, ou abonnez tout l’agenda des repas (Agenda › « Dans Google Agenda »). Et des boutons + et − pour le nombre de personnes.',
		changes: [
			{ kind: 'nouveau', text: 'Agenda : un bouton sur chaque repas pour l’ajouter à Google Agenda.', href: '/agenda' },
			{ kind: 'nouveau', text: 'Agenda : « S’abonner dans Google Agenda » pour y retrouver tous les repas planifiés, mis à jour seuls.' },
			{ kind: 'amelioration', text: 'Recette : boutons + et − pour le nombre de personnes ; les quantités se recalculent.' }
		]
	},
	{
		id: '2026-12-24-cout-recettes',
		version: '1.35',
		date: '2026-12-24',
		title: 'Coût des recettes',
		summary: 'Indiquez le prix de vos articles si vous le souhaitez : FrigoMalin estime le coût de chaque recette.',
		changes: [
			{ kind: 'nouveau', text: 'Ajout au stock : un champ « Prix payé » facultatif. Au scan, le prix relevé en magasin peut être repris d’un appui.' },
			{
				kind: 'nouveau',
				text: 'Recette : coût estimé, total et par personne, recalculé selon le nombre de personnes. « Indiquer les prix » pour compléter ceux qui manquent.'
			}
		]
	},
	{
		id: '2026-12-24-nutriscore',
		version: '1.34',
		date: '2026-12-24',
		title: 'Nutri-Score en magasin',
		summary: 'Scannez un produit en rayon pour voir s’il est bon pour la santé : Nutri-Score de A à E, transformation et repères.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Après le scan d’un code-barres : Nutri-Score (A à E), groupe NOVA (aliment ultra-transformé ou non), et taux de gras, sucres et sel.',
				href: '/stock/scanner?mode=prix'
			},
			{ kind: 'amelioration', text: 'La tuile « Comparer les prix » devient « En magasin » : Nutri-Score et prix d’un seul scan.' }
		]
	},
	{
		id: '2026-12-24-articles-favoris',
		version: '1.33',
		date: '2026-12-24',
		title: 'Articles favoris',
		summary: "Mettez un cœur sur vos articles habituels et remettez-les dans la liste de courses d'un seul geste.",
		changes: [
			{ kind: 'nouveau', text: 'Courses : un cœur sur chaque article pour le garder en favori.', href: '/courses' },
			{
				kind: 'nouveau',
				text: "« Mes articles » : vos favoris et les articles que vous rangez souvent. Un appui les ajoute à la liste, ou « Ajouter mes favoris » d'un coup."
			}
		]
	},
	{
		id: '2026-12-23-annonce-auteur',
		version: '1.32.1',
		date: '2026-12-23',
		title: 'Annonces : vous voyez aussi la vôtre',
		summary: "L'auteur d'une annonce la voit s'ouvrir une fois, comme tout le monde.",
		changes: [
			{ kind: 'amelioration', text: "Après avoir diffusé une annonce, elle s'ouvre aussi chez vous : vous vérifiez qu'elle est bien partie." },
			{ kind: 'amelioration', text: '« Revoir la fenêtre » dans Admin › Annonces, pour la remontrer à tout moment.' }
		]
	},
	{
		id: '2026-12-23-annonces',
		version: '1.32',
		date: '2026-12-23',
		title: 'Annonces',
		summary: "Les messages importants de l'équipe FrigoMalin ou de votre famille s'affichent dans une petite fenêtre, une seule fois.",
		changes: [
			{ kind: 'nouveau', text: "Une annonce de l'équipe s'ouvre à votre visite ; fermez-la et elle ne revient plus." },
			{
				kind: 'nouveau',
				text: "Administrateurs de famille : Admin › Annonces pour afficher un message à toute votre famille (avec aperçu, dates de début et de fin).",
				href: '/admin/annonces'
			}
		]
	},
	{
		id: '2026-12-23-boite-a-idees',
		version: '1.31',
		date: '2026-12-23',
		title: 'Boîte à idées',
		summary: "Proposez les évolutions de FrigoMalin et suivez ce qu'elles deviennent.",
		changes: [
			{
				kind: 'nouveau',
				text: "L'ampoule en haut de l'écran ouvre la boîte à idées : proposez une fonctionnalité en quelques mots.",
				href: '/idees'
			},
			{ kind: 'nouveau', text: "Suivez le statut de vos idées et avis (lu, prévu, réalisé). Un point sur l'ampoule vous prévient quand l'un d'eux avance." }
		]
	},
	{
		id: '2026-12-23-recettes-communaute',
		version: '1.30',
		date: '2026-12-23',
		title: 'Recettes de la communauté',
		summary: 'Partagez vos meilleures recettes avec toutes les familles FrigoMalin, et piochez dans les leurs.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Recettes › « Recettes de la communauté » : les recettes partagées par les familles, avec recherche et catégories.',
				href: '/recettes/communaute'
			},
			{ kind: 'nouveau', text: '« Copier dans mon carnet » : la recette et sa photo arrivent dans votre famille, prêtes à planifier.' },
			{
				kind: 'nouveau',
				text: "Sur une de vos recettes : « Partager avec la communauté », avec votre prénom seulement. Vous pouvez la retirer à tout moment."
			}
		]
	},
	{
		id: '2026-12-23-donner-mon-avis',
		version: '1.29',
		date: '2026-12-23',
		title: 'Donner mon avis',
		summary: 'Une note, une idée, un problème : dites-nous ce que vous pensez de FrigoMalin.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Lien « Donner mon avis » en bas de chaque page : une note de 1 à 5, le type (problème, idée, compliment) et un message.',
				href: '/avis'
			},
			{ kind: 'nouveau', text: "Après quelques jours d'utilisation, l'accueil vous propose de donner votre avis (vous pouvez répondre plus tard)." }
		]
	},
	{
		id: '2026-12-23-envoyer-invitation',
		version: '1.28',
		date: '2026-12-23',
		title: 'Inviter par WhatsApp, SMS ou e-mail',
		summary: "L'invitation est plus claire : FrigoMalin crée le lien, vous l'envoyez par le moyen de votre choix.",
		changes: [
			{
				kind: 'amelioration',
				text: 'Admin › Inviter un membre : boutons « Copier le message », « Copier le lien », WhatsApp, SMS et « Ma messagerie ».',
				href: '/admin'
			},
			{ kind: 'amelioration', text: 'Même chose pour les liens « nouveau mot de passe ».' },
			{ kind: 'correction', text: "« Inscription refusée » quand le navigateur remplissait le formulaire tout seul : c'est corrigé." }
		]
	},
	{
		id: '2026-12-22-ia-de-secours',
		version: '1.27',
		date: '2026-12-22',
		title: 'Une IA de secours',
		summary: "Quand l'IA gratuite de Cloudflare a tout utilisé pour la journée, une seconde IA gratuite prend le relais.",
		changes: [
			{
				kind: 'nouveau',
				text: "Numérisation, idées de recettes et import par adresse : si l'IA principale n'a plus de crédits, est saturée ou ne répond pas, l'IA de secours (Groq, offre gratuite) prend le relais. Les crédits de chaque famille restent les mêmes."
			},
			{
				kind: 'amelioration',
				text: "Import par adresse : plus de sites lus sans IA (recettes décrites dans la page elle-même, blogs WordPress), et un message clair quand un site bloque la lecture automatique."
			}
		]
	},
	{
		id: '2026-12-22-mot-de-passe-oublie',
		version: '1.26',
		date: '2026-12-22',
		title: 'Mot de passe oublié',
		summary: 'Un membre qui a oublié son mot de passe reçoit un lien pour en choisir un nouveau.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Connexion › « Mot de passe oublié ? » : la demande arrive dans la cloche de la famille et dans l’Admin.',
				href: '/mot-de-passe-oublie'
			},
			{
				kind: 'nouveau',
				text: 'Admin › Membres : la clé envoie à un membre un lien pour choisir un nouveau mot de passe (valable 24 h, une seule fois), par e-mail depuis votre messagerie ou en copiant le lien.',
				href: '/admin'
			},
			{ kind: 'nouveau', text: 'Le superutilisateur, qui n’a personne au-dessus de lui, utilise un code de secours gardé en lieu sûr.' }
		]
	},
	{
		id: '2026-12-22-numerisation-vide',
		version: '1.25.1',
		date: '2026-12-22',
		title: 'Numérisation plus fiable',
		summary: "Correction du message « L'IA a renvoyé une réponse vide » lors de la numérisation d'une page.",
		changes: [
			{
				kind: 'correction',
				text: "Numériser une page de magazine échouait souvent avec « réponse vide » : l'IA passait tout son temps à réfléchir sans écrire la recette. C'est corrigé, et un second modèle prend le relais si le premier ne répond pas."
			}
		]
	},
	{
		id: '2026-12-22-recette-par-adresse',
		version: '1.25',
		date: '2026-12-22',
		title: 'Importer une recette depuis un site web',
		summary: "Collez l'adresse d'une recette trouvée sur internet : la fiche se remplit toute seule.",
		changes: [
			{
				kind: 'nouveau',
				text: "Nouvelle recette › Importer depuis un site web : titre, ingrédients, étapes et nombre de personnes sont repris de la page. Il ne reste qu'à relire et enregistrer.",
				href: '/recettes/nouvelle'
			},
			{
				kind: 'nouveau',
				text: "Sur le téléphone, avec l'appli installée : partagez une page de recette vers FrigoMalin depuis le navigateur pour l'importer directement."
			},
			{ kind: 'amelioration', text: "La recette importée garde un lien vers la page d'origine." }
		]
	},
	{
		id: '2026-12-22-credits-ia',
		version: '1.24',
		date: '2026-12-22',
		title: 'Crédits IA par famille',
		summary: 'Chaque famille dispose de crédits IA quotidiens. Une fois utilisés, l’IA se met en pause jusqu’à la nuit et le reste de l’appli fonctionne normalement.',
		changes: [
			{ kind: 'nouveau', text: 'Bandeau « Forfait IA désactivé » quand les crédits du jour sont utilisés.' },
			{ kind: 'nouveau', text: 'Admin : jauge des crédits IA de la famille pour aujourd’hui.' },
			{ kind: 'nouveau', text: 'Toutes les familles : le superutilisateur règle les crédits par défaut et ceux de chaque famille.' }
		]
	},
	{
		id: '2026-12-22-cloche',
		version: '1.23',
		date: '2026-12-22',
		title: 'Une cloche pour suivre la famille',
		summary: 'Quand un membre ajoute un article au stock ou à la liste de courses, les autres le voient dans la cloche.',
		changes: [
			{ kind: 'nouveau', text: 'Cloche en haut de l’écran, avec le nombre de notifications non lues.' },
			{ kind: 'nouveau', text: 'Page Notifications : qui a ajouté quoi, et quand, sur les 30 derniers jours.' }
		]
	},
	{
		id: '2026-12-22-creer-sa-famille',
		version: '1.22',
		date: '2026-12-22',
		title: 'Créez votre famille gratuitement',
		summary: 'Chacun peut créer sa famille, validée ensuite par le superutilisateur, et l’accueil adopte de nouvelles tuiles plus lisibles.',
		changes: [
			{ kind: 'nouveau', text: 'Bouton « Créer sa famille gratuitement » : nom de la famille, prénom, e-mail et mot de passe, sans code d’accès. Chaque nouvelle famille est validée par le superutilisateur.' },
			{ kind: 'amelioration', text: 'Admin : « Inviter un membre de la famille par e-mail » envoie un lien qui fait rejoindre directement votre famille.' },
			{ kind: 'amelioration', text: 'Nouvelles tuiles d’accueil : un rond de couleur par fonction, un titre et une ligne d’info.' }
		]
	},
	{
		id: '2026-12-22-familles',
		version: '1.21',
		date: '2026-12-22',
		title: 'Fermeture d’un foyer annoncée à l’avance',
		summary: 'Si un foyer doit être fermé, ses membres sont prévenus dans l’appli et par e-mail, avec la date prévue.',
		changes: [
			{ kind: 'nouveau', text: 'Bandeau « Fermeture prévue » dans l’appli d’un foyer prévenu, avec un bouton pour répondre.' },
			{ kind: 'nouveau', text: 'Admin : liste de toutes les familles pour le superutilisateur, préavis puis suppression.' },
			{ kind: 'amelioration', text: 'La page Confidentialité explique la fermeture d’un foyer et ce que l’éditeur en voit.' }
		]
	},
	{
		id: '2026-12-22-partage-etapes',
		version: '1.20',
		date: '2026-12-22',
		title: 'Le partage montre la préparation',
		summary: 'Le visuel de partage est suivi d’images avec toutes les étapes de la préparation, et rappelle l’adresse de l’appli.',
		changes: [
			{ kind: 'nouveau', text: 'Partage : une ou plusieurs images « Préparation » avec les étapes en entier, partagées avec le visuel.' },
			{ kind: 'amelioration', text: 'Chaque image rappelle l’adresse frigomalin.thomasbonhomme.tech, reprise aussi dans le texte à copier.' },
			{ kind: 'amelioration', text: 'Le texte à copier contient aussi les étapes.' }
		]
	},
	{
		id: '2026-12-22-nouvelle-recette',
		version: '1.19.1',
		date: '2026-12-22',
		title: 'Nouvelle recette s’ouvre de nouveau',
		summary: 'La page Nouvelle recette restait blanche depuis la 1.19. Elle s’ouvre de nouveau, et l’appli se recharge seule après une mise à jour.',
		changes: [
			{ kind: 'correction', text: 'Page « Nouvelle recette » blanche depuis l’arrivée de la photo du magazine.' },
			{ kind: 'amelioration', text: 'Après une mise à jour, l’appli charge la nouvelle version au changement de page, sans rechargement forcé.' }
		]
	},
	{
		id: '2026-12-22-photo-magazine',
		version: '1.19',
		date: '2026-12-22',
		title: 'La photo du magazine reste au choix',
		summary: 'La photo du magazine est gardée : vous pouvez en choisir une autre puis y revenir, ou l’ajouter après coup.',
		changes: [
			{ kind: 'amelioration', text: 'Bloc Photo : « Reprendre la photo du magazine » après avoir choisi une autre photo.' },
			{ kind: 'nouveau', text: '« Photo du magazine » pour l’ajouter à une recette déjà enregistrée.' },
			{ kind: 'amelioration', text: 'Le visuel de partage reprend la photo choisie sur la recette, y compris celle du magazine.' }
		]
	},
	{
		id: '2026-12-22-photos-libres',
		version: '1.18',
		date: '2026-12-22',
		title: 'Votre photo ou une photo libre de droits',
		summary: "Pour illustrer une recette, ajoutez votre propre photo ou choisissez une photo libre de droits. L'image IA devient un dernier recours.",
		changes: [
			{ kind: 'nouveau', text: 'Recherche de photos libres de droits (Wikimedia Commons), avec l’auteur et la licence affichés sous la photo.' },
			{ kind: 'amelioration', text: 'Le visuel de partage reprend votre photo ou la photo libre choisie, avec son crédit.' },
			{ kind: 'amelioration', text: '« Ajouter ma photo » passe en premier, l’image créée par l’IA en dernier.' }
		]
	},
	{
		id: '2026-12-22-image-plat-fini',
		version: '1.17',
		date: '2026-12-22',
		title: 'Des images IA qui ressemblent au plat',
		summary: "L'image créée par l'IA montre le plat fini, comme un parmentier gratiné, et non ses ingrédients en vrac.",
		changes: [
			{
				kind: 'amelioration',
				text: "Avant de dessiner, l'IA imagine l'aspect du plat fini à partir du titre, des ingrédients et des étapes."
			}
		]
	},
	{
		id: '2026-12-22-nouveautes-reparee',
		version: '1.16.1',
		date: '2026-12-22',
		title: 'La page Nouveautés s’ouvre à nouveau',
		summary: 'Le mégaphone ouvre de nouveau la page.',
		changes: [{ kind: 'correction', text: 'La page Nouveautés ne s’affichait plus depuis le 21 décembre.', href: '/nouveautes' }]
	},
	{
		id: '2026-12-22-modifier-quantite',
		version: '1.16',
		date: '2026-12-22',
		title: 'Quantité modifiable dans « Modifier »',
		summary: "Le panneau Modifier d'un article du stock permet aussi de changer sa quantité, son unité et le nombre de paquets.",
		changes: [
			{
				kind: 'amelioration',
				text: "Stock : « Modifier » propose la quantité, l'unité et le nombre de paquets, en plus de la zone et de la date.",
				href: '/stock'
			}
		]
	},
	{
		id: '2026-12-22-accueil-tuiles',
		version: '1.15',
		date: '2026-12-22',
		title: 'Un accueil en tuiles',
		summary: "Toutes les fonctionnalités de l'appli sont réunies en grandes tuiles colorées sur l'accueil.",
		changes: [
			{
				kind: 'amelioration',
				text: "L'accueil présente chaque fonctionnalité dans une tuile : stock, scan, courses, menu du jour, idées de recettes, prix…",
				href: '/'
			},
			{ kind: 'amelioration', text: 'Les tuiles affichent les chiffres utiles : produits en stock, articles à acheter, recettes.' }
		]
	},
	{
		id: '2026-12-22-paquets',
		version: '1.14',
		date: '2026-12-22',
		title: 'Plusieurs paquets d’un coup',
		summary: 'À la saisie ou au scan, indiquez combien de paquets vous rangez.',
		changes: [{ kind: 'nouveau', text: 'Champ « Nombre de paquets » : 3 paquets de 500 g ajoutent 1,5 kg au stock.', href: '/stock' }]
	},
	{
		id: '2026-12-22-invitation-email',
		version: '1.13',
		date: '2026-12-22',
		title: 'Invitez vos proches par e-mail',
		summary: 'Depuis l’Admin, préparez un e-mail d’invitation avec le code offre de bienvenue.',
		changes: [
			{ kind: 'nouveau', text: 'Admin : « Inviter quelqu’un par e-mail », avec lien d’inscription et code OFFRE_DE_BIENVENUE.', href: '/admin' },
			{ kind: 'amelioration', text: 'Le lien reçu préremplit le code et l’adresse sur la page d’inscription.' }
		]
	},
	{
		id: '2026-12-22-stock-quantites',
		version: '1.12',
		date: '2026-12-22',
		title: 'Stock en un geste, courses plus souples',
		summary: 'Poubelle et quantité au clavier dans le stock, lieu de rangement proposé, articles « à acheter prochainement » et partage illustré par l’IA.',
		changes: [
			{ kind: 'nouveau', text: 'Poubelle sur chaque article du stock : deux appuis pour le retirer.', href: '/stock' },
			{ kind: 'nouveau', text: 'Touchez la quantité pour la saisir directement (ex. 350 g restants).', href: '/stock' },
			{ kind: 'amelioration', text: 'Une quantité saisie à 0 retire l’article du stock.' },
			{ kind: 'nouveau', text: 'Le lieu de rangement (frigo, congélateur, stock sec) est proposé d’après le nom du produit.' },
			{ kind: 'nouveau', text: 'Partage : le visuel montre une image du plat créée par l’IA, jamais la photo du magazine.' },
			{ kind: 'amelioration', text: 'Les photos créées par l’IA montrent mieux les ingrédients de la recette.' },
			{ kind: 'nouveau', text: 'Courses : bouton « À acheter prochainement » pour mettre un article de côté.', href: '/courses' }
		]
	},
	{
		id: '2026-12-21-ingredients-stock',
		version: '1.11',
		date: '2026-12-21',
		title: 'Vos recettes puisent dans votre stock',
		summary: 'En écrivant une recette, choisissez les ingrédients parmi les produits de votre stock.',
		changes: [
			{ kind: 'nouveau', text: 'Bouton « Piocher dans mon stock » dans l’éditeur de recette.', href: '/recettes/nouvelle' },
			{ kind: 'nouveau', text: 'Suggestions du stock pendant la saisie d’un ingrédient.' },
			{ kind: 'amelioration', text: 'Chaque ingrédient indique s’il est en stock, et en quelle quantité.' }
		]
	},
	{
		id: '2026-12-21-recette-agenda',
		version: '1.10',
		date: '2026-12-21',
		title: 'Une recette qui manque ? Créez-la depuis l’agenda',
		summary: 'Dans l’agenda, « + Nouvelle recette… » ajoute directement un plat au carnet et au menu.',
		changes: [
			{ kind: 'nouveau', text: 'Option « + Nouvelle recette… » dans la liste des recettes de l’agenda.', href: '/agenda' }
		]
	},
	{
		id: '2026-12-21-rgpd',
		version: '1.9',
		date: '2026-12-21',
		title: 'Vos données, en toute transparence',
		summary: 'Nouvelle page Confidentialité (RGPD et mentions légales), page Crédits et suppression du compte en un clic.',
		changes: [
			{ kind: 'nouveau', text: 'Page Confidentialité et mentions légales : données utilisées, durées, droits.', href: '/confidentialite' },
			{ kind: 'nouveau', text: 'Page Crédits : données, modèles d’IA, polices et logiciels utilisés.', href: '/credits' },
			{ kind: 'nouveau', text: 'Bouton « Supprimer mon compte » dans Mon foyer.', href: '/foyer' },
			{ kind: 'amelioration', text: 'Polices servies par l’appli : plus aucune connexion à Google Fonts.' }
		]
	},
	{
		id: '2026-12-21-prix',
		version: '1.8',
		date: '2026-12-21',
		title: 'Comparez les prix en magasin',
		summary:
			'Scannez un produit en rayon et voyez son prix chez E.Leclerc, Carrefour, Intermarché, Hyper U, Lidl et Aldi.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Mode « Comparer les prix » du scanner : dernier prix relevé dans chaque enseigne, le moins cher en premier.',
				href: '/stock/scanner?mode=prix'
			},
			{ kind: 'nouveau', text: 'Les prix aussi affichés quand vous scannez un produit pour le ranger dans le stock.' },
			{
				kind: 'nouveau',
				text: '« Pas de prix disponible » quand aucune enseigne n\'a de relevé, et « prix ancien » au-delà de 6 mois.'
			}
		]
	},
	{
		id: '2026-12-21-demo',
		version: '1.7',
		date: '2026-12-21',
		title: 'Essayez la démo sans inscription',
		summary: "Un bouton « Essayer la démo » ouvre une famille fictive déjà remplie, pour découvrir l'appli en un clic.",
		changes: [
			{
				kind: 'nouveau',
				text: 'Démo pré-remplie : stock, recettes classées, repas de la semaine et liste de courses.',
				href: '/demo'
			},
			{ kind: 'nouveau', text: 'Chaque visiteur a sa propre démo, effacée automatiquement au bout de 24 heures.' },
			{
				kind: 'nouveau',
				text: 'Connexion à la démo avec l’identifiant « demo » et le mot de passe « frigomalin ».',
				href: '/connexion'
			},
			{
				kind: 'amelioration',
				text: "Inscription sur demande : écrivez à contact@thomasbonhomme.tech pour recevoir votre code d'accès. Les invitations familiales restent libres.",
				href: '/inscription'
			}
		]
	},
	{
		id: '2026-12-21-conso-ia',
		version: '1.6',
		date: '2026-12-21',
		title: "Suivez la consommation de l'IA",
		summary:
			"Les administrateurs voient combien d'IA est utilisée, par jour, semaine ou mois, face à la limite de l'offre gratuite.",
		changes: [
			{
				kind: 'nouveau',
				text: "Jauge du jour, de la semaine et du mois dans l'administration, avec ce qu'il reste avant la limite gratuite.",
				href: '/admin'
			},
			{ kind: 'nouveau', text: 'Graphique des 30 derniers jours et détail par fonction (numérisation, idées, photos).' },
			{ kind: 'nouveau', text: "Estimation du coût sur l'offre payante, pour savoir quand passer à la version pro." }
		]
	},
	{
		id: '2026-12-21-photos',
		version: '1.5',
		date: '2026-12-21',
		title: 'Des photos partout',
		summary: 'Vos recettes et vos produits ont maintenant leur photo.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Photo de recette : la photo du magazine est gardée automatiquement, et vous pouvez en ajouter une ou la remplacer.',
				href: '/recettes'
			},
			{ kind: 'nouveau', text: '« Générer avec l’IA » crée une photo appétissante à partir du titre et des ingrédients.' },
			{ kind: 'nouveau', text: 'Photo des produits du stock, en plus de l’image Open Food Facts.', href: '/stock' },
			{ kind: 'amelioration', text: 'Les photos sont compressées sur le téléphone avant l’envoi : rapide et économe.' }
		]
	},
	{
		id: '2026-12-21-categories',
		version: '1.4',
		date: '2026-12-21',
		title: 'Classez vos recettes',
		summary: 'Ajoutez des catégories à vos recettes et retrouvez-les en un clic.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Catégories sur chaque recette : salé ou sucré, apéro, entrée, plat, dessert, goûter… et aussi végétarien, rapide, petit budget, fêtes, saisons.',
				href: '/recettes'
			},
			{ kind: 'nouveau', text: 'Filtres par catégorie dans le carnet de recettes, combinables (par exemple « Salé » + « Apéro »).' },
			{ kind: 'amelioration', text: 'L’IA propose déjà les catégories quand elle lit une recette ou invente une idée : il suffit de vérifier.' }
		]
	},
	{
		id: '2026-12-21-partage',
		version: '1.3',
		date: '2026-12-21',
		title: 'Partagez vos recettes',
		summary: 'Publiez vos recettes sur les réseaux sociaux avec un visuel aux couleurs de FrigoMalin.',
		changes: [
			{
				kind: 'nouveau',
				text: 'Bouton « Partager » sur chaque recette : visuel carré (publication) ou story, partage direct vers Instagram, WhatsApp ou Facebook depuis le téléphone.',
				href: '/recettes'
			},
			{ kind: 'nouveau', text: 'Légende prête à copier avec les ingrédients et les hashtags #FrigoMalin #antigaspi.' },
			{ kind: 'nouveau', text: 'Cette page Nouveautés, pour suivre les évolutions de l’appli.' },
			{ kind: 'amelioration', text: 'La page d’accueil présente mieux FrigoMalin : l’appli anti-gaspi qui évite d’acheter en double.' },
			{
				kind: 'amelioration',
				text: 'Numérisation d’une recette : une barre animée avec pourcentage montre où en est la lecture de la photo.',
				href: '/recettes/nouvelle'
			},
			{
				kind: 'correction',
				text: 'La numérisation des recettes de magazines fonctionne à nouveau, et les erreurs s’affichent en français clair.'
			}
		]
	},
	{
		id: '2026-12-21-turquoise',
		version: '1.2',
		date: '2026-12-21',
		title: 'Nouvelles couleurs',
		summary: 'FrigoMalin passe au bleu turquoise et l’import de photos ouvre la galerie.',
		changes: [
			{ kind: 'amelioration', text: 'Nouvelle couleur principale bleu turquoise, logo et icônes compris.' },
			{
				kind: 'amelioration',
				text: 'Numériser une recette ou lire un code-barres : vous pouvez maintenant choisir une photo dans votre galerie, et plus seulement prendre une photo.'
			}
		]
	},
	{
		id: '2026-12-21-photos-privees',
		version: '1.1',
		date: '2026-12-21',
		title: 'Vos photos restent chez vous',
		summary: 'Aucune photo n’est plus conservée sur nos serveurs.',
		changes: [
			{
				kind: 'amelioration',
				text: 'Les photos de magazines servent uniquement à lire la recette, puis sont oubliées : rien n’est enregistré.'
			},
			{ kind: 'amelioration', text: 'Les produits scannés affichent l’image d’Open Food Facts quand elle existe.' }
		]
	},
	{
		id: '2026-12-20-lancement',
		version: '1.0',
		date: '2026-12-20',
		title: 'Lancement de FrigoMalin',
		summary: 'La première version de l’appli anti-gaspi du foyer.',
		changes: [
			{ kind: 'nouveau', text: 'Stock du frigo, du congélateur et des placards, avec les dates de péremption.', href: '/stock' },
			{ kind: 'nouveau', text: 'Scan des codes-barres pour remplir le stock en un geste.', href: '/stock/scanner' },
			{ kind: 'nouveau', text: 'Carnet de recettes, numérisation des recettes de magazines par l’IA.', href: '/recettes' },
			{ kind: 'nouveau', text: '« Que cuisiner ? » : des idées de recettes avec ce qu’il reste.', href: '/recettes/idees' },
			{ kind: 'nouveau', text: 'Agenda des repas midi et soir, partagé par tout le foyer.', href: '/agenda' },
			{ kind: 'nouveau', text: 'Liste de courses calculée automatiquement : seulement ce qui manque.', href: '/courses' },
			{ kind: 'nouveau', text: 'Foyers partagés avec invitations, et couleurs personnalisables par l’administrateur.' }
		]
	}
];

export const LATEST_CHANGE_ID = CHANGELOG[0].id;

/** Clé localStorage de la dernière nouveauté vue sur cet appareil. */
export const SEEN_KEY = 'fm_changelog_seen';
