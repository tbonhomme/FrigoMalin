<script lang="ts">
	import { FRESHNESS_LABELS, ZONE_LABELS } from '$lib/labels';
	import ScanBarcode from '@lucide/svelte/icons/scan-barcode';
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Euro from '@lucide/svelte/icons/euro';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Shield from '@lucide/svelte/icons/shield';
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

		<nav class="tiles" aria-label="Fonctionnalités">
			<a class="tile tile-wide" style="--tile: var(--primary)" href="/stock">
				<span class="tile-icon"><Refrigerator size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Mon stock</span>
				<span class="tile-info"><strong class="num">{data.total}</strong> produit{data.total > 1 ? 's' : ''}</span>
				<span class="zones num">
					{#each Object.entries(ZONE_LABELS) as [z, label] (z)}
						<span><strong>{data.zones[z as keyof typeof data.zones]}</strong> {label}</span>
					{/each}
				</span>
			</a>
			<a class="tile" style="--tile: var(--accent)" href="/stock/scanner">
				<span class="tile-icon"><ScanBarcode size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Scanner mes courses</span>
				<span class="tile-info">Code-barres → stock</span>
			</a>
			<a class="tile" style="--tile: var(--status-fresh)" href="/courses">
				<span class="tile-icon"><ShoppingCart size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Liste de courses</span>
				<span class="tile-info"><strong class="num">{data.toBuy}</strong> à acheter</span>
			</a>
			<a class="tile tile-wide" style="--tile: var(--status-frozen)" href="/agenda">
				<span class="tile-icon"><CalendarDays size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Au menu aujourd'hui</span>
				<span class="menu">
					{#each ['midi', 'soir'] as const as slot (slot)}
						{const meal = $derived(data.meals[slot])}
						<span class="menu-line">
							<span class="slot">{slot === 'midi' ? 'Midi' : 'Soir'}</span>
							<span class:muted={!meal?.recipeId && !meal?.note}>{meal?.title ?? meal?.note ?? 'Rien de prévu'}</span>
						</span>
					{/each}
				</span>
			</a>
			<a class="tile" style="--tile: var(--status-soon)" href="/recettes/idees">
				<span class="tile-icon"><Sparkles size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Que cuisiner ?</span>
				{#if data.urgent.length}
					<span class="tile-info urgent">
						<span class="dot dot-urgent"></span>{data.urgent.length} produit{data.urgent.length > 1 ? 's' : ''} à consommer vite
					</span>
				{:else}
					<span class="tile-info">Idées avec votre stock</span>
				{/if}
			</a>
			<a class="tile" style="--tile: var(--accent)" href="/recettes">
				<span class="tile-icon"><BookOpen size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Mes recettes</span>
				<span class="tile-info"><strong class="num">{data.recipes}</strong> recette{data.recipes > 1 ? 's' : ''}</span>
			</a>
			<a class="tile" style="--tile: var(--primary)" href="/recettes/nouvelle">
				<span class="tile-icon"><Camera size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Numériser une recette</span>
				<span class="tile-info">Photo d'un magazine</span>
			</a>
			<a class="tile" style="--tile: var(--status-fresh)" href="/stock/scanner?mode=prix">
				<span class="tile-icon"><Euro size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Comparer les prix</span>
				<span class="tile-info">Scannez un produit</span>
			</a>
			<a class="tile" style="--tile: var(--status-frozen)" href="/nouveautes">
				<span class="tile-icon"><Megaphone size={28} strokeWidth={1.75} /></span>
				<span class="tile-title">Nouveautés</span>
				<span class="tile-info">{changelogSeen.hasUnread ? 'Du nouveau à découvrir' : "Les évolutions de l'appli"}</span>
				{#if changelogSeen.hasUnread}<span class="badge">Nouveau</span>{/if}
			</a>
			{#if data.isAdmin}
				<a class="tile" style="--tile: var(--text-muted)" href="/admin">
					<span class="tile-icon"><Shield size={28} strokeWidth={1.75} /></span>
					<span class="tile-title">Administration</span>
					<span class="tile-info">Foyer, invitations, réglages</span>
				</a>
			{/if}
		</nav>

		{#if data.urgent.length}
			<section class="card stack">
				<h2>À consommer vite</h2>
				{#each data.urgent as item (item.id)}
					<div class="row">
						<span class="dot dot-{item.freshness}"></span>
						<span>{item.name}</span>
						<span class="muted small">{item.freshness ? FRESHNESS_LABELS[item.freshness] : ''}</span>
					</div>
				{/each}
				<a class="small" href="/recettes/idees">Trouver une recette avec ces produits →</a>
			</section>
		{/if}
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
	.tiles {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		grid-auto-flow: row dense;
		gap: 0.75rem;
	}
	@media (min-width: 900px) {
		.tiles {
			grid-template-columns: repeat(4, 1fr);
		}
	}
	.tile {
		--tile-soft: color-mix(in srgb, var(--tile) 12%, var(--bg-card));
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		min-height: 140px;
		padding: 1rem;
		border-radius: var(--radius-card);
		border: 1px solid color-mix(in srgb, var(--tile) 25%, var(--border-subtle));
		border-top: 4px solid var(--tile);
		background: linear-gradient(160deg, var(--tile-soft), var(--bg-card) 75%);
		box-shadow: var(--shadow);
		color: var(--text-main);
		text-decoration: none;
		transition:
			transform 0.12s ease,
			box-shadow 0.12s ease;
	}
	.tile:hover,
	.tile:focus-visible {
		transform: translateY(-2px);
		box-shadow: 0 6px 18px color-mix(in srgb, var(--tile) 22%, transparent);
	}
	.tile:active {
		transform: translateY(0);
	}
	.tile-wide {
		grid-column: span 2;
	}
	.tile-icon {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 14px;
		background: var(--tile);
		color: #fff;
		margin-bottom: 0.25rem;
	}
	.tile-title {
		font: 700 1.05rem/1.25 var(--font-display);
	}
	.tile-info {
		color: var(--text-muted);
		font-size: 0.9rem;
	}
	.tile-info strong {
		font: 700 1.15rem var(--font-display);
		color: var(--text-main);
	}
	.tile-info.urgent {
		color: var(--status-urgent);
		font-weight: 600;
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.badge {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		padding: 0.1rem 0.5rem;
		border-radius: 999px;
		background: var(--accent);
		color: #fff;
		font-size: 0.75rem;
		font-weight: 600;
	}
	.zones {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.9rem;
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.zones strong {
		color: var(--text-main);
	}
	.menu {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		font-size: 0.92rem;
	}
	.menu-line {
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
	}
	.slot {
		min-width: 2.6rem;
		text-transform: uppercase;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		color: var(--tile);
	}
	@media (max-width: 420px) {
		.tiles {
			gap: 0.6rem;
		}
		.tile {
			min-height: 128px;
			padding: 0.8rem;
		}
		.tile-icon {
			width: 42px;
			height: 42px;
		}
		.tile-title {
			font-size: 0.98rem;
		}
	}
</style>
