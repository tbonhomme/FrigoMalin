<script lang="ts">
	import { CLOSURE_DAYS } from '$lib/closure';
	import { EDITOR, HOST, LEGAL_UPDATED } from '$lib/legal';

	const mail = `mailto:${EDITOR.email}?subject=${encodeURIComponent('Données personnelles FrigoMalin')}`;

	const DATA = [
		{
			what: 'Compte',
			detail: 'Prénom, adresse e-mail, mot de passe (enregistré uniquement sous forme chiffrée irréversible)',
			why: 'Créer votre compte et vous connecter',
			basis: 'Exécution du service',
			keep: 'Jusqu’à la suppression du compte'
		},
		{
			what: 'Foyer et contenu',
			detail: 'Nom du foyer, membres et rôles, stock, recettes et catégories, repas prévus, liste de courses, couleurs choisies',
			why: 'Faire fonctionner l’appli et la partager avec votre famille',
			basis: 'Exécution du service',
			keep: 'Jusqu’à leur suppression, ou celle du foyer'
		},
		{
			what: 'Photos',
			detail: 'Photos de recettes et de produits, compressées sur votre téléphone avant l’envoi',
			why: 'Illustrer vos recettes et votre stock',
			basis: 'Exécution du service',
			keep: 'Jusqu’à la suppression de la photo, de la recette, du produit ou du foyer'
		},
		{
			what: 'Session',
			detail: 'Cookie de connexion « fm_session »',
			why: 'Rester connecté',
			basis: 'Strictement nécessaire',
			keep: '30 jours, ou jusqu’à la déconnexion'
		},
		{
			what: 'Journal de l’IA',
			detail: 'Date, fonction utilisée (numérisation, idées, photo), modèle, volume traité, foyer et compte concernés',
			why: 'Suivre la consommation de l’IA et ses limites',
			basis: 'Intérêt légitime',
			keep: '13 mois'
		},
		{
			what: 'Journaux techniques',
			detail: 'Adresse IP, page demandée, navigateur, erreurs (tenus par Cloudflare)',
			why: 'Sécurité et diagnostic des pannes',
			basis: 'Intérêt légitime',
			keep: 'Quelques jours'
		},
		{
			what: 'Demande d’accès',
			detail: 'Votre e-mail et votre message, si vous écrivez pour obtenir un accès',
			why: 'Répondre à votre demande',
			basis: 'Mesures précontractuelles',
			keep: 'Le temps de traiter la demande, puis 1 an'
		},
		{
			what: 'Démo',
			detail: 'Compte et foyer fictifs créés par « Essayer la démo »',
			why: 'Découvrir l’appli sans inscription',
			basis: 'Intérêt légitime',
			keep: '24 heures'
		}
	];
</script>

