<script lang="ts">
	import RecipeEditor from '$lib/components/RecipeEditor.svelte';
	import type { RecipeInput } from '$lib/recipe-types';
	import Camera from '@lucide/svelte/icons/camera';
	import ScanProgress from '$lib/components/ScanProgress.svelte';
	import { onDestroy, onMount } from 'svelte';
	import { compressImage, uploadPhoto } from '$lib/image';
	import Link from '@lucide/svelte/icons/link';
	import { page } from '$app/state';
	import { findUrl, siteName } from '$lib/recipe-url';

	let { data } = $props();

	let recipe = $state<RecipeInput>({
		title: '',
		servings: 4,
		ingredients: [{ name: '', quantity: null, unit: 'piece' }],
		steps: [],
		source: 'manuel',
		tags: [],
		photoKey: null
	});
	let photoPending = $state(false);

	/** La photo du magazine devient la photo de la recette (compressée), si le stockage est actif. */
	async function keepMagazinePhoto(file: File) {
		photoPending = true;
		try {
			const key = await uploadPhoto(await compressImage(file), 'recettes', 'magazine');
			recipe.magazinePhotoKey = key;
			if (!recipe.photoKey) recipe.photoKey = key;
		} catch {
			/* stockage indisponible : la recette reste sans photo */
		} finally {
			photoPending = false;
		}
	}

	// Import depuis l'adresse d'une page web (ou partage depuis le navigateur du téléphone)
	let webUrl = $state('');
	let importing = $state(false);
	let importError = $state<string | null>(null);
	let importOk = $state<string | null>(null);

	async function importUrl(e?: SubmitEvent) {
		e?.preventDefault();
		const url = findUrl(webUrl) ?? webUrl.trim();
		if (!url || importing) return;
		importing = true;
		importError = null;
		importOk = null;
		try {
			const res = await fetch('/api/recettes/url', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ url })
			});
			const data = (await res.json().catch(() => ({}))) as {
				recipe?: RecipeInput;
				sourceUrl?: string;
				via?: 'page' | 'ia';
				message?: string;
			};
			if (!res.ok || !data.recipe) throw new Error(data.message ?? 'Import impossible');
			recipe = {
				...data.recipe,
				tags: data.recipe.tags ?? [],
				photoKey: null,
				source: 'web',
				sourceUrl: data.sourceUrl ?? url
			};
			importOk = `Recette importée depuis ${siteName(data.sourceUrl ?? url)}${data.via === 'ia' ? " (lue par l'IA)" : ''} ✓ Vérifiez les quantités, ajoutez une photo puis enregistrez.`;
		} catch (err) {
			importError = err instanceof Error && err.message !== 'Failed to fetch' ? err.message : 'Connexion impossible, vérifiez votre réseau';
		} finally {
			importing = false;
		}
	}

	// Partage d'une page vers FrigoMalin (appli installée) : l'adresse arrive dans ?url= ou ?text=
	onMount(() => {
		const shared = findUrl(page.url.searchParams.get('url')) ?? findUrl(page.url.searchParams.get('text'));
		if (shared) {
			webUrl = shared;
			importUrl();
		}
	});

	let scanning = $state(false);
	let scanError = $state<string | null>(null);
	let scanOk = $state(false);
	let preview = $state<string | null>(null);
	let progress = $state(0);
	let progressLabel = $state('');
	let timer: ReturnType<typeof setInterval> | undefined;
	let aiStarted = false;

	function stopTimer() {
		if (timer) clearInterval(timer);
		timer = undefined;
	}
	onDestroy(stopTimer);

	/** Lecture par l'IA : avancement estimé, de 30 % vers 95 % (jamais atteint). */
	function startAiEstimate() {
		if (aiStarted) return;
		aiStarted = true;
		stopTimer();
		progressLabel = "L'IA lit la recette…";
		const start = Date.now();
		timer = setInterval(() => {
			const s = (Date.now() - start) / 1000;
			progress = 30 + 65 * (1 - Math.exp(-s / 12));
			if (s > 8) progressLabel = 'Repérage des ingrédients et des étapes…';
			if (s > 25) progressLabel = 'Encore un instant, la recette est longue…';
		}, 250);
	}

	/** Envoi avec suivi réel de l'upload (0 → 30 %), puis estimation pendant la lecture. */
	function upload(body: FormData): Promise<{ status: number; data: { recipe?: RecipeInput; message?: string } }> {
		return new Promise((resolve, reject) => {
			const xhr = new XMLHttpRequest();
			xhr.open('POST', '/api/recettes/extraire');
			xhr.responseType = 'json';
			aiStarted = false;
			xhr.upload.onprogress = (ev) => {
				if (!ev.lengthComputable || aiStarted) return;
				progress = 5 + 25 * (ev.loaded / ev.total);
				if (ev.loaded >= ev.total) startAiEstimate();
			};
			xhr.upload.onload = () => startAiEstimate();
			// Certains navigateurs ne signalent pas la fin de l'envoi : on bascule quand même
			setTimeout(startAiEstimate, 2500);
			xhr.onload = () => resolve({ status: xhr.status, data: xhr.response ?? {} });
			xhr.onerror = () => reject(new Error('Connexion impossible, vérifiez votre réseau'));
			xhr.ontimeout = () => reject(new Error("L'IA a mis trop de temps à répondre, réessayez"));
			xhr.timeout = 120_000;
			xhr.send(body);
		});
	}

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
		progress = 0;
		progressLabel = 'Préparation de la photo…';
		try {
			const body = new FormData();
			body.append('photo', await downscale(file), 'magazine.jpg');
			progress = 5;
			progressLabel = 'Envoi de la photo…';
			const { status, data } = await upload(body);
			if (status >= 400 || !data.recipe) throw new Error(data.message ?? 'Extraction impossible');
			stopTimer();
			progress = 100;
			progressLabel = 'Recette lue !';
			await new Promise((r) => setTimeout(r, 400));
			recipe = { ...data.recipe, tags: data.recipe.tags ?? [], photoKey: null, source: 'magazine' };
			scanOk = true;
			keepMagazinePhoto(file);
		} catch (err) {
			scanError = err instanceof Error ? err.message : 'Extraction impossible';
		} finally {
			stopTimer();
			scanning = false;
			(e.target as HTMLInputElement).value = '';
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
			{#if preview && !scanning}<img class="thumb" src={preview} alt="Page de magazine" />{/if}
			<div>
				<h2>Numériser une page de magazine</h2>
				<p class="muted small">Prenez la recette en photo : titre, ingrédients et étapes seront remplis automatiquement. La photo est gardée, compressée, comme photo de la recette : vous pourrez la changer ou en générer une avec l'IA. Relisez avant d'enregistrer.</p>
			</div>
		</div>
		{#if scanning}
			<ScanProgress percent={progress} label={progressLabel} image={preview} />
		{:else}
			<label class="btn btn-accent">
				<Camera size={18} strokeWidth={2} /> {scanOk || scanError ? 'Lire une autre photo' : 'Prendre une photo ou choisir dans la galerie'}
				<input class="sr-only" type="file" accept="image/*" onchange={onMagazine} />
			</label>
		{/if}
		{#if scanOk}<p class="alert alert-ok" role="status">Recette extraite ✓ Vérifiez les quantités puis enregistrez.</p>{/if}
		{#if scanError}<p class="alert" role="alert">{scanError}</p>{/if}
	</section>

	<section class="card stack scan">
		<div>
			<h2>Importer depuis un site web</h2>
			<p class="muted small">Collez l'adresse d'une recette (Marmiton, 750g, un blog…) : la fiche est remplie automatiquement. Depuis le téléphone, vous pouvez aussi partager la page vers FrigoMalin. Relisez avant d'enregistrer.</p>
		</div>
		<form class="url-form" onsubmit={importUrl}>
			<input
				type="url"
				inputmode="url"
				placeholder="https://www.exemple.fr/recette…"
				aria-label="Adresse de la recette"
				bind:value={webUrl}
				required
				disabled={importing}
			/>
			<button class="btn btn-accent" disabled={importing || !webUrl.trim()}>
				<Link size={18} strokeWidth={2} /> {importing ? 'Lecture de la page…' : 'Importer'}
			</button>
		</form>
		{#if importOk}<p class="alert alert-ok" role="status">{importOk}</p>{/if}
		{#if importError}<p class="alert" role="alert">{importError}</p>{/if}
	</section>

	<section class="card">
		<RecipeEditor bind:recipe action="" {photoPending} stock={data.stock} />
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
	.url-form {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.url-form input {
		flex: 1 1 14rem;
		min-width: 0;
	}
</style>
