<script lang="ts">
	import { EDITOR } from '$lib/legal';

	interface Credit {
		name: string;
		by: string;
		use: string;
		license: string;
		url: string;
	}

	const GROUPS: { title: string; intro?: string; items: Credit[] }[] = [
		{
			title: 'Données',
			items: [
				{
					name: 'Open Food Facts',
					by: 'Association Open Food Facts et ses contributeurs',
					use: 'Noms, quantités et photos des produits scannés',
					license: 'Base de données sous licence ODbL, photos sous licence CC BY-SA',
					url: 'https://fr.openfoodfacts.org'
				},
				{
					name: 'Open Prices',
					by: 'Open Food Facts et les consommateurs qui relèvent les prix',
					use: 'Comparaison des prix entre enseignes',
					license: 'Licence ODbL',
					url: 'https://prices.openfoodfacts.org'
				},
				{
					name: 'Wikimedia Commons',
					by: 'Fondation Wikimedia et les photographes contributeurs',
					use: 'Photos libres de droits pour les recettes (auteur et licence affichés avec chaque photo)',
					license: 'Licences libres propres à chaque photo (CC0, CC BY, CC BY-SA, domaine public)',
					url: 'https://commons.wikimedia.org'
				}
			]
		},
		{
			title: 'Intelligence artificielle',
			intro: 'Modèles exécutés par Cloudflare Workers AI.',
			items: [
				{
					name: 'Gemma 4',
					by: 'Google',
					use: 'Lecture des recettes de magazines et idées de recettes',
					license: 'Conditions d’utilisation de Gemma',
					url: 'https://ai.google.dev/gemma/terms'
				},
				{
					name: 'Llama 4 Scout',
					by: 'Meta',
					use: 'Lecture des recettes (modèle de secours). Built with Llama',
					license: 'Llama 4 Community License',
					url: 'https://www.llama.com/llama4/license/'
				},
				{
					name: 'GLM-4.7-Flash',
					by: 'Z.ai (Zhipu AI)',
					use: 'Idées de recettes (modèle de secours)',
					license: 'Licence du modèle publiée par Z.ai',
					url: 'https://huggingface.co/zai-org'
				},
				{
					name: 'FLUX.1 [schnell]',
					by: 'Black Forest Labs',
					use: 'Photos de recettes générées',
					license: 'Apache 2.0',
					url: 'https://huggingface.co/black-forest-labs/FLUX.1-schnell'
				}
			]
		},
		{
			title: 'Typographie et icônes',
			items: [
				{
					name: 'Plus Jakarta Sans',
					by: 'Tokotype',
					use: 'Titres',
					license: 'SIL Open Font License 1.1',
					url: 'https://github.com/tokotype/PlusJakartaSans'
				},
				{
					name: 'Inter',
					by: 'Rasmus Andersson',
					use: 'Texte',
					license: 'SIL Open Font License 1.1',
					url: 'https://rsms.me/inter/'
				},
				{ name: 'Lucide', by: 'Contributeurs Lucide', use: 'Icônes', license: 'ISC', url: 'https://lucide.dev' }
			]
		},
		{
			title: 'Technologies',
			items: [
				{
					name: 'Cloudflare Workers, D1, R2 et Workers AI',
					by: 'Cloudflare',
					use: 'Hébergement, base de données, photos et IA',
					license: 'Service',
					url: 'https://workers.cloudflare.com'
				},
				{ name: 'Svelte et SvelteKit', by: 'Contributeurs Svelte', use: 'Interface', license: 'MIT', url: 'https://svelte.dev' },
				{ name: 'Drizzle ORM', by: 'Drizzle Team', use: 'Accès à la base de données', license: 'Apache 2.0', url: 'https://orm.drizzle.team' },
				{
					name: 'zxing-wasm',
					by: 'Ze-Zheng Wu, d’après ZXing-C++',
					use: 'Lecture des codes-barres',
					license: 'MIT (ZXing-C++ : Apache 2.0)',
					url: 'https://github.com/Sec-ant/zxing-wasm'
				},
				{ name: 'Vite', by: 'Contributeurs Vite', use: 'Construction de l’appli', license: 'MIT', url: 'https://vite.dev' }
			]
		}
	];
</script>

<svelte:head><title>Crédits · FrigoMalin</title></svelte:head>

<article class="credits stack">
	<header class="stack-sm">
		<h1>Crédits</h1>
		<p>
			FrigoMalin est conçu et développé par <strong>{EDITOR.name}</strong>, logo et charte graphique compris. Merci aux
			projets ouverts et aux services qui le rendent possible.
		</p>
	</header>

	{#each GROUPS as g (g.title)}
		<section class="card stack">
			<h2>{g.title}</h2>
			{#if g.intro}<p class="muted small">{g.intro}</p>{/if}
			<ul>
				{#each g.items as c (c.name)}
					<li>
						<a href={c.url} rel="noopener" target="_blank"><strong>{c.name}</strong></a>
						<span class="muted"> · {c.by}</span>
						<div class="small">{c.use}</div>
						<div class="small muted">{c.license}</div>
					</li>
				{/each}
			</ul>
		</section>
	{/each}

	<p class="small muted">
		Une erreur ou un oubli ? Écrivez à <a href="mailto:{EDITOR.email}">{EDITOR.email}</a>. Voir aussi la
		<a href="/confidentialite">politique de confidentialité et les mentions légales</a>.
	</p>
</article>

<style>
	.credits {
		max-width: 820px;
		margin: 0 auto;
	}
	h1,
	h2,
	p {
		margin: 0;
	}
	h2 {
		font-size: 1.15rem;
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
	}
	li {
		padding: 0.6rem 0;
		border-top: 1px solid var(--border-subtle);
	}
	li:first-child {
		border-top: 0;
		padding-top: 0;
	}
	.stack-sm {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
</style>
