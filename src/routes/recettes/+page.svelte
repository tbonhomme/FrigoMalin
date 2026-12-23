<script lang="ts">
	import { nameKey } from '$lib/units';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Search from '@lucide/svelte/icons/search';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import X from '@lucide/svelte/icons/x';
	import Globe from '@lucide/svelte/icons/globe';
	import TagList from '$lib/components/TagList.svelte';
	import { TAG_GROUPS } from '$lib/recipe-tags';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';

	let { data } = $props();
	let query = $state('');

	const SOURCE = { manuel: 'Saisie', magazine: 'Magazine', ia: 'Idée IA', web: 'Site web', communaute: 'Communauté' } as const;

	// Filtres par catégorie, gardés dans l'adresse (?cat=sale,apero) pour pouvoir revenir en arrière
	const selected = $derived((page.url.searchParams.get('cat') ?? '').split(',').filter(Boolean));
	let showAll = $state(false);

	/** Nombre de recettes par catégorie : on ne propose que les catégories utilisées */
	const counts = $derived.by(() => {
		const c = new Map<string, number>();
		for (const r of data.recipes) for (const t of r.tags) c.set(t, (c.get(t) ?? 0) + 1);
		return c;
	});
	const groups = $derived(
		TAG_GROUPS.map((g) => ({ ...g, tags: g.tags.filter((t) => counts.has(t.key) || selected.includes(t.key)) })).filter(
			(g) => g.tags.length && (g.primary || showAll || g.tags.some((t) => selected.includes(t.key)))
		)
	);
	const hiddenGroups = $derived(
		TAG_GROUPS.some((g) => !g.primary && g.tags.some((t) => counts.has(t.key))) && !showAll
	);

	function toggleTag(key: string) {
		const next = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key];
		const url = new URL(page.url);
		if (next.length) url.searchParams.set('cat', next.join(','));
		else url.searchParams.delete('cat');
		goto(url, { replaceState: true, noScroll: true, keepFocus: true });
	}

	const list = $derived.by(() => {
		const q = nameKey(query);
		return data.recipes.filter(
			(r) =>
				selected.every((t) => r.tags.includes(t)) &&
				(!q || nameKey(r.title).includes(q) || r.ingredientKeys.some((k) => k.includes(q)))
		);
	});
</script>

<svelte:head><title>Carnet de recettes · FrigoMalin</title></svelte:head>

<div class="stack">
	<div class="spread">
		<h1>Carnet de recettes</h1>
		<div class="row">
			<a class="btn" href="/recettes/communaute"><Globe size={18} strokeWidth={1.75} /> Recettes de la communauté</a>
			<a class="btn" href="/recettes/nouvelle"><Plus size={18} strokeWidth={1.75} /> Nouvelle recette</a>
			<a class="btn btn-accent" href="/recettes/idees"><Sparkles size={18} strokeWidth={2} /> Idées avec mon stock</a>
		</div>
	</div>

	<label class="search">
		<Search size={18} strokeWidth={1.75} />
		<span class="sr-only">Rechercher</span>
		<input type="search" placeholder="Rechercher une recette ou un ingrédient" bind:value={query} />
	</label>

	{#if groups.length}
		<div class="filters" aria-label="Filtrer par catégorie">
			{#each groups as g (g.id)}
				<div class="chips">
					{#each g.tags as t (t.key)}
						<button
							type="button"
							class="chip"
							class:on={selected.includes(t.key)}
							aria-pressed={selected.includes(t.key)}
							onclick={() => toggleTag(t.key)}
						>
							<span aria-hidden="true">{t.emoji}</span>
							{t.label}
							<span class="count">{counts.get(t.key) ?? 0}</span>
						</button>
					{/each}
				</div>
			{/each}
			<div class="row small">
				{#if hiddenGroups}<button type="button" class="link" onclick={() => (showAll = true)}>Plus de catégories</button>{/if}
				{#if selected.length}
					<a class="link" href="/recettes" data-sveltekit-replacestate data-sveltekit-noscroll><X size={14} /> Effacer les filtres</a>
				{/if}
			</div>
		</div>
	{:else if data.recipes.length}
		<p class="muted small">Astuce : ajoutez des catégories (salé, apéro, dessert…) à vos recettes pour les retrouver facilement.</p>
	{/if}

	{#if data.recipes.length === 0}
		<div class="card empty">
			<p>Votre carnet est vide.</p>
			<p>Numérisez une recette de magazine, saisissez-en une, ou laissez FrigoMalin vous proposer des idées à partir de votre stock.</p>
		</div>
	{:else if list.length === 0}
		<p class="empty">Aucune recette ne correspond.</p>
	{/if}

	<div class="grid">
		{#each list as r (r.id)}
			<a class="card recipe" href="/recettes/{r.id}">
				{#if r.photo}
					<img class="ph-img" src={r.photo} alt="" loading="lazy" />
				{:else}
					<div class="ph" aria-hidden="true"><ChefHat size={32} strokeWidth={1.5} /></div>
				{/if}
				<div class="body">
					<h3>{r.title}</h3>
					<div class="row small">
						<span class="badge badge-neutral">{r.servings} pers.</span>
						<span class="badge {r.source === 'ia' ? 'badge-accent' : ''}">{SOURCE[r.source]}</span>
						{#if r.shared}<span class="badge badge-accent" title="Partagée avec la communauté"><Globe size={12} /> Partagée</span>{/if}
						<span class="muted">{r.ingredientKeys.length} ingrédients</span>
					</div>
					<TagList tags={r.tags} max={4} />
				</div>
			</a>
		{/each}
	</div>
</div>

<style>
	.search {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		max-width: 420px;
		color: var(--text-muted);
	}
	.recipe {
		padding: 0;
		overflow: hidden;
		text-decoration: none;
		color: inherit;
		display: flex;
		flex-direction: column;
		transition: border-color 0.15s;
	}
	.recipe:hover {
		border-color: var(--primary);
	}
	.ph {
		width: 100%;
		height: 96px;
	}
	.ph-img {
		width: 100%;
		height: 140px;
		object-fit: cover;
		display: block;
	}
	.ph {
		display: grid;
		place-items: center;
		background: var(--primary-soft);
		color: var(--primary);
	}
	.body {
		padding: 0.75rem 1rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.filters {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.3rem 0.7rem;
		border-radius: 9999px;
		border: 1.5px solid var(--border-subtle);
		background: var(--bg-card);
		color: var(--text-main);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}
	.chip.on {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-text);
		font-weight: 600;
	}
	.count {
		font-size: 0.75rem;
		color: var(--text-muted);
	}
	.link {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		background: none;
		border: none;
		padding: 0;
		font: inherit;
		color: var(--primary-text);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
