<script lang="ts">
	import { FRESHNESS_LABELS, ZONE_LABELS } from '$lib/labels';
	import ScanBarcode from '@lucide/svelte/icons/scan-barcode';
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Euro from '@lucide/svelte/icons/euro';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Apple from '@lucide/svelte/icons/apple';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import Shield from '@lucide/svelte/icons/shield';
	import Crown from '@lucide/svelte/icons/crown';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import X from '@lucide/svelte/icons/x';
	import MessageSquareHeart from '@lucide/svelte/icons/message-square-heart';
	import { enhance } from '$app/forms';
	import { CHANGELOG } from '$lib/changelog';
	import { changelogSeen } from '$lib/changelog-seen.svelte';
	import { page } from '$app/state';

	let { data } = $props();

	// Présentation de l'accueil, dans le style des tuiles
	const FEATURES = [
		{ icon: Apple, color: '--tile-green', title: 'Suivre les aliments', info: 'disponibles' },
		{ icon: ScanBarcode, color: '--tile-orange', title: 'Ajouter des produits', info: 'par code-barres' },
		{ icon: ChefHat, color: '--tile-red', title: 'Trouver ou créer', info: 'des recettes' },
		{ icon: CalendarDays, color: '--tile-purple', title: 'Planifier les repas', info: 'en famille' },
		{ icon: ShoppingCart, color: '--tile-teal', title: 'Préparer une', info: 'liste de courses' },
		{ icon: CalendarPlus, color: '--tile-blue', title: 'Retrouver ses repas', info: 'dans Google Agenda' },
		{ icon: Euro, color: '--tile-amber', title: 'Connaître le coût', info: 'de ses recettes' }
	];

	// Bandeau « Nouveau » : les nouveautés pas encore vues sur cet appareil (3 au plus)
	const unseen = $derived.by(() => {
		const i = CHANGELOG.findIndex((e) => e.id === changelogSeen.seenId);
		return CHANGELOG.slice(0, i === -1 ? 1 : i).slice(0, 3);
	});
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
			<a class="btn btn-accent btn-lg" href="/inscription">Créer sa famille gratuitement</a>
			<a class="btn" href="/connexion">Se connecter</a>
		</div>
		<form method="POST" action="/demo?/entrer" class="row center">
			<button class="btn btn-ghost">Essayer la démo, sans inscription →</button>
		</form>
		<ul class="features">
			{#each FEATURES as f (f.title)}
				<li style="--tile: var({f.color})">
					<span class="tile-icon"><f.icon size={28} strokeWidth={2} /></span>
					<span class="tile-text"><span class="tile-title">{f.title}</span><span class="tile-info">{f.info}</span></span>
				</li>
			{/each}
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
				<a href="/nouveautes">
					<strong>Nouveau :</strong>
					{#if unseen.length > 1}
						{unseen.map((e) => e.title).join(' · ')}. Découvrez-les →
					{:else}
						{CHANGELOG[0].title}. {CHANGELOG[0].summary}
					{/if}
				</a>
				<button class="btn btn-sm btn-ghost" onclick={() => changelogSeen.markAllSeen()} aria-label="Masquer"><X size={16} /></button>
			</div>
		{/if}

		{#if data.askAvis}
			<form class="news-banner avis-banner" method="POST" action="/avis?/plustard" use:enhance>
				<MessageSquareHeart size={20} strokeWidth={1.75} />
				<a href="/avis?depuis=/"><strong>Vous utilisez FrigoMalin depuis quelques jours :</strong> qu'en pensez-vous ? Votre avis compte.</a>
				<button class="btn btn-sm btn-ghost">Plus tard</button>
			</form>
		{/if}

		<nav class="tiles" aria-label="Fonctionnalités">
			<a class="tile" style="--tile: var(--tile-green)" href="/stock">
				<span class="tile-icon"><Apple size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Suivre mon stock</span>
					<span class="tile-info">
						<strong class="num">{data.total}</strong> produit{data.total > 1 ? 's' : ''} ·
						{Object.entries(ZONE_LABELS)
							.map(([z, label]) => `${data.zones[z as keyof typeof data.zones]} ${label.toLowerCase()}`)
							.join(', ')}
					</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-orange)" href="/stock/scanner">
				<span class="tile-icon"><ScanBarcode size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Ajouter des produits</span>
					<span class="tile-info">par code-barres</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-red)" href="/recettes">
				<span class="tile-icon"><ChefHat size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Mes recettes</span>
					<span class="tile-info"><strong class="num">{data.recipes}</strong> recette{data.recipes > 1 ? 's' : ''} au carnet</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-purple)" href="/agenda">
				<span class="tile-icon"><CalendarDays size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Planifier les repas</span>
					<span class="tile-info">
						{#each ['midi', 'soir'] as const as slot, i (slot)}
							{const meal = $derived(data.meals[slot])}
							{i ? ' · ' : ''}{slot === 'midi' ? 'Midi' : 'Soir'} : {meal?.title ?? meal?.note ?? 'rien de prévu'}
						{/each}
					</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-teal)" href="/courses">
				<span class="tile-icon"><ShoppingCart size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Liste de courses</span>
					<span class="tile-info"><strong class="num">{data.toBuy}</strong> article{data.toBuy > 1 ? 's' : ''} à acheter</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-amber)" href="/recettes/idees">
				<span class="tile-icon"><Sparkles size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Que cuisiner ?</span>
					{#if data.urgent.length}
						<span class="tile-info urgent">
							{data.urgent.length} produit{data.urgent.length > 1 ? 's' : ''} à consommer vite
						</span>
					{:else}
						<span class="tile-info">des idées avec mon stock</span>
					{/if}
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-blue)" href="/recettes/nouvelle">
				<span class="tile-icon"><Camera size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">Numériser une recette</span>
					<span class="tile-info">photo d'un magazine</span>
				</span>
			</a>
			<a class="tile" style="--tile: var(--tile-green)" href="/stock/scanner?mode=prix">
				<span class="tile-icon"><Euro size={28} strokeWidth={2} /></span>
				<span class="tile-text">
					<span class="tile-title">En magasin</span>
					<span class="tile-info">Nutri-Score et prix</span>
				</span>
			</a>
			{#if data.isSuperuser}
				<a class="tile" style="--tile: var(--tile-navy)" href="/admin/familles">
					<span class="tile-icon"><Crown size={28} strokeWidth={2} /></span>
					<span class="tile-text">
						<span class="tile-title">Toutes les familles</span>
						{#if data.pendingFamilies}
							<span class="tile-info urgent">{data.pendingFamilies} famille{data.pendingFamilies > 1 ? 's' : ''} à valider</span>
						{:else}
							<span class="tile-info">superutilisateur</span>
						{/if}
					</span>
				</a>
			{/if}
			{#if data.isSuperuser}
				<a class="tile" style="--tile: var(--tile-amber)" href="/admin/avis">
					<span class="tile-icon"><MessageSquareHeart size={28} strokeWidth={2} /></span>
					<span class="tile-text">
						<span class="tile-title">Avis des utilisateurs</span>
						{#if data.newAvis}
							<span class="tile-info urgent">{data.newAvis} nouvel{data.newAvis > 1 ? 's' : ''} avis</span>
						{:else}
							<span class="tile-info">notes et retours</span>
						{/if}
					</span>
				</a>
			{/if}
			{#if data.isAdmin}
				<a class="tile" style="--tile: var(--tile-slate)" href="/admin">
					<span class="tile-icon"><Shield size={28} strokeWidth={2} /></span>
					<span class="tile-text">
						<span class="tile-title">Administration</span>
						<span class="tile-info">famille, invitations, réglages</span>
					</span>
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
	.btn-lg {
		font-size: 1.1rem;
		padding: 0.85rem 1.4rem;
	}
	.center {
		justify-content: center;
	}
	.today {
		text-transform: capitalize;
		margin: 0;
	}
	/* Tuiles : rond de couleur vive avec icône blanche, titre bleu nuit et ligne plus légère */
	.tiles,
	.features {
		--tile-green: #7cb342;
		--tile-orange: #fb8c00;
		--tile-red: #ef5350;
		--tile-purple: #7e57c2;
		--tile-teal: #0097a7;
		--tile-amber: #f5a623;
		--tile-blue: #1e88e5;
		--tile-slate: #64748b;
		--tile-navy: #0b3b5c;
		--tile-ink: #0b3b5c;
	}
	@media (prefers-color-scheme: dark) {
		.tiles,
		.features {
			--tile-ink: var(--text-main);
		}
	}
	.tiles {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.6rem;
	}
	@media (min-width: 640px) {
		.tiles {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (min-width: 1000px) {
		.tiles {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	.tile {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		padding: 0.7rem 1rem 0.7rem 0.7rem;
		border-radius: var(--radius-card);
		border: 1px solid var(--border-subtle);
		background: var(--bg-card);
		box-shadow: var(--shadow);
		text-decoration: none;
		transition:
			transform 0.12s ease,
			box-shadow 0.12s ease;
	}
	.tile:hover,
	.tile:focus-visible {
		transform: translateY(-2px);
		box-shadow: 0 6px 18px color-mix(in srgb, var(--tile) 25%, transparent);
	}
	.tile:active {
		transform: translateY(0);
	}
	.tile-icon {
		flex: none;
		display: grid;
		place-items: center;
		width: 58px;
		height: 58px;
		border-radius: 50%;
		background: var(--tile);
		color: #fff;
		box-shadow: inset 0 -3px 0 rgb(0 0 0 / 0.08);
	}
	.tile-text {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.25;
	}
	.tile-title {
		font: 800 1.08rem/1.2 var(--font-display);
		color: var(--tile-ink);
	}
	.tile-info {
		color: var(--tile-ink);
		opacity: 0.85;
		font-size: 0.95rem;
	}
	.tile-info strong {
		font-weight: 700;
	}
	.tile-info.urgent {
		color: var(--status-urgent);
		opacity: 1;
		font-weight: 600;
	}
	.features {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		text-align: left;
		align-self: stretch;
		max-width: 360px;
		margin-inline: auto;
		width: 100%;
	}
	.features li {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	.features .tile-info {
		font-size: 1.05rem;
		opacity: 1;
	}
	.features .tile-title {
		font-size: 1.15rem;
	}
</style>
