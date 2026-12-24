<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import StockForm from '$lib/components/StockForm.svelte';
	import PriceCompare from '$lib/components/PriceCompare.svelte';
	import NutriScore from '$lib/components/NutriScore.svelte';
	import type { NutrientLevels, Nutriscore } from '$lib/nutrition';
	import { decode, preloadScanner } from '$lib/scanner';
	import ScanBarcode from '@lucide/svelte/icons/scan-barcode';
	import Camera from '@lucide/svelte/icons/camera';

	interface Product {
		barcode: string;
		found: boolean;
		name: string | null;
		quantity: number | null;
		unit: string | null;
		quantityText: string | null;
		imageUrl: string | null;
		nutriscore?: Nutriscore | null;
		nova?: number | null;
		nutrientLevels?: NutrientLevels;
	}

	let video = $state<HTMLVideoElement>();
	let canvas: HTMLCanvasElement;
	let stream: MediaStream | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;

	let status = $state<'idle' | 'starting' | 'scanning' | 'looking' | 'result' | 'error'>('idle');
	let message = $state<string | null>(null);
	let toast = $state<string | null>(null);
	let manualCode = $state('');
	let product = $state<Product | null>(null);
	/** Prix relevé le moins cher et récent, proposé comme prix payé */
	let suggestedPrice = $state<{ amount: number; label: string } | null>(null);
	let zone = $state('frigo');
	/** Zone choisie à la main avant de scanner : elle prime sur la zone proposée */
	let zoneChosen = $state(false);
	/** « prix » : comparer les prix en magasin sans ajouter au stock */
	let mode = $state<'stock' | 'prix'>(page.url.searchParams.get('mode') === 'prix' ? 'prix' : 'stock');

	onMount(() => {
		preloadScanner();
		canvas = document.createElement('canvas');
		void start();
		return stop;
	});

	async function start() {
		product = null;
		message = null;
		if (!navigator.mediaDevices?.getUserMedia) {
			status = 'error';
			message = "La caméra n'est pas accessible sur cet appareil. Saisissez le code ou prenez une photo du code-barres.";
			return;
		}
		status = 'starting';
		try {
			stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
				audio: false
			});
			video!.srcObject = stream;
			await video!.play();
			status = 'scanning';
			tick();
		} catch {
			status = 'error';
			message = "Accès à la caméra refusé. Autorisez-le dans le navigateur, ou saisissez le code à la main.";
		}
	}

	function stop() {
		if (timer) clearTimeout(timer);
		timer = null;
		stream?.getTracks().forEach((t) => t.stop());
		stream = null;
	}

	async function tick() {
		if (status !== 'scanning' || !video || video.readyState < 2) {
			if (status === 'scanning') timer = setTimeout(tick, 200);
			return;
		}
		// Zone centrale uniquement : plus rapide et plus fiable sur mobile
		const w = video.videoWidth;
		const h = video.videoHeight;
		const cw = Math.round(w * 0.8);
		const ch = Math.round(h * 0.5);
		canvas.width = cw;
		canvas.height = ch;
		const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
		ctx.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
		try {
			const code = await decode(ctx.getImageData(0, 0, cw, ch));
			if (code) {
				navigator.vibrate?.(80);
				stop();
				await lookup(code);
				return;
			}
		} catch (e) {
			console.error(e);
		}
		timer = setTimeout(tick, 250);
	}

	async function lookup(code: string) {
		suggestedPrice = null;
		status = 'looking';
		message = null;
		try {
			const res = await fetch(`/api/produit/${encodeURIComponent(code)}`);
			if (!res.ok) {
				const body = (await res.json().catch(() => null)) as { message?: string } | null;
				throw new Error(body?.message ?? 'Recherche impossible');
			}
			product = await res.json();
		} catch (e) {
			message = e instanceof Error ? e.message : 'Recherche impossible';
			product = { barcode: code, found: false, name: null, quantity: null, unit: null, quantityText: null, imageUrl: null };
		}
		status = 'result';
	}

	async function fromPhoto(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		stop();
		status = 'looking';
		const code = await decode(file).catch(() => null);
		if (code) await lookup(code);
		else {
			status = 'error';
			message = 'Aucun code-barres lisible sur cette photo. Essayez de plus près, bien à plat.';
		}
	}

	function submitManual(e: SubmitEvent) {
		e.preventDefault();
		const code = manualCode.replace(/\D/g, '');
		if (code.length < 8) {
			message = 'Un code-barres alimentaire comporte 8 à 13 chiffres.';
			return;
		}
		stop();
		void lookup(code);
	}

	function saved(msg: string) {
		toast = msg;
		setTimeout(() => (toast = null), 3000);
		manualCode = '';
		void start();
	}
</script>

<svelte:head><title>{mode === 'prix' ? 'En magasin' : 'Scanner un produit'} · FrigoMalin</title></svelte:head>

