<script lang="ts">
	import Share2 from '@lucide/svelte/icons/share-2';
	import Download from '@lucide/svelte/icons/download';
	import Copy from '@lucide/svelte/icons/copy';
	import X from '@lucide/svelte/icons/x';
	import {
		renderShareCard,
		shareCaption,
		shareFileName,
		SHARE_FORMATS,
		type ShareFormat,
		type ShareRecipe
	} from '$lib/share-card';

	import Sparkles from '@lucide/svelte/icons/sparkles';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';

	let { recipe, recipeId }: { recipe: ShareRecipe; recipeId?: string } = $props();

	/** Photo du plat : celle du foyer, une photo libre ou une image IA (jamais la page du magazine) */
	let withImage = $state(true);
	let image = $state<string | null>(null);
	let imageCredit = $state<string | null>(null);
	let imageKind = $state<'ia' | 'perso' | 'libre' | null>(null);
	let imageBusy = $state(false);
	let imageError = $state<string | null>(null);

	async function fetchImage(regenerer = false, ia = false) {
		if (!recipeId) return;
		imageBusy = true;
		imageError = null;
		try {
			const res = await fetch(`/api/recettes/${recipeId}/image-partage`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ regenerer, ia })
			});
			const data = (await res.json().catch(() => ({}))) as {
				url?: string;
				credit?: string | null;
				kind?: 'ia' | 'perso' | 'libre';
				message?: string;
			};
			if (!res.ok || !data.url) throw new Error(data.message ?? "L'image IA n'a pas pu être créée");
			image = data.url;
			imageCredit = data.credit ?? null;
			imageKind = data.kind ?? 'ia';
		} catch (e) {
			imageError = `${e instanceof Error ? e.message : "L'image IA n'a pas pu être créée"} Le visuel est proposé sans image.`;
		} finally {
			imageBusy = false;
		}
	}

	async function toggleImage() {
		withImage = !withImage;
		if (withImage && !image) await fetchImage();
		generate();
	}

	async function newImage() {
		// Photo du foyer ou photo libre : on passe à l'image IA ; image IA : on en crée une autre
		if (imageKind === 'ia') await fetchImage(true);
		else await fetchImage(false, true);
		generate();
	}

	let dialog: HTMLDialogElement | undefined = $state();
	let format = $state<ShareFormat>('carre');
	let blob = $state<Blob | null>(null);
	let previewUrl = $state<string | null>(null);
	let busy = $state(false);
	let message = $state<string | null>(null);
	let canShareFiles = $state(false);

	async function generate() {
		busy = true;
		message = null;
		try {
			const b = await renderShareCard({ ...recipe, image: withImage ? image : null, imageCredit: withImage ? imageCredit : null }, format);
			if (previewUrl) URL.revokeObjectURL(previewUrl);
			blob = b;
			previewUrl = URL.createObjectURL(b);
			const file = new File([b], shareFileName(recipe.title, format), { type: 'image/png' });
			canShareFiles = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
		} catch (e) {
			message = e instanceof Error ? e.message : "Impossible de générer l'image";
		} finally {
			busy = false;
		}
	}

	async function open() {
		dialog?.showModal();
		if (withImage && !image && recipeId) {
			generate(); // aperçu immédiat sans image, remplacé dès que l'image IA est prête
			await fetchImage();
		}
		generate();
	}

	function close() {
		dialog?.close();
	}

	function pick(f: ShareFormat) {
		if (f === format) return;
		format = f;
		generate();
	}

	async function share() {
		if (!blob) return;
		const file = new File([blob], shareFileName(recipe.title, format), { type: 'image/png' });
		try {
			await navigator.share({ files: [file], title: recipe.title, text: shareCaption(recipe) });
		} catch (e) {
			if (e instanceof DOMException && e.name === 'AbortError') return;
			message = "Le partage n'a pas abouti. Téléchargez l'image puis publiez-la depuis votre appli.";
		}
	}

	function download() {
		if (!previewUrl) return;
		const a = document.createElement('a');
		a.href = previewUrl;
		a.download = shareFileName(recipe.title, format);
		a.click();
	}

	async function copyCaption() {
		try {
			await navigator.clipboard.writeText(shareCaption(recipe));
			message = 'Texte copié : collez-le en légende de votre publication.';
		} catch {
			message = 'Copie impossible sur cet appareil.';
		}
	}
