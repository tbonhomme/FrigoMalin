<script lang="ts">
	import RecipeEditor from '$lib/components/RecipeEditor.svelte';
	import type { RecipeInput } from '$lib/recipe-types';
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';

	let recipe = $state<RecipeInput>({
		title: '',
		servings: 4,
		ingredients: [{ name: '', quantity: null, unit: 'piece' }],
		steps: [],
		source: 'manuel',
		photoKey: null
	});

	let scanning = $state(false);
	let scanError = $state<string | null>(null);
	let scanOk = $state(false);
	let preview = $state<string | null>(null);

	/** Réduit la photo (1600 px max, JPEG) : envoi plus rapide et meilleure lecture par l'IA */
	async function downscale(file: File): Promise<Blob> {
		const bitmap = await createImageBitmap(file).catch(() => null);
		if (!bitmap) return file;
		const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement('canvas');
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.85));
	}

	async function onMagazine(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		scanning = true;
		scanError = null;
		scanOk = false;
		if (preview) URL.revokeObjectURL(preview);
		preview = URL.createObjectURL(file);
		try {
			const body = new FormData();
			body.append('photo', await downscale(file), 'magazine.jpg');
			const res = await fetch('/api/recettes/extraire', { method: 'POST', body });
			const data = (await res.json().catch(() => ({}))) as { recipe?: RecipeInput; photoKey?: string; message?: string };
			if (data.photoKey) recipe.photoKey = data.photoKey;
			recipe.source = 'magazine';
			if (!res.ok || !data.recipe) throw new Error(data.message ?? 'Extraction impossible');
			recipe = { ...data.recipe, source: 'magazine', photoKey: data.photoKey ?? null };
			scanOk = true;
		} catch (err) {
			scanError = err instanceof Error ? err.message : 'Extraction impossible';
		} finally {
			scanning = false;
		}
	}
</script>

<svelte:head><title>Nouvelle recette · FrigoMalin</title></svelte:head>

<div class="stack page">
	<div class="spread">
		<h1>Nouvelle recette</h1>
		<a class="btn btn-sm" href="/recettes">Annuler</a>
	</div>

	<section class="card stack scan">
		<div class="row">
			{#if preview}<img class="thumb" src={preview} alt="Page de magazine" />{/if}
			<div>
				<h2>Numériser une page de magazine</h2>
				<p class="muted small">Prenez la recette en photo : titre, ingrédients et étapes seront remplis automatiquement. Relisez avant d'enregistrer.</p>
			</div>
		</div>
		<label class="btn btn-accent" aria-disabled={scanning}>
			{#if scanning}<Sparkles size={18} /> Lecture de la recette…{:else}<Camera size={18} strokeWidth={2} /> Photographier ou importer une page{/if}
			<input class="sr-only" type="file" accept="image/*" capture="environment" onchange={onMagazine} disabled={scanning} />
		</label>
		{#if scanOk}<p class="alert alert-ok" role="status">Recette extraite ✓ Vérifiez les quantités puis enregistrez.</p>{/if}
		{#if scanError}<p class="alert" role="alert">{scanError}</p>{/if}
	</section>

	<section class="card">
		<RecipeEditor bind:recipe action="" />
	</section>
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
	.scan {
		background: var(--accent-soft);
		border-color: transparent;
	}
	.scan .btn {
		flex-direction: row;
	}
</style>
