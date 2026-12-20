<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import Wordmark from '$lib/components/Wordmark.svelte';
	import House from '@lucide/svelte/icons/house';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import Shield from '@lucide/svelte/icons/shield';

	let { data, children } = $props();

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
			data.household?.themePrimary ? `--primary:${data.household.themePrimary};--status-fresh:${data.household.themePrimary}` : '',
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
		{#if data.user && data.household}
			<nav class="nav-desktop" aria-label="Navigation principale">
				{#each nav as item (item.href)}
					<a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
						<item.icon size={18} strokeWidth={1.75} />
						{item.label}
					</a>
				{/each}
			</nav>
		{/if}
		{#if data.user}
			<a class="household" href="/foyer" title="Mon foyer et mon compte">
				{data.household?.name ?? 'Choisir un foyer'}
			</a>
		{/if}
	</header>

	<main class:with-tabbar={data.user && data.household}>
		{@render children()}
	</main>

	{#if data.user && data.household}
		<nav class="tabbar" aria-label="Navigation principale">
			{#each nav as item (item.href)}
				<a href={item.href} class:active={isActive(item.href)} aria-current={isActive(item.href) ? 'page' : undefined}>
					<item.icon size={22} strokeWidth={1.75} />
					<span>{item.label}</span>
				</a>
			{/each}
		</nav>
	{/if}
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
	.household {
		margin-left: auto;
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
</style>
