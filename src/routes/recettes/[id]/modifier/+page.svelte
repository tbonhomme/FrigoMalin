<script lang="ts">
	import RecipeEditor from '$lib/components/RecipeEditor.svelte';
	import type { RecipeInput } from '$lib/recipe-types';
	import { untrack } from 'svelte';

	let { data } = $props();
	// copie modifiable de la recette chargée (non réactive aux rechargements)
	let recipe = $state<RecipeInput>(untrack(() => structuredClone(data.recipe)));
</script>

<svelte:head><title>Modifier la recette · FrigoMalin</title></svelte:head>

<div class="stack page">
	<div class="spread">
		<h1>Modifier la recette</h1>
		<a class="btn btn-sm" href="/recettes/{data.id}">Annuler</a>
	</div>
	<section class="card">
		<RecipeEditor bind:recipe action="" stock={data.stock} photoCredit={data.photoCredit} />
	</section>
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
</style>
