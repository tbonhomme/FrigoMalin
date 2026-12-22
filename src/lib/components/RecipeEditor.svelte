<script lang="ts">
	import { enhance } from '$app/forms';
	import { RECIPE_UNITS, type RecipeInput } from '$lib/recipe-types';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import TagPicker from './TagPicker.svelte';
	import RecipePhoto from './RecipePhoto.svelte';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import Check from '@lucide/svelte/icons/check';
	import { formatQuantity, nameKey } from '$lib/units';
	import { stockMatches, type StockPick } from '$lib/stock-pick';
	import { formatDay } from '$lib/dates';

	interface Props {
		recipe: RecipeInput;
		action: string;
		submitLabel?: string;
		photoPending?: boolean;
		/** Produits du stock du foyer, proposés comme ingrédients */
		stock?: StockPick[];
		/** Auteur et licence de la photo actuelle (photo libre) */
		photoCredit?: string | null;
	}
	let {
		recipe = $bindable(),
		action,
		submitLabel = 'Enregistrer la recette',
		photoPending = false,
		stock = [],
		photoCredit = null
	}: Props = $props();

	let pickerOpen = $state(false);
	let pickerFilter = $state('');
	const usedKeys = $derived(new Set(recipe.ingredients.map((i) => nameKey(i.name)).filter(Boolean)));
	const pickerList = $derived.by(() => {
		const q = nameKey(pickerFilter);
		return q ? stock.filter((s) => s.key.includes(q)) : stock;
	});
	const stockNames = $derived([...new Set(stock.map((s) => s.name))]);

	/** Ajoute un produit du stock comme ingrédient (dans la dernière ligne vide s'il y en a une) */
	function pickFromStock(s: StockPick) {
		if (usedKeys.has(s.key)) return;
		const ing = { name: s.name, quantity: null, unit: s.unit };
		const last = recipe.ingredients.at(-1);
		if (last && !last.name.trim()) recipe.ingredients[recipe.ingredients.length - 1] = ing;
		else recipe.ingredients = [...recipe.ingredients, ing];
	}

	/** Disponibilité d'un ingrédient dans le stock, pour l'afficher sous la ligne */
	function stockInfo(name: string): string | null {
		const key = nameKey(name);
		if (!key || !stock.length) return null;
		const found = stockMatches(stock, key);
		if (!found.length) return '';
		return found.map((s) => formatQuantity(s.quantity, s.unit) + (s.unit === 'piece' ? ` × ${s.name}` : ` de ${s.name}`)).join(', ');
	}

	let busy = $state(false);
	let error = $state<string | null>(null);
	let stepsText = $state(recipe.steps.join('\n'));

	// Synchronise le texte des étapes quand la recette est remplacée (numérisation IA)
	let lastSteps = recipe.steps;
	$effect(() => {
		if (recipe.steps !== lastSteps) {
			lastSteps = recipe.steps;
			stepsText = recipe.steps.join('\n');
		}
	});

	const unitValues = RECIPE_UNITS.map((u) => u.value);
	const payload = $derived(
		JSON.stringify({ ...recipe, steps: stepsText.split('\n').map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean) })
	);

	function addIngredient() {
		recipe.ingredients = [...recipe.ingredients, { name: '', quantity: null, unit: 'piece' }];
	}
	function removeIngredient(i: number) {
		recipe.ingredients = recipe.ingredients.filter((_, j) => j !== i);
	}
</script>

<form
	method="POST"
	{action}
	class="stack"
	use:enhance={() => {
		busy = true;
		error = null;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'failure') error = (result.data?.message as string) ?? 'Enregistrement impossible';
			else await update();
		};
	}}
