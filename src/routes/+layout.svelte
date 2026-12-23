<script lang="ts">
	// Polices servies par l'appli (pas de Google Fonts : aucune adresse IP transmise à Google)
	import '@fontsource-variable/inter';
	import '@fontsource-variable/plus-jakarta-sans';
	import '../app.css';
	import { page, updated } from '$app/state';
	import { beforeNavigate } from '$app/navigation';
	import Wordmark from '$lib/components/Wordmark.svelte';
	import AnnouncementDialog from '$lib/components/AnnouncementDialog.svelte';
	import House from '@lucide/svelte/icons/house';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import Shield from '@lucide/svelte/icons/shield';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import Bell from '@lucide/svelte/icons/bell';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { onMount } from 'svelte';
	import { changelogSeen } from '$lib/changelog-seen.svelte';
	import { formatClosureDate } from '$lib/closure';
	import { ACCESS_EMAIL } from '$lib/access';

	let { data, children } = $props();

	onMount(() => changelogSeen.init());

	// Après une mise en ligne, un onglet resté ouvert garde l'ancienne version, dont les
	// fichiers n'existent plus : la page suivante est alors chargée en entier.
	beforeNavigate(({ willUnload, to }) => {
		if (updated.current && !willUnload && to?.url) location.href = to.url.href;
	});

	const nav = $derived([
		{ href: '/', label: 'Accueil', icon: House },
		{ href: '/stock', label: 'Stock', icon: Refrigerator },
		{ href: '/recettes', label: 'Recettes', icon: BookOpen },
		{ href: '/agenda', label: 'Agenda', icon: CalendarDays },
		{ href: '/courses', label: 'Courses', icon: ShoppingCart },
		...(data.household?.role === 'admin' ? [{ href: '/admin', label: 'Admin', icon: Shield }] : [])
	]);

	const isActive = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);

	const theme = $derived(
		[
			data.household?.themePrimary ? `--primary:${data.household.themePrimary}` : '',
			data.household?.themeAccent ? `--accent:${data.household.themeAccent}` : ''
		]
			.filter(Boolean)
			.join(';')
	);
</script>