<div class="stack page">
	<div class="spread">
		<h1>{mode === 'prix' ? 'En magasin' : 'Scanner un produit'}</h1>
		<a class="btn btn-sm" href="/stock">Retour au stock</a>
	</div>

	<div class="modes" role="tablist" aria-label="Que faire du produit scanné ?">
		<button type="button" role="tab" aria-selected={mode === 'stock'} class:on={mode === 'stock'} onclick={() => (mode = 'stock')}
			>Ajouter au stock</button
		>
		<button type="button" role="tab" aria-selected={mode === 'prix'} class:on={mode === 'prix'} onclick={() => (mode = 'prix')}
			>En magasin</button
		>
	</div>

	{#if toast}<p class="alert alert-ok" role="status">{toast}</p>{/if}

	{#if mode === 'stock'}
		<label class="zone-pick">
			Ranger dans
			<select bind:value={zone} onchange={() => (zoneChosen = true)}>
				<option value="frigo">Frigo</option>
				<option value="congelateur">Congélateur</option>
				<option value="sec">Stock sec</option>
			</select>
		</label>
	{:else}
		<p class="muted small">Scannez un produit en rayon : FrigoMalin affiche son Nutri-Score (de A à E) et son prix chez E.Leclerc, Carrefour, Intermarché, Hyper U, Lidl et Aldi.</p>
	{/if}

	{#if status !== 'result'}
		<div class="viewer card" class:hidden={status === 'error'}>
			<!-- svelte-ignore a11y_media_has_caption -->
			<video bind:this={video} playsinline muted></video>
			<div class="frame" aria-hidden="true"></div>
			<p class="hint">
				{#if status === 'starting'}Ouverture de la caméra…
				{:else if status === 'looking'}Recherche du produit…
				{:else}Placez le code-barres dans le cadre{/if}
			</p>
		</div>
	{/if}

	{#if message}<p class="alert" role="alert">{message}</p>{/if}

	{#if status === 'result' && product}
		<section class="card stack">
			{#if product.found}
				<div class="row">
					{#if product.imageUrl}<img class="product-img" src={product.imageUrl} alt="" />{/if}
					<div>
						<span class="badge">Produit reconnu</span>
						<h2>{product.name}</h2>
						<p class="muted small">Code {product.barcode}{product.quantityText ? ` · ${product.quantityText}` : ''}</p>
					</div>
				</div>
			{:else}
				<span class="badge badge-accent">Produit inconnu d'Open Food Facts</span>
				<p class="muted small">Code {product.barcode}. Complétez la fiche à la main.</p>
			{/if}
			{#if product.found}
				<NutriScore grade={product.nutriscore ?? null} nova={product.nova} levels={product.nutrientLevels} />
			{/if}
			{#key product.barcode}
				<PriceCompare
					barcode={product.barcode}
					onprices={(d) => {
						const best = d.prices.find((p) => p.cheapest && !p.stale) ?? d.prices.find((p) => !p.stale);
						suggestedPrice = best ? { amount: best.price, label: best.label } : null;
					}}
				/>
			{/key}
			{#if mode === 'prix'}
				<button class="btn" onclick={() => (mode = 'stock')}>Ajouter ce produit au stock</button>
			{:else}
				{#key product.barcode}
					<StockForm
						name={product.name ?? ''}
						quantity={product.unit === 'piece' ? 1 : (product.quantity ?? 1)}
						unit={product.unit === 'piece' ? 'piece' : (product.unit ?? 'piece')}
						{zone}
						autoZone={!zoneChosen}
						barcode={product.barcode}
						photoUrl={product.imageUrl}
						{suggestedPrice}
						onsaved={saved}
					/>
				{/key}
			{/if}
			<button class="btn btn-ghost" onclick={start}><ScanBarcode size={18} /> Scanner un autre produit</button>
		</section>
	{:else}
		<div class="grid">
			<form class="card stack" onsubmit={submitManual}>
				<label>Saisir le code-barres <input inputmode="numeric" pattern="[0-9 ]*" bind:value={manualCode} placeholder="3017620422003" /></label>
				<button class="btn">Rechercher</button>
			</form>
			<div class="card stack">
				<p class="small muted">La caméra n'arrive pas à lire ? Prenez le code-barres en photo ou choisissez une image de la galerie.</p>
				<label class="btn">
					<Camera size={18} strokeWidth={1.75} /> Photo ou image du code-barres
					<input class="sr-only" type="file" accept="image/*" onchange={fromPhoto} />
				</label>
			</div>
		</div>
		<p class="small muted">
			Pas de code-barres (fruits, légumes, vrac) ? <a href="/stock">Ajoutez l'article à la main</a>.
		</p>
	{/if}
</div>

<style>
	.page {
		max-width: 640px;
		margin: 0 auto;
	}
	.modes {
		display: inline-flex;
		align-self: flex-start;
		background: var(--bg-card);
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		padding: 3px;
	}
	.modes button {
		border: 0;
		background: none;
		font: inherit;
		font-size: 0.9rem;
		padding: 0.45rem 1rem;
		border-radius: 999px;
		color: var(--text-muted);
		min-height: 40px;
		cursor: pointer;
	}
	.modes button.on {
		background: var(--primary);
		color: #fff;
		font-weight: 600;
	}
	.zone-pick {
		flex-direction: row;
		align-items: center;
		gap: 0.75rem;
	}
	.zone-pick select {
		max-width: 220px;
	}
	.viewer {
		position: relative;
		padding: 0;
		overflow: hidden;
		background: #000;
		aspect-ratio: 4 / 3;
	}
	.viewer.hidden {
		display: none;
	}
	video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.frame {
		position: absolute;
		inset: 25% 10%;
		border: 3px solid var(--accent);
		border-radius: 14px;
		box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.35);
	}
	.hint {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.5rem;
		margin: 0;
		text-align: center;
		color: #fff;
		font-weight: 500;
		text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
	}
	.product-img {
		width: 72px;
		height: 72px;
		object-fit: contain;
		background: #fff;
		border-radius: 12px;
		border: 1px solid var(--border-subtle);
	}
</style>
