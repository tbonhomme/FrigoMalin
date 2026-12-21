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

	let { recipe }: { recipe: ShareRecipe } = $props();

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
			const b = await renderShareCard(recipe, format, location.origin);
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

	function open() {
		dialog?.showModal();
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
		<p class="small muted">L'image est créée sur votre appareil, rien n'est enregistré sur le serveur.</p>
	</div>
</dialog>

<style>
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