</script>

<button class="btn btn-sm" onclick={open}><Share2 size={16} /> Partager</button>

<dialog bind:this={dialog} class="share" aria-labelledby="share-title" onclose={() => (message = null)}>
	<div class="stack">
		<div class="spread">
			<h2 id="share-title">Partager sur les réseaux</h2>
			<button class="btn btn-sm btn-ghost" onclick={close} aria-label="Fermer"><X size={18} /></button>
		</div>

		<div class="formats" role="radiogroup" aria-label="Format">
			{#each Object.entries(SHARE_FORMATS) as [key, f] (key)}
				<button
					type="button"
					role="radio"
					aria-checked={format === key}
					class="fmt"
					class:active={format === key}
					onclick={() => pick(key as ShareFormat)}
				>
					<strong>{f.label}</strong>
					<span class="small muted">{f.hint}</span>
				</button>
			{/each}
		</div>

		{#if recipeId}
			<div class="row img-tools">
				<label class="inline small">
					<input type="checkbox" checked={withImage} onchange={toggleImage} disabled={imageBusy} />
					<Sparkles size={14} /> Photo du plat
				</label>
				{#if withImage && image && !imageBusy}
					<button type="button" class="btn btn-sm btn-ghost" onclick={newImage}>
						<RefreshCw size={14} />
						{imageKind === 'ia' ? 'Autre image IA' : "Image IA à la place"}
					</button>
				{/if}
			</div>
			{#if imageBusy}<p class="small muted" role="status">Préparation de la photo du plat… (quelques secondes si l'IA la crée)</p>{/if}
			{#if imageError}<p class="small" role="alert">{imageError}</p>{/if}
		{/if}

		<div class="preview" class:story={format === 'story'}>
			{#if previewUrl}
				<img src={previewUrl} alt="Aperçu du visuel de la recette {recipe.title}" class:busy />
			{:else}
				<p class="muted">Préparation du visuel…</p>
			{/if}
		</div>

		{#if message}<p class="small" role="status">{message}</p>{/if}

		<div class="actions">
			{#if canShareFiles}
				<button class="btn btn-primary" onclick={share} disabled={busy || !blob}><Share2 size={18} /> Partager</button>
			{/if}
			<button class="btn" class:btn-primary={!canShareFiles} onclick={download} disabled={busy || !blob}>
				<Download size={18} /> Télécharger l'image
			</button>
			<button class="btn btn-ghost" onclick={copyCaption}><Copy size={18} /> Copier le texte</button>
		</div>
		<p class="small muted">
			Le visuel est assemblé sur votre appareil. Il reprend votre photo ou la photo libre choisie (avec son auteur), sinon une
			image créée par l'IA. La page du magazine n'est jamais reprise.
		</p>
	</div>
</dialog>

<style>
	.img-tools {
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.inline {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 500;
	}
	.share {
		width: min(560px, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		border: none;
		border-radius: var(--radius-card);
		background: var(--bg-card);
		color: var(--text-main);
		padding: 1.25rem;
		overflow: auto;
	}
	.share::backdrop {
		background: rgba(15, 23, 42, 0.55);
	}
	.formats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}
	.fmt {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.15rem;
		padding: 0.6rem 0.75rem;
		border: 1.5px solid var(--border-subtle);
		border-radius: var(--radius-btn);
		background: var(--bg-card);
		color: var(--text-main);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.fmt.active {
		border-color: var(--primary);
		background: var(--primary-soft);
	}
	.preview {
		display: grid;
		place-items: center;
		background: var(--bg-app);
		border-radius: var(--radius-btn);
		min-height: 200px;
		padding: 0.5rem;
	}
	.preview img {
		max-width: 100%;
		max-height: 50dvh;
		border-radius: 8px;
		box-shadow: var(--shadow);
		transition: opacity 0.15s;
	}
	.preview img.busy {
		opacity: 0.5;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
