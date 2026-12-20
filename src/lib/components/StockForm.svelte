<script lang="ts">
	import { enhance } from '$app/forms';
	import { UNIT_CHOICES } from '$lib/units';
	import { ZONE_LABELS } from '$lib/labels';
	import Camera from '@lucide/svelte/icons/camera';

	interface Props {
		name?: string;
		quantity?: number | null;
		unit?: string;
		zone?: string;
		barcode?: string;
		photoUrl?: string | null;
		submitLabel?: string;
		onsaved?: (message: string) => void;
	}

	let {
		name = '',
		quantity = 1,
		unit = 'piece',
		zone = 'frigo',
		barcode = '',
		photoUrl = null,
		submitLabel = 'Ajouter au stock',
		onsaved
	}: Props = $props();

	let busy = $state(false);
	let error = $state<string | null>(null);
	let preview = $state<string | null>(null);

	// L'unité de base « g » s'affiche en kg au-delà de 1000 pour la saisie
	const initial = $derived.by(() => {
		if (unit === 'g' && quantity && quantity >= 1000) return { q: quantity / 1000, u: 'kg' };
		if (unit === 'ml' && quantity && quantity >= 1000) return { q: quantity / 1000, u: 'l' };
		return { q: quantity ?? 1, u: unit };
	});

	function onPhoto(e: Event) {
		const file = (e.currentTarget as HTMLInputElement).files?.[0];
		if (preview) URL.revokeObjectURL(preview);
		preview = file ? URL.createObjectURL(file) : null;
	}
</script>

<form
	method="POST"
	action="/stock?/ajouter"
	enctype="multipart/form-data"
	class="stack"
	use:enhance={({ formElement }) => {
		busy = true;
		error = null;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'success') {
				const msg = (result.data?.ok as string) ?? 'Article ajouté';
				formElement.reset();
				preview = null;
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

	<label>Nom de l'article <input name="name" required maxlength="120" value={name} placeholder="Yaourt nature" /></label>

	<div class="form-grid">
		<label>Quantité <input name="quantity" type="number" inputmode="decimal" step="any" min="0" required value={initial.q} /></label>
		<label>
			Unité
			<select name="unit" value={initial.u}>
				{#each UNIT_CHOICES as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
			</select>
		</label>
		<label>
			Zone
			<select name="zone" value={zone} required>
				{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
			</select>
		</label>
		<label>À consommer avant <input name="expiresOn" type="date" /></label>
	</div>

	<div class="row">
		{#if preview || photoUrl}
			<img class="thumb" src={preview ?? photoUrl} alt="" />
		{/if}
		<label class="btn btn-sm photo-btn">
			<Camera size={18} strokeWidth={1.75} />
			{preview ? 'Changer la photo' : 'Prendre une photo (facultatif)'}
			<input class="sr-only" type="file" name="photo" accept="image/*" capture="environment" onchange={onPhoto} />
		</label>
	</div>

	<button class="btn btn-primary" disabled={busy}>{busy ? 'Ajout…' : submitLabel}</button>
</form>

<style>
	.photo-btn {
		flex-direction: row;
		font-weight: 500;
	}
</style>