<div class="app" style={theme}>
	<header class="topbar">
		<a class="brand" href="/" aria-label="FrigoMalin, accueil">
			<img src="/icon-192.png" alt="" width="34" height="34" />
			<Wordmark />
		</a>
		{#if data.user && data.household && !data.household.pendingSince}
			<nav class="nav-desktop" aria-label="Navigation principale">
				{#each nav as item (item.href)}
					<a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
						<item.icon size={18} strokeWidth={1.75} />
						{item.label}
					</a>
				{/each}
			</nav>
		{/if}
		{#if data.user && data.household && !data.household.pendingSince}
			<a
				class="news bell"
				class:active={page.url.pathname === '/notifications'}
				href="/notifications"
				title="Notifications"
				aria-label={data.bell ? `Notifications (${data.bell} non lue${data.bell > 1 ? 's' : ''})` : 'Notifications'}
			>
				<Bell size={20} strokeWidth={1.75} />
				{#if data.bell}<span class="bell-count num">{data.bell > 9 ? '9+' : data.bell}</span>{/if}
			</a>
		{/if}
		{#if data.user && data.household && !data.household.pendingSince}
			<a
				class="news"
				class:active={page.url.pathname === '/idees'}
				href="/idees?depuis={encodeURIComponent(page.url.pathname)}"
				title="Boîte à idées : proposer une évolution"
				aria-label={data.ideas ? 'Boîte à idées (une de vos idées a avancé)' : 'Boîte à idées : proposer une évolution'}
			>
				<Lightbulb size={20} strokeWidth={1.75} />
				{#if data.ideas}<span class="news-dot"></span>{/if}
			</a>
		{/if}
		<a
			class="news"
			class:active={page.url.pathname === '/nouveautes'}
			href="/nouveautes"
			title="Nouveautés"
			aria-label={changelogSeen.hasUnread ? 'Nouveautés (non lues)' : 'Nouveautés'}
		>
			<Megaphone size={20} strokeWidth={1.75} />
			{#if changelogSeen.hasUnread}<span class="news-dot"></span>{/if}
		</a>
		{#if data.user}
			<a class="household" href="/foyer" title="Mon foyer et mon compte">
				{data.household?.name ?? 'Choisir un foyer'}
			</a>
		{/if}
	</header>

	<main class:with-tabbar={data.user && data.household && !data.household.pendingSince}>
		{#if data.household?.demoExpiresAt}
			<form class="demo-banner" method="POST" action="/demo?/quitter">
				<span><strong>Mode démo</strong> : données fictives, effacées automatiquement sous 24 h.</span>
				<button class="btn btn-sm btn-accent">Créer ma famille</button>
			</form>
		{/if}
		{#if data.aiOff}
			<p class="ai-off" role="status"><Sparkles size={16} /> {data.aiOff}.</p>
		{/if}
		{#if data.household?.closureAt}
			<div class="closure-banner" role="alert">
				<strong>Fermeture prévue de ce foyer le {formatClosureDate(data.household.closureAt)}</strong>
				<p>{data.household.closureMessage}</p>
				<a class="btn btn-sm" href="mailto:{ACCESS_EMAIL}?subject={encodeURIComponent(`Garder le foyer ${data.household.name}`)}"
					>Répondre à FrigoMalin</a
				>
			</div>
		{/if}
		{@render children()}
		<footer class="site-footer small">
			<a href="/confidentialite">Confidentialité</a>
			<a href="/confidentialite#mentions-legales">Mentions légales</a>
			<a href="/credits">Crédits</a>
			<a href="/nouveautes">Nouveautés</a>
			{#if data.user}<a href="/avis?depuis={encodeURIComponent(page.url.pathname)}">Donner mon avis</a>{/if}
		</footer>
	</main>

	{#if data.user && data.household && !data.household.pendingSince}
		<nav class="tabbar" aria-label="Navigation principale">
			{#each nav as item (item.href)}
				<a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
					<item.icon size={22} strokeWidth={1.75} />
					<span>{item.label}</span>
				</a>
			{/each}
		</nav>
	{/if}
	{#if data.announcement}<AnnouncementDialog announcement={data.announcement} />{/if}
</div>

<style>
	.app {
		min-height: 100dvh;
	}
	.topbar {
		position: sticky;
		top: 0;
		z-index: 10;
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.6rem 1rem;
		padding-top: max(0.6rem, env(safe-area-inset-top));
		background: color-mix(in srgb, var(--bg-card) 92%, transparent);
		backdrop-filter: blur(8px);
		border-bottom: 1px solid var(--border-subtle);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		text-decoration: none;
	}
	.brand img {
		border-radius: 8px;
	}
	.news {
		position: relative;
		margin-left: auto;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 9999px;
		color: var(--text-muted);
	}
	.news:hover,
	.news.active {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	.news-dot {
		position: absolute;
		top: 6px;
		right: 6px;
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--accent);
		border: 2px solid var(--bg-card);
	}
	.site-footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem 1.2rem;
		margin-top: 2.5rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.site-footer a {
		color: var(--text-muted);
	}
	.demo-banner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		background: var(--accent-soft);
		color: var(--accent-text);
		border: 1px solid var(--accent);
		border-radius: 12px;
		padding: 0.6rem 0.9rem;
		margin-bottom: 1rem;
		font-size: 0.9rem;
	}
	.household {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-muted);
		text-decoration: none;
		border: 1px solid var(--border-subtle);
		border-radius: 9999px;
		padding: 0.25rem 0.75rem;
		max-width: 40vw;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.nav-desktop {
		display: none;
		gap: 0.25rem;
	}
	.nav-desktop a {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.45rem 0.75rem;
		border-radius: var(--radius-btn);
		color: var(--text-muted);
		text-decoration: none;
		font-weight: 500;
	}
	.nav-desktop a.active {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	main {
		max-width: 1100px;
		margin: 0 auto;
		padding: 1rem;
	}
	main.with-tabbar {
		padding-bottom: calc(5.5rem + env(safe-area-inset-bottom));
	}
	.tabbar {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 10;
		display: flex;
		justify-content: space-around;
		background: var(--bg-card);
		border-top: 1px solid var(--border-subtle);
		padding: 0.35rem 0.25rem calc(0.35rem + env(safe-area-inset-bottom));
	}
	.tabbar a {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.1rem;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--text-muted);
		text-decoration: none;
		padding: 0.25rem 0;
		border-radius: 10px;
	}
	.tabbar a.active {
		color: var(--primary);
	}
	@media (min-width: 900px) {
		.nav-desktop {
			display: flex;
		}
		.tabbar {
			display: none;
		}
		main.with-tabbar {
			padding-bottom: 2rem;
		}
	}
	.closure-banner {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.4rem;
		margin-bottom: 1rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius-btn);
		background: var(--accent-soft);
		color: var(--accent-text);
		border-left: 4px solid var(--accent);
	}
	.closure-banner p {
		margin: 0;
		white-space: pre-line;
	}
	.bell {
		position: relative;
	}
	.bell-count {
		position: absolute;
		top: 2px;
		right: 0;
		min-width: 18px;
		height: 18px;
		padding: 0 4px;
		border-radius: 9px;
		background: var(--status-urgent);
		color: #fff;
		font-size: 0.7rem;
		font-weight: 700;
		line-height: 18px;
		text-align: center;
		box-shadow: 0 0 0 2px var(--bg-card);
	}
	.bell + .news {
		margin-left: 0;
	}
	.ai-off {
		display: flex;
		gap: 0.5rem;
		align-items: flex-start;
		margin: 0 0 1rem;
		padding: 0.6rem 0.9rem;
		border-radius: var(--radius-btn);
		background: var(--bg-app);
		border: 1px solid var(--border-subtle);
		color: var(--text-muted);
		font-size: 0.9rem;
	}
	.ai-off :global(svg) {
		flex: none;
		margin-top: 0.15rem;
		color: var(--accent);
	}
</style>
