<script lang="ts">
	import { nameKey } from '$lib/units';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Search from '@lucide/svelte/icons/search';
	import ChefHat from '@lucide/svelte/icons/chef-hat';

	let { data } = $props();
	let query = $state('');

	const SOURCE = { manuel: 'Saisie', magazine: 'Magazine', ia: 'Idée IA' } as const;

	const list = $derived.by(() => {
		const q = nameKey(query);
		if (!q) return data.recipes;
		return data.recipes.filter((r) => nameKey(r.title).includes(q) || r.ingredientKeys.some((k) => k.includes(q)));
	});
</script>

<svelte:head><title>Carnet de recettes · FrigoMalin</title></svelte:head>

<div class="stack">
	<div class="spread">
		<h1>Carnet de recettes</h1>
		<div class="row">
			<a class="btn" href="/recettes/nouvelle"><Plus size={18} strokeWidth={1.75} /> Nouvelle recette</a>
			<a class="btn btn-accent" href="/recettes/idees"><Sparkles size={18} strokeWidth={2} /> Idées avec mon stock</a>
		</div>
	</div>

	<label class="search">
		<Search size={18} strokeWidth={1.75} />
		<span class="sr-only">Rechercher</span>
		<input type="search" placeholder="Rechercher une recette ou un ingrédient" bind:value={query} />
	</label>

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
					<img src={r.photo} alt="" loading="lazy" />
				{:else}
					<div class="ph" aria-hidden="true"><ChefHat size={32} strokeWidth={1.5} /></div>
				{/if}
				<div class="body">
					<h3>{r.title}</h3>
					<div class="row small">
						<span class="badge badge-neutral">{r.servings} pers.</span>
						<span class="badge {r.source === 'ia' ? 'badge-accent' : ''}">{SOURCE[r.source]}</span>
						<span class="muted">{r.ingredientKeys.length} ingrédients</span>
					</div>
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
	.recipe img,
	.ph {
		width: 100%;
		height: 140px;
		object-fit: cover;
	}
	.ph {
		display: grid;
		place-items: center;
		background: var(--primary-soft);
		color: var(--primary);
	}
	.body {
		padding: 0.75rem 1rem 1rem;
	}
</style>