>
	<input type="hidden" name="payload" value={payload} />
	{#if error}<p class="alert" role="alert">{error}</p>{/if}

	<div class="form-grid head">
		<label class="title">Titre <input bind:value={recipe.title} required maxlength="200" placeholder="Gratin de courgettes" /></label>
		<label>Personnes <input type="number" min="1" max="30" bind:value={recipe.servings} /></label>
	</div>

	<RecipePhoto
		bind:photoKey={() => recipe.photoKey ?? null, (v) => (recipe.photoKey = v)}
		bind:magazinePhotoKey={() => recipe.magazinePhotoKey ?? null, (v) => (recipe.magazinePhotoKey = v)}
		title={recipe.title}
		ingredients={recipe.ingredients.map((i) => i.name).filter(Boolean)}
		steps={stepsText.split('\n').filter((s) => s.trim())}
		pending={photoPending}
		credit={photoCredit}
	/>

	<TagPicker bind:tags={recipe.tags} />

	<fieldset class="stack">
		<legend><h2>Ingrédients</h2></legend>
		{#if stockNames.length}
			<datalist id="stock-names">
				{#each stockNames as n (n)}<option value={n}></option>{/each}
			</datalist>
		{/if}
		{#each recipe.ingredients as ing, i (i)}
			{const info = $derived(stockInfo(ing.name))}
			<div class="ing">
				<input aria-label="Ingrédient {i + 1}" placeholder="Ingrédient" list={stockNames.length ? 'stock-names' : undefined} autocomplete="off" bind:value={ing.name} />
				<input aria-label="Quantité" type="number" step="any" min="0" inputmode="decimal" placeholder="Qté" bind:value={ing.quantity} />
				<select aria-label="Unité" bind:value={ing.unit}>
					{#each RECIPE_UNITS as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
					{#if !unitValues.includes(ing.unit)}<option value={ing.unit}>{ing.unit}</option>{/if}
				</select>
				<button type="button" class="btn btn-icon btn-ghost" aria-label="Retirer l'ingrédient" onclick={() => removeIngredient(i)}><X size={16} /></button>
				{#if info}
					<span class="stock-info ok small"><Check size={12} /> En stock : {info}</span>
				{:else if info === ''}
					<span class="stock-info small muted">Pas dans le stock</span>
				{/if}
			</div>
		{/each}
		<div class="row">
			<button type="button" class="btn btn-sm" onclick={addIngredient}><Plus size={16} /> Ajouter un ingrédient</button>
			{#if stock.length}
				<button type="button" class="btn btn-sm" class:btn-primary={pickerOpen} aria-expanded={pickerOpen} onclick={() => (pickerOpen = !pickerOpen)}>
					<Refrigerator size={16} /> Piocher dans mon stock
				</button>
			{/if}
		</div>
		{#if pickerOpen}
			<div class="picker card">
				<input type="search" placeholder="Filtrer le stock…" aria-label="Filtrer le stock" bind:value={pickerFilter} />
				<p class="small muted">Touchez un produit pour l'ajouter aux ingrédients. Les dates limites les plus proches sont en tête.</p>
				<ul class="chips">
					{#each pickerList as s (s.key + s.unit)}
						{const used = $derived(usedKeys.has(s.key))}
						<li>
							<button type="button" class="chip" class:used disabled={used} onclick={() => pickFromStock(s)}>
								{#if used}<Check size={14} />{:else}<Plus size={14} />{/if}
								<span>{s.name}</span>
								<span class="chip-qty">{formatQuantity(s.quantity, s.unit)}{s.expiresOn ? ` · ${formatDay(s.expiresOn, { day: 'numeric', month: 'short' })}` : ''}</span>
							</button>
						</li>
					{:else}
						<li class="muted small">Aucun produit ne correspond.</li>
					{/each}
				</ul>
			</div>
		{/if}
		<p class="muted small">Laissez la quantité vide pour « sel, poivre » ou « selon le goût ».</p>
	</fieldset>

	<label>
		<h2>Préparation</h2>
		<span class="muted small">Une étape par ligne.</span>
		<textarea bind:value={stepsText} rows="8" placeholder="Préchauffer le four à 180 °C.&#10;Laver et couper les courgettes…"></textarea>
	</label>

	<button class="btn btn-primary" disabled={busy || photoPending}>{busy ? 'Enregistrement…' : submitLabel}</button>
</form>

<style>
	.head {
		grid-template-columns: 1fr 120px;
	}
	fieldset {
		border: none;
		padding: 0;
		margin: 0;
	}
	legend {
		padding: 0;
	}
	.ing {
		display: grid;
		grid-template-columns: 1fr 80px 120px 36px;
		gap: 0.4rem;
		align-items: center;
	}
	@media (max-width: 520px) {
		.head {
			grid-template-columns: 1fr 90px;
		}
		.ing {
			grid-template-columns: 1fr 70px 36px;
		}
		.ing select {
			grid-column: 1 / 3;
		}
	}
	.stock-info {
		grid-column: 1 / -1;
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin-top: -0.15rem;
	}
	.stock-info.ok {
		color: var(--primary-text);
	}
	.picker {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		background: var(--primary-soft);
		border-color: transparent;
	}
	.picker p {
		margin: 0;
	}
	.chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		max-height: 260px;
		overflow-y: auto;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		min-height: 36px;
		padding: 0.25rem 0.7rem;
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		background: var(--bg-card);
		font: 500 0.875rem var(--font-body);
		color: inherit;
		cursor: pointer;
	}
	.chip:hover:not(:disabled) {
		border-color: var(--primary);
	}
	.chip.used {
		opacity: 0.55;
		cursor: default;
	}
	.chip-qty {
		color: var(--text-muted);
		font-weight: 400;
		font-size: 0.8rem;
	}
	label h2 {
		margin: 0;
	}
</style>
