<script lang="ts">
	import { enhance } from '$app/forms';
	import { UNIT_CHOICES } from '$lib/units';
	import { ZONE_LABELS } from '$lib/labels';
	import { guessZone } from '$lib/zone-guess';
	import { untrack } from 'svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { compressImage, photoSrc, uploadPhoto } from '$lib/image';
	import Camera from '@lucide/svelte/icons/camera';
	import X from '@lucide/svelte/icons/x';

	interface Props {
		name?: string;
		quantity?: number | null;
		unit?: string;
		zone?: string;
		barcode?: string;
		photoUrl?: string | null;
		submitLabel?: string;
		onsaved?: (message: string) => void;
		/** Proposer la zone d'après le nom du produit (désactivé si l'utilisateur a déjà choisi) */
		autoZone?: boolean;
	}

	let {
		name = '',
		quantity = 1,
		unit = 'piece',
		zone = 'frigo',
		barcode = '',
		photoUrl = null,
		submitLabel = 'Ajouter au stock',
		onsaved,
		autoZone = true
	}: Props = $props();

	// Zone : proposée d'après le nom tant que l'utilisateur ne l'a pas choisie lui-même
	let nameValue = $state(untrack(() => name));
	let zoneTouched = $state(false);
	let zoneValue = $state(untrack(() => (autoZone && guessZone(name)) || zone));
	const guessed = $derived(autoZone && !zoneTouched ? guessZone(nameValue) : null);
	$effect(() => {
		if (guessed) zoneValue = guessed;
	});
	const zoneIsGuess = $derived(Boolean(guessed) && zoneValue === guessed);

	let busy = $state(false);
	let error = $state<string | null>(null);
	let photoKey = $state<string | null>(null);
	let photoBusy = $state(false);

	async function onPhoto(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		photoBusy = true;
		error = null;
		try {
			photoKey = await uploadPhoto(await compressImage(file, 800), 'stock');
		} catch (err) {
			error = err instanceof Error ? err.message : "La photo n'a pas pu être enregistrée";
		} finally {
			photoBusy = false;
		}
	}

	// L'unité de base « g » s'affiche en kg au-delà de 1000 pour la saisie
	const initial = $derived.by(() => {
		if (unit === 'g' && quantity && quantity >= 1000) return { q: quantity / 1000, u: 'kg' };
		if (unit === 'ml' && quantity && quantity >= 1000) return { q: quantity / 1000, u: 'l' };
		return { q: quantity ?? 1, u: unit };
	});
</script>

<form
	method="POST"
	action="/stock?/ajouter"
	class="stack"
	use:enhance={({ formElement }) => {
		busy = true;
		error = null;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'success') {
				const msg = (result.data?.ok as string) ?? 'Article ajouté';
				formElement.reset();
				photoKey = null;
				nameValue = '';
				zoneTouched = false;
				onsaved?.(msg);
				await update({ reset: false, invalidateAll: true });
			} else if (result.type === 'failure') {
				error = (result.data?.message as string) ?? "Impossible d'ajouter l'article";
			} else {
				await update();
			}
		};
	}}
>
	{#if error}<p class="alert" role="alert">{error}</p>{/if}
	<input type="hidden" name="barcode" value={barcode} />
	<input type="hidden" name="photoUrl" value={photoUrl ?? ''} />
	<input type="hidden" name="photoKey" value={photoKey ?? ''} />

	<label>Nom de l'article <input name="name" required maxlength="120" bind:value={nameValue} placeholder="Yaourt nature" /></label>

	<div class="form-grid">
		<label>Quantité <input name="quantity" type="number" inputmode="decimal" step="any" min="0" required value={initial.q} /></label>
		<label>
			Unité
			<select name="unit" value={initial.u}>
				{#each UNIT_CHOICES as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
			</select>
		</label>
		<label>
			<span class="zone-label">
				Zone
				{#if zoneIsGuess}<span class="guess small"><Sparkles size={12} /> proposée</span>{/if}
			</span>
			<select name="zone" bind:value={zoneValue} required onchange={() => (zoneTouched = true)}>
				{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
			</select>
		</label>
		<label>À consommer avant <input name="expiresOn" type="date" /></label>
	</div>

	<div class="row photo">
		{#if photoKey || photoUrl}
			<img class="thumb" src={photoSrc(photoKey) ?? photoUrl} alt="Produit" />
		{/if}
		<label class="btn btn-sm" aria-disabled={photoBusy}>
			<Camera size={16} />
			{photoBusy ? 'Envoi…' : photoKey ? 'Changer la photo' : 'Photo du produit (facultatif)'}
			<input class="sr-only" type="file" accept="image/*" onchange={onPhoto} disabled={photoBusy} />
		</label>
		{#if photoKey}
			<button type="button" class="btn btn-sm btn-ghost" aria-label="Retirer la photo" onclick={() => (photoKey = null)}><X size={16} /></button>
		{/if}
	</div>

	<button class="btn btn-primary" disabled={busy || photoBusy}>{busy ? 'Ajout…' : submitLabel}</button>
</form>

<style>
	.zone-label {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.guess {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		font-weight: 400;
		color: var(--primary-text);
	}
	.photo {
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