<svelte:head>
	<title>Confidentialité et mentions légales · FrigoMalin</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<article class="legal stack">
	<header>
		<h1>Confidentialité et mentions légales</h1>
		<p class="muted small">Dernière mise à jour : {LEGAL_UPDATED}</p>
	</header>

	<p>
		FrigoMalin aide les familles à suivre leur stock, leurs recettes et leurs courses pour moins gaspiller. Cette page
		explique, conformément au Règlement général sur la protection des données (RGPD) et à la loi Informatique et
		Libertés, quelles données sont utilisées, pourquoi, combien de temps, et comment exercer vos droits.
		<strong>Aucune publicité, aucun traceur, aucune revente de données.</strong>
	</p>

	<section class="card stack">
		<h2>Responsable du traitement</h2>
		{#if EDITOR.company}
			<p>
				{EDITOR.company.legalName}, SIRET {EDITOR.company.siret}, {EDITOR.company.address}. Représentée par {EDITOR.name}.
			</p>
		{:else}
			<p>{EDITOR.name}, éditeur non professionnel de FrigoMalin.</p>
		{/if}
		<p>Contact pour toute question sur vos données : <a href={mail}>{EDITOR.email}</a></p>
	</section>

	<section class="card stack">
		<h2>Données utilisées</h2>
		<div class="data-list">
			{#each DATA as d (d.what)}
				<div class="data-item">
					<strong>{d.what}</strong>
					<p class="muted small">{d.detail}</p>
					<dl class="small">
						<div><dt>Pourquoi</dt><dd>{d.why}</dd></div>
						<div><dt>Base légale</dt><dd>{d.basis}</dd></div>
						<div><dt>Durée</dt><dd>{d.keep}</dd></div>
					</dl>
				</div>
			{/each}
		</div>
		<p class="small muted">
			Les recettes, repas et articles ajoutés à un foyer partagé appartiennent au foyer : ils restent visibles des autres
			membres si vous le quittez ou supprimez votre compte.
		</p>
		<p class="small muted">
			L'éditeur peut fermer un foyer inscrit, par exemple s'il n'est plus utilisé. Les membres en sont prévenus dans
			l'appli et par e-mail au moins {CLOSURE_DAYS} jours avant, sauf accord de leur part, et peuvent demander à le garder.
			À la fermeture, le foyer, son contenu, ses photos et les comptes des membres sans autre foyer sont effacés.
		</p>
	</section>

	<section class="card stack">
		<h2>Intelligence artificielle</h2>
		<p>
			Quand vous numérisez une recette, demandez des idées de recettes ou générez une photo, la photo de la page, la liste
			de votre stock ou le titre et les ingrédients de la recette sont envoyés à <strong>Workers AI</strong>, le service
			d'IA de Cloudflare, uniquement pour produire la réponse. Cloudflare indique ne pas utiliser ces données pour
			entraîner ses modèles. La photo d'une page de magazine devient la photo de la recette : vous pouvez la retirer à tout
			moment.
		</p>
		<p>
			Si l'IA de Cloudflare n'a plus de crédits pour la journée ou ne répond pas, la même demande (sans votre nom ni votre
			e-mail) peut être envoyée à <strong>Groq</strong>, un service d'IA américain, qui prend alors le relais. Groq indique
			ne pas conserver les demandes, sauf temporairement (30 jours au plus) pour diagnostiquer une panne ou un abus.
		</p>
		<p class="small muted">Les réponses de l'IA peuvent contenir des erreurs : vérifiez les quantités et les allergènes.</p>
	</section>

	<section class="card stack">
		<h2>Recettes de la communauté</h2>
		<p>
			Vos recettes restent visibles par votre seule famille. Si vous choisissez « Partager avec la communauté », la recette
			(titre, ingrédients, étapes, catégories et photo) devient visible par toutes les familles inscrites sur FrigoMalin, qui
			peuvent la copier dans leur carnet. Seul le prénom de la personne qui a partagé est affiché, jamais son e-mail ni le nom
			de sa famille. Vous pouvez la retirer à tout moment ; les copies déjà faites restent chez les familles qui les ont
			faites. Pour respecter les droits d'auteur, les recettes numérisées d'un magazine ou importées d'un site ne peuvent pas
			être partagées, seules les photos personnelles, libres de droits ou créées par l'IA sont montrées, et la personne qui
			partage atteste que la recette et la photo lui appartiennent. L'éditeur peut retirer une recette de la communauté.
		</p>
	</section>

	<section class="card stack">
		<h2>Vos avis et vos idées</h2>
		<p>
			Quand vous utilisez « Donner mon avis » ou la boîte à idées, votre note, votre message, votre prénom, le nom de votre famille et la page
			d'où vous écrivez sont enregistrés. Seul l'éditeur de l'appli les lit, pour améliorer FrigoMalin et vous répondre si
			besoin. Si vous supprimez votre compte, l'avis reste mais n'est plus relié à votre compte.
		</p>
		<p>
			Quand vous fermez une annonce de l'équipe, FrigoMalin retient seulement que votre compte l'a vue (et quand), pour ne pas
			vous la remontrer. Cette trace disparaît avec votre compte.
		</p>
	</section>

	<section class="card stack">
		<h2>Services externes</h2>
		<ul>
			<li>
				<strong>Open Food Facts</strong> : quand vous scannez un produit, nos serveurs envoient uniquement son code-barres
				pour obtenir son nom et sa photo. Les photos de produits d'Open Food Facts sont affichées directement depuis leurs
				serveurs : votre navigateur leur transmet alors votre adresse IP, comme pour toute image en ligne.
			</li>
			<li>
				<strong>Open Prices</strong> (Open Food Facts) : pour comparer les prix, nos serveurs envoient uniquement le
				code-barres du produit.
			</li>
			<li>
				<strong>Wikimedia Commons</strong> : quand vous cherchez une photo libre de droits pour une recette, nos serveurs
				envoient uniquement les mots recherchés. Les vignettes proposées sont affichées depuis les serveurs de Wikimedia :
				votre navigateur leur transmet alors votre adresse IP. La photo choisie est ensuite copiée dans le stockage de votre
				foyer.
			</li>
		</ul>
	</section>

	<section class="card stack">
		<h2>Qui voit vos données</h2>
		<ul>
			<li>Les membres de votre foyer, que vous invitez vous-même.</li>
			<li>
				L'éditeur, uniquement pour la maintenance et le support, et pour le suivi global de la consommation de l'IA. Pour
				gérer les foyers inscrits, il ne voit que leur nom, leurs membres (nom et e-mail) et leurs dates de création et
				de dernière connexion, jamais leur contenu.
			</li>
			<li>
				<strong>Cloudflare</strong>, notre hébergeur et sous-traitant : serveurs, base de données, stockage des photos et
				IA.
			</li>
		</ul>
		<p>
			Cloudflare étant une société américaine, certaines données peuvent être traitées hors de l'Union européenne. Ces
			transferts sont encadrés par le cadre de protection des données UE–États-Unis (Data Privacy Framework), auquel
			Cloudflare adhère, et par les clauses contractuelles types de la Commission européenne.
		</p>
	</section>

	<section class="card stack">
		<h2>Cookies et stockage sur l'appareil</h2>
		<p>
			FrigoMalin n'utilise qu'un cookie, <code>fm_session</code>, strictement nécessaire pour rester connecté, et une
			mémoire locale du navigateur (<code>fm_changelog_seen</code>) pour savoir quelles nouveautés vous avez déjà vues.
			Aucun cookie publicitaire ni de mesure d'audience : c'est pourquoi aucun bandeau de consentement n'est affiché. Les
			polices de caractères sont servies par l'appli elle-même.
		</p>
	</section>

	<section class="card stack">
		<h2>Sécurité</h2>
		<p>
			Connexion chiffrée (HTTPS), mots de passe chiffrés de façon irréversible, données cloisonnées par foyer : un foyer ne
			peut ni voir ni ouvrir les recettes, le stock ou les photos d'un autre foyer.
		</p>
	</section>

	<section class="card stack">
		<h2>Vos droits</h2>
		<p>
			Vous pouvez à tout moment accéder à vos données, les corriger, les effacer, en demander une copie (portabilité),
			limiter leur utilisation ou vous y opposer.
		</p>
		<ul>
			<li>
				<strong>Corriger</strong> : directement dans l'appli (stock, recettes, foyer).
			</li>
			<li>
				<strong>Effacer</strong> : bouton « Supprimer mon compte » dans <a href="/foyer">Mon foyer</a>, effet immédiat.
			</li>
			<li>
				<strong>Toute autre demande</strong> : écrivez à <a href={mail}>{EDITOR.email}</a>. Réponse sous un mois.
			</li>
		</ul>
		<p>
			Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la
			<a href="https://www.cnil.fr/fr/plaintes" rel="noopener" target="_blank">CNIL</a> (3 place de Fontenoy, TSA 80715,
			75334 Paris Cedex 07).
		</p>
	</section>

	<section class="card stack" id="mentions-legales">
		<h2>Mentions légales</h2>
		<dl>
			<dt>Éditeur et directeur de la publication</dt>
			<dd>
				{#if EDITOR.company}
					{EDITOR.company.legalName}, SIRET {EDITOR.company.siret}, {EDITOR.company.address}. Directeur de la publication :
					{EDITOR.name}.
				{:else}
					{EDITOR.name}, éditeur non professionnel. Conformément à l'article 6-III-2 de la loi pour la confiance dans
					l'économie numérique, ses coordonnées personnelles sont tenues à disposition par l'hébergeur.
				{/if}
				Contact : <a href={mail}>{EDITOR.email}</a>
			</dd>
			<dt>Hébergeur</dt>
			<dd>
				{HOST.name}, {HOST.address}. <a href={HOST.website} rel="noopener" target="_blank">cloudflare.com</a>
			</dd>
			<dt>Propriété intellectuelle</dt>
			<dd>
				Le nom FrigoMalin, le logo et la charte graphique appartiennent à {EDITOR.name}. Les contenus et services tiers
				sont présentés sur la page <a href="/credits">Crédits</a>.
			</dd>
		</dl>
	</section>
</article>

<style>
	.legal {
		max-width: 820px;
		margin: 0 auto;
	}
	h1 {
		margin: 0;
	}
	h2 {
		margin: 0;
		font-size: 1.15rem;
	}
	p,
	ul {
		margin: 0;
	}
	ul {
		padding-left: 1.2rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.data-list {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 0.75rem;
	}
	.data-item {
		border: 1px solid var(--border-subtle);
		border-radius: 12px;
		padding: 0.75rem 0.9rem;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.data-item dl div {
		display: flex;
		gap: 0.4rem;
	}
	.data-item dt {
		margin: 0;
		min-width: 5.5rem;
		color: var(--text-muted);
		font-weight: 500;
	}
	dl {
		margin: 0;
	}
	dt {
		font-weight: 600;
		margin-top: 0.6rem;
	}
	dd {
		margin: 0.2rem 0 0;
	}
</style>
