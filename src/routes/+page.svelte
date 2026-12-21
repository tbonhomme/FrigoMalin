<script lang="ts">
	import { FRESHNESS_LABELS, ZONE_LABELS } from '$lib/labels';
	import ScanBarcode from '@lucide/svelte/icons/scan-barcode';
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Euro from '@lucide/svelte/icons/euro';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import X from '@lucide/svelte/icons/x';
	import { CHANGELOG } from '$lib/changelog';
	import { changelogSeen } from '$lib/changelog-seen.svelte';
	import { page } from '$app/state';

	let { data } = $props();
	const todayLabel = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
</script>

<svelte:head><title>FrigoMalin</title></svelte:head>

{#if data.landing}
	{#if page.url.searchParams.get('compte') === 'supprime'}
		<p class="alert alert-ok" role="status">Votre compte a bien été supprimé. Merci d'avoir utilisé FrigoMalin.</p>
	{/if}
	<div class="landing">
		<img src="/logo.png" alt="FrigoMalin" width="320" height="240" />
		<p class="tagline">Organisez vos repas à partir de votre stock, faites des courses malignes et ne gaspillez plus.</p>
		<section class="pitch">
			<h2>L'appli anti-gaspi de toute la famille</h2>
			<p>
				Une idée de recette vous vient en tête ? Chaque membre de la famille voit en un coup d'œil ce qu'il reste
				dans le frigo, le congélateur et les placards, où qu'il soit.
			</p>
			<p><strong>Fini les produits achetés en double</strong> et les aliments oubliés qui finissent à la poubelle.</p>
		</section>
		<div class="row center">
			<a class="btn btn-accent" href="/inscription">Demander un accès</a>
			<a class="btn" href="/connexion">Se connecter</a>
		</div>
		<form method="POST" action="/demo?/entrer" class="row center">
			<button class="btn btn-ghost">Essayer la démo, sans inscription →</button>
		</form>
		<ul class="features">
			<li><strong>Stock</strong> frigo, congélateur et placards, rempli en scannant les codes-barres</li>
			<li><strong>Recettes</strong> numérisées depuis vos magazines ou inventées avec ce qu'il reste</li>
			<li><strong>Agenda</strong> midi et soir, partagé par tout le foyer</li>
			<li><strong>Courses</strong> calculées automatiquement : seulement ce qui manque</li>
		</ul>
		<a class="small" href="/nouveautes">Voir les nouveautés de l'appli →</a>
	</div>
{:else}
	<div class="stack">
		<div>
			<h1>Bonjour {data.user?.name} !</h1>
			<p class="muted today">{todayLabel}</p>
		</div>

		{#if changelogSeen.hasUnread}
			<div class="news-banner" role="status">
				<Megaphone size={20} strokeWidth={1.75} />
				<a href="/nouveautes"><strong>Nouveau :</strong> {CHANGELOG[0].title}. {CHANGELOG[0].summary}</a>
				<button class="btn btn-sm btn-ghost" onclick={() => changelogSeen.markAllSeen()} aria-label="Masquer"><X size={16} /></button>
			</div>
		{/if}

		<div class="actions">
			<a class="btn btn-accent" href="/stock/scanner"><ScanBarcode size={18} strokeWidth={2} /> Scanner mes courses</a>
			<a class="btn" href="/recettes/nouvelle"><Camera size={18} strokeWidth={1.75} /> Numériser une recette</a>
			<a class="btn" href="/recettes/idees"><Sparkles size={18} strokeWidth={1.75} /> Que cuisiner ?</a>
			<a class="btn" href="/stock/scanner?mode=prix"><Euro size={18} strokeWidth={1.75} /> Comparer les prix</a>
		</div>

		<div class="grid">
			<section class="card stack">
				<h2 class="row"><CalendarDays size={20} strokeWidth={1.75} /> Au menu aujourd'hui</h2>
				{#each ['midi', 'soir'] as const as slot (slot)}
					{const meal = $derived(data.meals[slot])}
					<div class="spread">
						<span class="muted small slot">{slot === 'midi' ? 'Midi' : 'Soir'}</span>
						{#if meal?.recipeId}
							<a href="/recettes/{meal.recipeId}">{meal.title}</a>
						{:else if meal?.note}
							<span>{meal.note}</span>
						{:else}
							<a class="muted" href="/agenda">Rien de prévu</a>
						{/if}
					</div>
				{/each}
			</section>

			<section class="card stack">
				<h2>À consommer vite</h2>
				{#each data.urgent as item (item.id)}
					<div class="row">
						<span class="dot dot-{item.freshness}"></span>
						<span>{item.name}</span>
						<span class="muted small">{item.freshness ? FRESHNESS_LABELS[item.freshness] : ''}</span>
					</div>
				{:else}
					<p class="muted small">Rien d'urgent. Bravo, zéro gaspi ! 🌿</p>
				{/each}
				{#if data.urgent.length}<a class="small" href="/recettes/idees">Trouver une recette avec ces produits →</a>{/if}
			</section>

			<a class="card stack link-card" href="/stock">
				<h2>Mon stock</h2>
				<div class="zones num">
					{#each Object.entries(ZONE_LABELS) as [z, label] (z)}
						<div><strong>{data.zones[z as keyof typeof data.zones]}</strong><span class="muted small">{label}</span></div>
					{/each}
				</div>
			</a>

			<a class="card stack link-card" href="/courses">
				<h2 class="row"><ShoppingCart size={20} strokeWidth={1.75} /> Courses</h2>
				<p><strong class="num big">{data.toBuy}</strong> <span class="muted">article(s) à acheter</span></p>
			</a>
		</div>
	</div>
{/if}

<style>
	.news-banner {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.6rem 0.6rem 0.6rem 0.9rem;
		border-radius: var(--radius-card);
		background: var(--accent-soft);
		color: var(--accent-text);
	}
	.news-banner a {
		flex: 1;
		color: inherit;
		text-decoration: none;
	}
	.news-banner a:hover {
		text-decoration: underline;
	}
	.landing {
		max-width: 560px;
		margin: 1.5rem auto;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.25rem;
	}
	.landing img {
		width: 260px;
		height: auto;
	}
	.tagline {
		font-size: 1.1rem;
	}
	.pitch {
		background: var(--primary-soft);
		border-radius: var(--radius-card);
		padding: 1rem 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.pitch h2 {
		margin: 0;
		color: var(--primary-text);
	}
	.pitch p {
		margin: 0;
	}
	.pitch strong {
		color: var(--accent-text);
	}
	.center {
		justify-content: center;
	}
	.features {
		text-align: left;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding-left: 1.2rem;
		color: var(--text-muted);
	}
	.features strong {
		color: var(--primary-text);
	}
	.today {
		text-transform: capitalize;
		margin: 0;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.slot {
		text-transform: uppercase;
		font-weight: 600;
		letter-spacing: 0.04em;
	}
	.link-card {
		text-decoration: none;
		color: inherit;
	}
	.link-card:hover {
		border-color: var(--primary);
	}
	.zones {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.5rem;
	}
	.zones div {
		display: flex;
		flex-direction: column;
	}
	.zones strong,
	.big {
		font: 700 1.5rem var(--font-display);
		color: var(--primary-text);
	}
</style>
