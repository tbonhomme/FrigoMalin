<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { compressImage, photoSrc, uploadPhoto } from '$lib/image';

	interface Props {
		photoKey?: string | null;
		title: string;
		ingredients: string[];
		/** Étapes : aident l'IA à imaginer le plat fini */
		steps?: string[];
		/** Photo en cours d'envoi depuis la page parente (numérisation) */
		pending?: boolean;
	}
	let { photoKey = $bindable(null), title, ingredients, steps = [], pending = false }: Props = $props();

	let busy = $state<null | 'upload' | 'ia'>(null);
	let error = $state<string | null>(null);
	const src = $derived(photoSrc(photoKey));

	async function onFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		busy = 'upload';
		error = null;
		try {
			photoKey = await uploadPhoto(await compressImage(file), 'recettes');
		} catch (err) {
			error = err instanceof Error ? err.message : "La photo n'a pas pu être enregistrée";
		} finally {
			busy = null;
		}
	}

	async function generate() {
		busy = 'ia';
		error = null;
		try {
			const res = await fetch('/api/recettes/photo-ia', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ title, ingredients, steps })
			});
			const data = (await res.json().catch(() => ({}))) as { key?: string; message?: string };
			if (!res.ok || !data.key) throw new Error(data.message ?? "L'image n'a pas pu être générée");
			photoKey = data.key;
		} catch (err) {
			error = err instanceof Error ? err.message : "L'image n'a pas pu être générée";
		} finally {
			busy = null;
		}
	}
</script>

<section class="stack photo-field" aria-label="Photo de la recette">
	<h2>Photo</h2>
	<div class="row wrap">
		<div class="frame" class:empty={!src}>
			{#if busy === 'ia'}
				<span class="shimmer" aria-hidden="true"></span>
				<span class="small">L'IA dessine…</span>
			{:else if busy === 'upload' || pending}
				<span class="shimmer" aria-hidden="true"></span>
				<span class="small">Envoi…</span>
			{:else if src}
				<img {src} alt="Photo de {title || 'la recette'}" />
			{:else}
				<Camera size={28} strokeWidth={1.5} />
			{/if}
		</div>
		<div class="stack actions">
			<label class="btn btn-sm" aria-disabled={!!busy}>
				<Camera size={16} /> {src ? 'Changer la photo' : 'Ajouter une photo'}
				<input class="sr-only" type="file" accept="image/*" onchange={onFile} disabled={!!busy} />
			</label>
			<button type="button" class="btn btn-sm" onclick={generate} disabled={!!busy || !title.trim()}>
				<Sparkles size={16} /> Générer avec l'IA
			</button>
			{#if src}
				<button type="button" class="btn btn-sm btn-ghost" onclick={() => (photoKey = null)} disabled={!!busy}>
					<Trash2 size={16} /> Retirer
				</button>
			{/if}
		</div>
	</div>
	{#if !title.trim()}<p class="small muted">Saisissez un titre pour pouvoir générer une image.</p>{/if}
	{#if error}<p class="alert" role="alert">{error}</p>{/if}
</section>

<style>
	.photo-field h2 {
		margin: 0;
	}
	.wrap {
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.75rem;
	}
	.frame {
		position: relative;
		width: 160px;
		aspect-ratio: 4 / 3;
		border-radius: var(--radius-btn);
		overflow: hidden;
		display: grid;
		place-items: center;
		background: var(--primary-soft);
		color: var(--primary);
	}
	.frame img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.shimmer {
		position: absolute;
		inset: 0;
		background: linear-gradient(100deg, transparent 20%, rgba(255, 255, 255, 0.6) 50%, transparent 80%);
		background-size: 200% 100%;
		animation: shimmer 1.2s linear infinite;
	}
	@keyframes shimmer {
		from {
			background-position: 200% 0;
		}
		to {
			background-position: -200% 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.shimmer {
			animation: none;
		}
	}
	.actions {
		gap: 0.4rem;
	}
	.actions .btn {
		justify-content: flex-start;
	}
</style>
