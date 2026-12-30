<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatQuantity, round, UNIT_CHOICES } from '$lib/units';
	import { euro, findPrice, formatUnitPrice, recipeCost } from '$lib/pricing';
	import Euro from '@lucide/svelte/icons/euro';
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

	// Coût estimé d'après les prix saisis par la famille
	const cost = $derived(recipeCost(r.ingredients, data.prices, factor));
	const perServing = $derived(servings > 0 ? cost.total / servings : null);
	/** Unité de saisie proposée pour le prix : celle de la recette, en kg / L au-delà de 1000 */
	const entryUnit = (q: number, u: string) =>
		u === 'g' && q >= 1000 ? { q: q / 1000, u: 'kg' } : u === 'ml' && q >= 1000 ? { q: q / 1000, u: 'l' } : { q, u };
	const priceable = $derived(
		r.ingredients
			.filter((i) => i.quantity != null && i.quantity > 0)
			.map((i) => ({ ...i, known: findPrice(data.prices, i.nameKey, i.unit), entry: entryUnit(i.quantity!, i.unit) }))
	);
	let editPrices = $state(false);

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
				<div class="servings" role="group" aria-label="Nombre de personnes">
					<button type="button" class="btn btn-icon" aria-label="Une personne de moins" disabled={servings <= 1} onclick={() => (servings = Math.max(1, (servings || r.servings) - 1))}>−</button>
					<input type="number" min="1" max="30" bind:value={servings} aria-label="Nombre de personnes" />
					<button type="button" class="btn btn-icon" aria-label="Une personne de plus" disabled={servings >= 30} onclick={() => (servings = Math.min(30, (servings || r.servings) + 1))}>+</button>
					<span>pers.</span>
				</div>
			</div>
			{#if servings && servings !== r.servings}
				<p class="small scaled" role="status">
					Quantités pour <strong>{servings} personne{servings > 1 ? 's' : ''}</strong> (recette prévue pour {r.servings}).
					<button type="button" class="reset" onclick={() => (servings = r.servings)}>Revenir à {r.servings}</button>
				</p>
			{/if}
			<ul class="ings">
				{#each r.ingredients as ing, i (i)}
					<li>
						<span class="dot {ing.inStock ? 'dot-fresh' : 'dot-soon'}" title={ing.inStock ? 'En stock' : 'À acheter'}></span>
						<span class="num qty">{ing.quantity != null ? formatQuantity(round(ing.quantity * factor), ing.unit) : ''}</span>
						<span class="ing-name">{ing.name}</span>
						{#if cost.lines[i] != null}<span class="num muted small line-cost">{euro(cost.lines[i]!)}</span>{/if}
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
			<div class="cost stack" aria-live="polite">
				{#if cost.priced}
					<p class="cost-total">
						<Euro size={16} /> Coût estimé : <strong>{euro(cost.total)}</strong>
						{#if perServing}<span class="muted small">soit {euro(perServing)} par personne</span>{/if}
					</p>
					{#if cost.unpriced}<p class="small muted">{cost.unpriced} ingrédient{cost.unpriced > 1 ? 's' : ''} sans prix, non compté{cost.unpriced > 1 ? 's' : ''}.</p>{/if}
				{:else if priceable.length}
					<p class="small muted"><Euro size={14} /> Indiquez le prix de vos articles pour connaître le coût de la recette.</p>
				{/if}
				{#if priceable.length}
					<button type="button" class="link small" aria-expanded={editPrices} onclick={() => (editPrices = !editPrices)}>
						{editPrices ? 'Fermer' : cost.priced ? 'Modifier les prix' : 'Indiquer les prix'}
					</button>
				{/if}
				{#if editPrices}
					<ul class="price-list">
						{#each priceable as ing (ing.nameKey + ing.unit)}
							<li>
								<div class="spread">
									<strong>{ing.name}</strong>
									<span class="small muted">{ing.known ? formatUnitPrice(ing.known) : 'pas de prix'}</span>
								</div>
								<form method="POST" action="?/prix" use:enhance={() => async ({ update }) => update({ reset: false })} class="price-form">
									<input type="hidden" name="name" value={ing.known?.name ?? ing.name} />
									<input name="price" type="number" inputmode="decimal" step="0.01" min="0" required placeholder="Prix" aria-label="Prix payé pour {ing.name}" />
									<span>€ pour</span>
									<input name="quantity" type="number" inputmode="decimal" step="any" min="0" required value={ing.entry.q} aria-label="Quantité" />
									<select name="unit" aria-label="Unité">
										{#each UNIT_CHOICES.filter((u) => (ing.unit === 'g' ? ['g', 'kg'] : ing.unit === 'ml' ? ['ml', 'cl', 'l'] : ['piece']).includes(u.value)) as u (u.value)}
											<option value={u.value} selected={u.value === ing.entry.u}>{u.label}</option>
										{/each}
									</select>
									<button class="btn btn-sm">OK</button>
								</form>
							</li>
						{/each}
					</ul>
					<p class="small muted">Exemple : 1,20 € pour 1 kg de farine. Vous pouvez aussi saisir le prix en ajoutant un article au stock.</p>
				{/if}
			</div>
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
	.ing-name {
		flex: 1;
	}
	.line-cost {
		white-space: nowrap;
	}
	.cost {
		border-top: 1px solid var(--border-subtle);
		padding-top: 0.75rem;
		gap: 0.4rem;
	}
	.cost p {
		margin: 0;
	}
	.cost-total {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.link {
		align-self: flex-start;
		background: none;
		border: none;
		padding: 0;
		color: var(--primary-text);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}
	.price-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.price-form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.3rem;
	}
	.price-form input {
		width: 5.5rem;
	}
	.price-form select {
		width: auto;
	}
	.servings {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 400;
	}
	.servings input {
		width: 56px;
		text-align: center;
	}
	.scaled {
		margin: 0;
		color: var(--primary-text);
	}
	.reset {
		background: none;
		border: none;
		padding: 0;
		font: inherit;
		color: var(--primary-text);
		text-decoration: underline;
		cursor: pointer;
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
