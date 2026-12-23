<script lang="ts">
	import Search from '@lucide/svelte/icons/search';
	import ChefHat from '@lucide/svelte/icons/chef-hat';
	import Globe from '@lucide/svelte/icons/globe';
	import TagList from '$lib/components/TagList.svelte';
	import { TAG_GROUPS } from '$lib/recipe-tags';
	import { searchKey } from '$lib/community';

	let { data } = $props();
	let query = $state('');
	let tag = $state<string | null>(null);

	const used = $derived(new Set(data.recipes.flatMap((r) => r.tags)));
	const tags = $derived(TAG_GROUPS.flatMap((g) => g.tags).filter((t) => used.has(t.key)));
	const list = $derived.by(() => {
		const q = searchKey(query);
		return data.recipes.filter((r) => (!tag || r.tags.includes(tag)) && (!q || r.search.includes(q)));
	});
</script>

<svelte:head><title>Recettes de la communauté · FrigoMalin</title></svelte:head>

<div class="stack">
	<a class="small" href="/recettes">← Carnet de recettes</a>
	<h1 class="row"><Globe size={26} strokeWidth={1.75} /> Recettes de la communauté</h1>
	<p class="muted">
		Les recettes que les familles FrigoMalin ont choisi de partager. Copiez celles qui vous plaisent dans votre carnet pour les
		planifier, les adapter et faire vos courses. Pour partager une des vôtres, ouvrez-la dans votre carnet.
	</p>

	<label class="search">
		<Search size={18} strokeWidth={1.75} />
		<span class="sr-only">Rechercher</span>
		<input type="search" placeholder="Rechercher une recette ou un ingrédient" bind:value={query} />
	</label>

	{#if tags.length}
		<div class="chips" aria-label="Filtrer par catégorie">
			{#each tags as t (t.key)}
				<button type="button" class="chip" class:on={tag === t.key} aria-pressed={tag === t.key} onclick={() => (tag = tag === t.key ? null : t.key)}>
					<span aria-hidden="true">{t.emoji}</span>
					{t.label}
				</button>
			{/each}
		</div>
	{/if}

	{#if data.recipes.length === 0}
		<div class="card empty">
			<p><strong>Aucune recette partagée pour l'instant.</strong></p>
			<p>Soyez la première famille : ouvrez une recette de votre carnet et choisissez « Partager avec la communauté ».</p>
		</div>
	{:else if list.length === 0}
		<p class="empty">Aucune recette ne correspond.</p>
	{/if}

	<div class="grid">
		{#each list as r (r.id)}
			<a class="card recipe" href="/recettes/communaute/{r.id}">
				{#if r.photo}
					<img class="ph-img" src={r.photo} alt="" loading="lazy" />
				{:else}
					<div class="ph" aria-hidden="true"><ChefHat size={32} strokeWidth={1.5} /></div>
				{/if}
				<div class="body">
					<h3>{r.title}</h3>
					<div class="row small">
						<span class="badge badge-neutral">{r.servings} pers.</span>
						<span class="muted">{r.ingredientCount} ingrédients</span>
					</div>
					<span class="small muted">par {r.author}{r.mine ? ' (votre famille)' : ''}</span>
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
	.grid {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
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
	.ph-img {
		width: 100%;
		height: 140px;
		object-fit: cover;
		display: block;
	}
	.ph {
		width: 100%;
		height: 96px;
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
</style>
