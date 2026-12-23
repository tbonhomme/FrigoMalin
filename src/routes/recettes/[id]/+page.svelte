<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatQuantity, round } from '$lib/units';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import Check from '@lucide/svelte/icons/check';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import ShareRecipe from '$lib/components/ShareRecipe.svelte';
	import TagList from '$lib/components/TagList.svelte';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Globe from '@lucide/svelte/icons/globe';
	import { siteName } from '$lib/recipe-url';

	let { data, form } = $props();
	const r = $derived(data.recipe);

	let servings = $state(0);
	$effect.pre(() => {
		if (!servings) servings = data.recipe.servings;
	});
	const factor = $derived(servings > 0 ? servings / r.servings : 1);
	const missingCount = $derived(r.ingredients.filter((i) => !i.inStock).length);
	let confirmDelete = $state(false);

	const shareData = $derived({
		title: r.title,
		servings: servings || r.servings,
		steps: r.steps,
		ingredients: r.ingredients.map((i) => ({ label: [i.quantity != null ? formatQuantity(round(i.quantity * factor), i.unit) : '', i.name].filter(Boolean).join(' ') }))
	});
</script>

<svelte:head><title>{r.title} · FrigoMalin</title></svelte:head>

<article class="stack page">
	<a class="small" href="/recettes">← Carnet de recettes</a>
	<div class="spread">
		<h1>{r.title}</h1>
		<div class="row">
			<ShareRecipe recipe={shareData} recipeId={r.id} />
			<a class="btn btn-sm" href="/recettes/{r.id}/modifier">Modifier</a>
		</div>
	</div>

	<TagList tags={r.tags} />

	{#if r.photo}
		<figure class="hero-fig">
			<img class="hero" src={r.photo} alt="Photo de {r.title}" />
			{#if r.photoCredit}<figcaption class="small muted">{r.photoCredit}</figcaption>{/if}
		</figure>
	{/if}

	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	<div class="layout">
		<section class="card stack">
			<div class="spread">
				<h2>Ingrédients</h2>
				<label class="servings">
					<input type="number" min="1" max="30" bind:value={servings} aria-label="Nombre de personnes" /> pers.
				</label>
			</div>
			<ul class="ings">
				{#each r.ingredients as ing, i (i)}
					<li>
						<span class="dot {ing.inStock ? 'dot-fresh' : 'dot-soon'}" title={ing.inStock ? 'En stock' : 'À acheter'}></span>
						<span class="num qty">{ing.quantity != null ? formatQuantity(round(ing.quantity * factor), ing.unit) : ''}</span>
						<span>{ing.name}</span>
					</li>
				{/each}
			</ul>
			<p class="small muted">
				{#if missingCount}<span class="dot dot-soon"></span> {missingCount} ingrédient(s) à acheter{:else}<Check size={14} /> Tout est en stock{/if}
			</p>
			{#if missingCount}
				<form method="POST" action="?/courses" use:enhance>
					<input type="hidden" name="servings" value={servings} />
					<button class="btn btn-sm"><ShoppingCart size={16} /> Ajouter les manquants aux courses</button>
				</form>
			{/if}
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
			{#if r.sourceUrl}
				<p class="small muted">
					Recette d'origine :
					<a href={r.sourceUrl} target="_blank" rel="noopener noreferrer nofollow">{siteName(r.sourceUrl)} <ExternalLink size={13} /></a>
				</p>
			{/if}
		</section>
	</div>

	<section class="card stack">
		<h2 class="row"><CalendarDays size={20} strokeWidth={1.75} /> Planifier ce repas</h2>
		<form method="POST" action="?/planifier" class="form-grid">
			<input type="hidden" name="servings" value={servings} />
			<label>Jour <input type="date" name="date" value={data.today} required /></label>
			<label>
				Créneau
				<select name="slot"><option value="midi">Midi</option><option value="soir" selected>Soir</option></select>
			</label>
			<button class="btn btn-primary plan-btn">Ajouter à l'agenda</button>
		</form>
	</section>

	<section class="card stack community">
		<h2 class="row"><Globe size={20} strokeWidth={1.75} /> Recettes de la communauté</h2>
		{#if r.community.shared}
			<p class="small">
				<strong>Partagée avec la communauté.</strong> Toutes les familles FrigoMalin peuvent la voir et la copier dans leur
				carnet, avec votre prénom. Vos modifications sont visibles aussitôt.
				{#if r.community.hasPhoto && !r.community.photoShown}La photo n'est pas montrée : seules vos propres photos, les photos libres
					de droits et les images créées par l'IA peuvent l'être.{/if}
			</p>
			<div class="row">
				<a class="btn btn-sm" href="/recettes/communaute/{r.id}">Voir dans la communauté</a>
				<form method="POST" action="?/retirer" use:enhance>
					<button class="btn btn-sm btn-ghost">Retirer de la communauté</button>
				</form>
			</div>
		{:else if r.community.blocked}
			<p class="small muted">{r.community.blocked}</p>
		{:else}
			<p class="small muted">
				Pour l'instant, seule votre famille voit cette recette. Partagez-la pour que toutes les familles FrigoMalin puissent
				la voir et la copier (avec votre prénom, sans votre e-mail ni le nom de votre famille). Seules vos propres photos, les
				photos libres de droits et les images créées par l'IA sont montrées.
			</p>
			<form method="POST" action="?/communaute" class="stack" use:enhance>
				<label class="attest small">
					<input type="checkbox" name="atteste" value="oui" required />
					<span>
						J'atteste que cette recette est de moi ou de ma famille, et que sa photo est la mienne, libre de droits ou créée
						par l'IA. Elle ne vient ni d'un livre, ni d'un magazine, ni d'un site.
					</span>
				</label>
				<button class="btn btn-sm btn-primary share-btn"><Globe size={16} /> Partager avec la communauté</button>
			</form>
		{/if}
	</section>

	<div>
		{#if confirmDelete}
			<form method="POST" action="?/supprimer" class="row">
				<span>Supprimer définitivement cette recette ?</span>
				<button class="btn btn-sm btn-danger">Oui, supprimer</button>
				<button type="button" class="btn btn-sm" onclick={() => (confirmDelete = false)}>Annuler</button>
			</form>
		{:else}
			<button class="btn btn-sm btn-ghost btn-danger" onclick={() => (confirmDelete = true)}><Trash2 size={16} /> Supprimer la recette</button>
		{/if}
	</div>
</article>

<style>
	.hero-fig {
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.page {
		max-width: 960px;
		margin: 0 auto;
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
	.servings {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 400;
	}
	.servings input {
		width: 72px;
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
		align-items: center;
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
	.attest {
		flex-direction: row;
		align-items: flex-start;
		gap: 0.5rem;
		font-weight: 400;
	}
	.attest input {
		width: auto;
		margin-top: 0.2rem;
	}
	.share-btn {
		align-self: flex-start;
	}
	.plan-btn {
		align-self: end;
	}
</style>
