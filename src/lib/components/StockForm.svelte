<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatQuantity, toBase, UNIT_CHOICES } from '$lib/units';
	import { ZONE_LABELS } from '$lib/labels';
	import { guessZone } from '$lib/zone-guess';
	import { tick, untrack } from 'svelte';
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
		/** Prix relevé en magasin (Open Prices) pour un paquet, proposé dans « Prix payé » */
		suggestedPrice?: { amount: number; label: string } | null;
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
		autoZone = true,
		suggestedPrice = null
	}: Props = $props();
	let priceValue = $state<number | null>(null);
	const euro = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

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

	// Nombre de paquets : la quantité saisie est celle d'un paquet, le stock reçoit le total
	let qtyValue = $state<number | null>(untrack(() => initial.q));
	let unitValue = $state(untrack(() => initial.u));
	let packs = $state(1);
	const total = $derived.by(() => {
		if (!qtyValue || packs <= 1) return null;
		const base = toBase(qtyValue * packs, unitValue);
		return base.unit === 'piece' ? `${base.quantity} au total` : `${formatQuantity(base.quantity, base.unit)} au total`;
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
				// les champs liés sont remis à zéro par « reset » : on rétablit leurs valeurs ensuite
				await tick();
				photoKey = null;
				nameValue = '';
				zoneTouched = false;
				packs = 1;
				priceValue = null;
				qtyValue = initial.q;
				unitValue = initial.u;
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
		<label>
			Nombre de paquets
			<span class="packs">
				<button type="button" class="btn btn-icon" aria-label="Un paquet de moins" onclick={() => (packs = Math.max(1, packs - 1))} disabled={packs <= 1}>−</button>
				<input name="packs" type="number" inputmode="numeric" min="1" max="99" step="1" required bind:value={packs} aria-label="Nombre de paquets" />
				<button type="button" class="btn btn-icon" aria-label="Un paquet de plus" onclick={() => (packs = Math.min(99, (packs || 0) + 1))}>+</button>
			</span>
		</label>
		<label>
			{packs > 1 ? 'Quantité par paquet' : 'Quantité'}
			<input name="quantity" type="number" inputmode="decimal" step="any" min="0" required bind:value={qtyValue} />
		</label>
		<label>
			Unité
			<select name="unit" bind:value={unitValue}>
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
		<label>
			Prix payé{packs > 1 ? ' pour les ' + packs + ' paquets' : ''} (facultatif)
			<span class="price">
				<input name="price" type="number" inputmode="decimal" step="0.01" min="0" max="10000" bind:value={priceValue} placeholder="0,00" aria-label="Prix payé en euros" />
				<span aria-hidden="true">€</span>
			</span>
		</label>
	</div>
	{#if suggestedPrice && priceValue == null}
		<button type="button" class="btn btn-sm btn-ghost suggest" onclick={() => (priceValue = Math.round(suggestedPrice!.amount * (packs || 1) * 100) / 100)}>
			Reprendre le prix relevé : {euro(suggestedPrice.amount)} chez {suggestedPrice.label}{packs > 1 ? ` × ${packs}` : ''}
		</button>
	{/if}
	<p class="small muted price-help">Le prix sert à estimer le coût de vos recettes. Il reste dans votre famille.</p>
	{#if total}<p class="small total" role="status">{packs} paquets × {qtyValue} {UNIT_CHOICES.find((u) => u.value === unitValue)?.label ?? unitValue} = <strong>{total}</strong></p>{/if}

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
	.packs {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.packs input {
		width: 4.5rem;
		text-align: center;
	}
	.price {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}
	.price input {
		max-width: 8rem;
	}
	.suggest {
		align-self: flex-start;
	}
	.price-help {
		margin: 0;
	}
	.total {
		margin: 0;
		color: var(--primary-text);
	}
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
