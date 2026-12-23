<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatQuantity, round } from '$lib/units';
	import Copy from '@lucide/svelte/icons/copy';
	import Globe from '@lucide/svelte/icons/globe';
	import TagList from '$lib/components/TagList.svelte';

	let { data, form } = $props();
	const r = $derived(data.recipe);
	let busy = $state(false);
	let confirmModerate = $state(false);
	const fmt = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
</script>

<svelte:head><title>{r.title} · Recettes de la communauté · FrigoMalin</title></svelte:head>

<article class="stack page">
	<a class="small" href="/recettes/communaute">← Recettes de la communauté</a>
	<h1>{r.title}</h1>
	<p class="muted small row"><Globe size={14} /> Partagée par {r.author}{data.mine ? ' (votre famille)' : ''} le {fmt(r.sharedAt)}</p>
	<TagList tags={r.tags} />

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	<div class="row">
		{#if data.mine}
			<a class="btn btn-primary" href="/recettes/{r.id}">Ouvrir dans mon carnet</a>
		{:else if data.copyId}
			<a class="btn btn-primary" href="/recettes/{data.copyId}">Déjà dans mon carnet : l'ouvrir</a>
		{:else}
			<form
				method="POST"
				action="?/copier"
				use:enhance={() => {
					busy = true;
					return async ({ update }) => {
						busy = false;
						await update();
					};
				}}
			>
				<button class="btn btn-primary" disabled={busy}><Copy size={18} /> Copier dans mon carnet</button>
			</form>
		{/if}
	</div>

	{#if r.photo}
		<figure class="hero-fig">
			<img class="hero" src={r.photo} alt="Photo de {r.title}" />
			{#if r.photoCredit}<figcaption class="small muted">{r.photoCredit}</figcaption>{/if}
		</figure>
	{/if}

	<div class="layout">
		<section class="card stack">
			<h2>Ingrédients <span class="muted small">pour {r.servings} pers.</span></h2>
			<ul class="ings">
				{#each r.ingredients as ing, i (i)}
					<li>
						<span class="num qty">{ing.quantity != null ? formatQuantity(round(ing.quantity), ing.unit) : ''}</span>
						<span>{ing.name}</span>
					</li>
				{/each}
			</ul>
		</section>
		<section class="card stack">
			<h2>Préparation</h2>
			{#if r.steps.length}
				<ol class="steps">
					{#each r.steps as step, i (i)}<li>{step}</li>{/each}
				</ol>
			{:else}
				<p class="muted">Pas d'étapes saisies.</p>
			{/if}
		</section>
	</div>

	{#if data.canModerate && !data.mine}
		<div>
			{#if confirmModerate}
				<form method="POST" action="?/moderer" class="row">
					<span class="small">Retirer cette recette de la communauté ? Elle reste dans le carnet de sa famille.</span>
					<button class="btn btn-sm btn-danger">Oui, retirer</button>
					<button type="button" class="btn btn-sm" onclick={() => (confirmModerate = false)}>Annuler</button>
				</form>
			{:else}
				<button class="btn btn-sm btn-ghost btn-danger" onclick={() => (confirmModerate = true)}>Superutilisateur : retirer de la communauté</button>
			{/if}
		</div>
	{/if}
</article>

<style>
	.page {
		max-width: 960px;
		margin: 0 auto;
	}
	.hero-fig {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.hero {
		width: 100%;
		max-height: 360px;
		object-fit: cover;
		border-radius: var(--radius-card);
	}
	.layout {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: 1fr;
	}
	@media (min-width: 800px) {
		.layout {
			grid-template-columns: 2fr 3fr;
			align-items: start;
		}
	}
	.ings {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.ings li {
		display: flex;
		gap: 0.5rem;
	}
	.qty {
		min-width: 4.5rem;
		font-weight: 600;
	}
	.steps {
		margin: 0;
		padding-left: 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
</style>
