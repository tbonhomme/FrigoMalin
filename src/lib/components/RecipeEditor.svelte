<script lang="ts">
	import { enhance } from '$app/forms';
	import { RECIPE_UNITS, type RecipeInput } from '$lib/recipe-types';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import TagPicker from './TagPicker.svelte';
	import RecipePhoto from './RecipePhoto.svelte';

	interface Props {
		recipe: RecipeInput;
		action: string;
		submitLabel?: string;
		photoPending?: boolean;
	}
	let { recipe = $bindable(), action, submitLabel = 'Enregistrer la recette', photoPending = false }: Props = $props();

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
		bind:photoKey={recipe.photoKey}
		title={recipe.title}
		ingredients={recipe.ingredients.map((i) => i.name).filter(Boolean)}
		pending={photoPending}
	/>

	<TagPicker bind:tags={recipe.tags} />

	<fieldset class="stack">
		<legend><h2>Ingrédients</h2></legend>
		{#each recipe.ingredients as ing, i (i)}
			<div class="ing">
				<input aria-label="Ingrédient {i + 1}" placeholder="Ingrédient" bind:value={ing.name} />
				<input aria-label="Quantité" type="number" step="any" min="0" inputmode="decimal" placeholder="Qté" bind:value={ing.quantity} />
				<select aria-label="Unité" bind:value={ing.unit}>
					{#each RECIPE_UNITS as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
					{#if !unitValues.includes(ing.unit)}<option value={ing.unit}>{ing.unit}</option>{/if}
				</select>
				<button type="button" class="btn btn-icon btn-ghost" aria-label="Retirer l'ingrédient" onclick={() => removeIngredient(i)}><X size={16} /></button>
			</div>
		{/each}
		<button type="button" class="btn btn-sm" onclick={addIngredient}><Plus size={16} /> Ajouter un ingrédient</button>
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
	label h2 {
		margin: 0;
	}
</style>
