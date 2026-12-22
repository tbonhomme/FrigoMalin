<script lang="ts">
	import Camera from '@lucide/svelte/icons/camera';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Images from '@lucide/svelte/icons/images';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import { compressImage, photoSrc, uploadPhoto } from '$lib/image';

	interface Props {
		photoKey?: string | null;
		/** Photo de la page du magazine, gardée pour pouvoir y revenir */
		magazinePhotoKey?: string | null;
		title: string;
		ingredients: string[];
		/** Étapes : aident l'IA à imaginer le plat fini */
		steps?: string[];
		/** Photo en cours d'envoi depuis la page parente (numérisation) */
		pending?: boolean;
		/** Auteur et licence de la photo libre déjà choisie */
		credit?: string | null;
	}
	let {
		photoKey = $bindable(null),
		magazinePhotoKey = $bindable(null),
		title,
		ingredients,
		steps = [],
		pending = false,
		credit: initialCredit = null
	}: Props = $props();

	let busy = $state<null | 'upload' | 'ia' | 'libre'>(null);
	const isMagazine = $derived(!!photoKey && photoKey === magazinePhotoKey);
	const magazineSrc = $derived(photoSrc(magazinePhotoKey));

	/** Photo de la page du magazine ajoutée après coup : elle devient la photo de la recette */
	async function onMagazineFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		busy = 'upload';
		error = null;
		try {
			const key = await uploadPhoto(await compressImage(file), 'recettes', 'magazine');
			magazinePhotoKey = key;
			photoKey = key;
		} catch (err) {
			error = err instanceof Error ? err.message : "La photo n'a pas pu être enregistrée";
		} finally {
			busy = null;
		}
	}
	let credit = $state<string | null>(null);
	let creditKey = $state<string | null>(null);
	$effect.pre(() => {
		// Le crédit reçu de la page vaut pour la photo d'origine seulement
		if (creditKey === null && initialCredit) {
			credit = initialCredit;
			creditKey = photoKey;
		}
	});
	const shownCredit = $derived(photoKey && photoKey === creditKey ? credit : null);

	// Recherche de photos libres de droits (Wikimedia Commons)
	interface FreePhoto {
		file: string;
		thumb: string;
		author: string;
		license: string;
		page: string;
	}
	let searchOpen = $state(false);
	let query = $state('');
	let searching = $state(false);
	let results = $state<FreePhoto[] | null>(null);

	function openSearch() {
		searchOpen = true;
		if (!query) query = title.trim();
		if (query && results === null) search();
	}

	async function search(e?: Event) {
		e?.preventDefault();
		if (query.trim().length < 2) return;
		searching = true;
		error = null;
		try {
			const res = await fetch(`/api/photos-libres?q=${encodeURIComponent(query.trim())}`);
			const data = (await res.json().catch(() => ({}))) as { photos?: FreePhoto[]; message?: string };
			if (!res.ok) throw new Error(data.message ?? 'La recherche a échoué');
			results = data.photos ?? [];
		} catch (err) {
			error = err instanceof Error ? err.message : 'La recherche a échoué';
		} finally {
			searching = false;
		}
	}

	async function choose(p: FreePhoto) {
		busy = 'libre';
		error = null;
		try {
			const res = await fetch('/api/photos-libres', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ file: p.file })
			});
			const data = (await res.json().catch(() => ({}))) as { key?: string; credit?: string; message?: string };
			if (!res.ok || !data.key) throw new Error(data.message ?? "La photo n'a pas pu être récupérée");
			photoKey = data.key;
			credit = data.credit ?? null;
			creditKey = data.key;
			searchOpen = false;
		} catch (err) {
			error = err instanceof Error ? err.message : "La photo n'a pas pu être récupérée";
		} finally {
			busy = null;
		}
	}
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
			photoKey = await uploadPhoto(await compressImage(file), 'recettes', 'perso');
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
			{#if busy === 'libre'}
				<span class="shimmer" aria-hidden="true"></span>
				<span class="small">Récupération…</span>
			{:else if busy === 'ia'}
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
			<label class="btn btn-sm btn-primary" aria-disabled={!!busy}>
				<Camera size={16} /> {src ? 'Changer pour ma photo' : 'Ajouter ma photo'}
				<input class="sr-only" type="file" accept="image/*" onchange={onFile} disabled={!!busy} />
			</label>
			<button type="button" class="btn btn-sm" onclick={openSearch} disabled={!!busy}>
				<Images size={16} /> Photos libres de droits
			</button>
			{#if magazineSrc && !isMagazine}
				<button type="button" class="btn btn-sm" onclick={() => (photoKey = magazinePhotoKey)} disabled={!!busy}>
					<img class="mini" src={magazineSrc} alt="" /> Reprendre la photo du magazine
				</button>
			{:else if !magazineSrc}
				<label class="btn btn-sm" aria-disabled={!!busy}>
					<BookOpen size={16} /> Photo du magazine
					<input class="sr-only" type="file" accept="image/*" onchange={onMagazineFile} disabled={!!busy} />
				</label>
			{/if}
			<button type="button" class="btn btn-sm btn-ghost" onclick={generate} disabled={!!busy || !title.trim()}>
				<Sparkles size={16} /> Image créée par l'IA
			</button>
			{#if src}
				<button type="button" class="btn btn-sm btn-ghost" onclick={() => (photoKey = null)} disabled={!!busy}>
					<Trash2 size={16} /> Retirer
				</button>
			{/if}
		</div>
	</div>
	{#if shownCredit}
		<p class="small muted credit">{shownCredit}</p>
	{:else if isMagazine}
		<p class="small muted credit">Photo du magazine</p>
	{/if}

	{#if searchOpen}
		<div class="card stack free" role="region" aria-label="Photos libres de droits">
			<div class="spread">
				<strong>Photos libres de droits</strong>
				<button type="button" class="btn btn-sm btn-ghost" onclick={() => (searchOpen = false)} aria-label="Fermer">
					<X size={16} />
				</button>
			</div>
			<!-- Pas de <form> : ce bloc est déjà dans le formulaire de la recette -->
			<div class="row search">
				<input
					type="search"
					bind:value={query}
					placeholder="ex. hachis parmentier"
					aria-label="Rechercher une photo"
					onkeydown={(e) => e.key === 'Enter' && search(e)}
				/>
				<button type="button" class="btn btn-sm" onclick={search} disabled={searching || query.trim().length < 2}>
					<Search size={16} /> Chercher
				</button>
			</div>
			{#if searching}
				<p class="small muted" role="status">Recherche…</p>
			{:else if results && !results.length}
				<p class="small muted">Aucune photo trouvée. Essayez un nom plus simple (« parmentier », « boudin noir »…).</p>
			{:else if results}
				<ul class="grid">
					{#each results as p (p.file)}
						<li>
							<button type="button" class="pick" onclick={() => choose(p)} disabled={!!busy} title="{p.author}, {p.license}">
								<img src={p.thumb} alt={p.file.replace(/^File:/, '').replace(/\.[a-z]+$/i, '')} loading="lazy" referrerpolicy="no-referrer" />
								<span class="small">{p.author} · {p.license}</span>
							</button>
						</li>
					{/each}
				</ul>
				<p class="small muted">Photos de Wikimedia Commons, sous licence libre. L'auteur et la licence sont affichés avec la photo.</p>
			{/if}
		</div>
	{/if}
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
	.credit {
		margin: 0;
	}
	.mini {
		width: 22px;
		height: 22px;
		object-fit: cover;
		border-radius: 4px;
	}
	.free {
		gap: 0.6rem;
	}
	.search input {
		flex: 1;
		min-width: 0;
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
		gap: 0.5rem;
		max-height: 420px;
		overflow-y: auto;
	}
	.pick {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		width: 100%;
		padding: 0;
		border: 2px solid transparent;
		border-radius: var(--radius-btn);
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		text-align: left;
	}
	.pick:hover,
	.pick:focus-visible {
		border-color: var(--primary);
	}
	.pick img {
		width: 100%;
		aspect-ratio: 4 / 3;
		object-fit: cover;
		border-radius: calc(var(--radius-btn) - 2px);
		background: var(--primary-soft);
	}
	.pick span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		padding: 0 0.2rem 0.2rem;
	}
</style>
