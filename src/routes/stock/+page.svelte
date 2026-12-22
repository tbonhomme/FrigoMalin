<script lang="ts">
	import { enhance } from '$app/forms';
	import StockForm from '$lib/components/StockForm.svelte';
	import { ZONE_LABELS, FRESHNESS_LABELS } from '$lib/labels';
	import { formatQuantity, nameKey, UNIT_CHOICES } from '$lib/units';
	import { daysUntil } from '$lib/dates';
	import ScanBarcode from '@lucide/svelte/icons/scan-barcode';
	import Plus from '@lucide/svelte/icons/plus';
	import Minus from '@lucide/svelte/icons/minus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Search from '@lucide/svelte/icons/search';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import Snowflake from '@lucide/svelte/icons/snowflake';
	import Package from '@lucide/svelte/icons/package';
	import Check from '@lucide/svelte/icons/check';
	import { tick } from 'svelte';

	let { data, form } = $props();

	// Quantité affichée dans « Modifier » : g et ml passent en kg et L au-delà de 1000
	function displayQty(quantity: number, unit: string) {
		if (unit === 'g' && quantity >= 1000) return { q: quantity / 1000, u: 'kg' };
		if (unit === 'ml' && quantity >= 1000) return { q: quantity / 1000, u: 'l' };
		return { q: quantity, u: unit };
	}

	// Après « Enregistrer » : le panneau se referme
	const afterEdit: import('@sveltejs/kit').SubmitFunction = ({ formElement }) => {
		return async ({ update, result }) => {
			await update({ reset: false });
			if (result.type === 'success') {
				formElement.closest('details')?.removeAttribute('open');
				if (typeof result.data?.ok === 'string') flash(result.data.ok);
			}
		};
	};

	type ZoneKey = keyof typeof ZONE_LABELS;

	let filter = $state<'all' | ZoneKey>('all');
	let query = $state('');
	let toast = $state<string | null>(null);
	let showAdd = $state(false);

	const filtered = $derived(
		data.items.filter(
			(i) => (filter === 'all' || i.zone === filter) && (!query || nameKey(i.name).includes(nameKey(query)))
		)
	);
	const zones = $derived(
		(Object.keys(ZONE_LABELS) as ZoneKey[])
			.map((z) => ({ zone: z, items: filtered.filter((i) => i.zone === z) }))
			.filter((g) => g.items.length > 0)
	);
	const counts = $derived(
		Object.fromEntries((Object.keys(ZONE_LABELS) as ZoneKey[]).map((z) => [z, data.items.filter((i) => i.zone === z).length]))
	);

	const step = (unit: string) => (unit === 'piece' ? 1 : 100);
	const UNIT_SHORT: Record<string, string> = { g: 'g', ml: 'ml', piece: 'pièce(s)' };

	/** Saisie directe de la quantité : id de l'article en cours de modification */
	let editingQty = $state<string | null>(null);
	async function openQty(id: string) {
		editingQty = id;
		await tick();
		const input = document.getElementById(`qty-${id}`) as HTMLInputElement | null;
		input?.focus();
		input?.select();
	}

	/** Suppression en deux appuis : le premier arme la poubelle pendant 4 s */
	let armedDelete = $state<string | null>(null);
	let armTimer: ReturnType<typeof setTimeout> | undefined;
	function armDelete(e: MouseEvent, id: string) {
		if (armedDelete === id) return; // second appui : le formulaire part
		e.preventDefault();
		armedDelete = id;
		clearTimeout(armTimer);
		armTimer = setTimeout(() => (armedDelete = null), 4000);
	}

	const afterAction =
		() =>
		async ({ result, update }: { result: { type: string; data?: Record<string, unknown> }; update: () => Promise<void> }) => {
			if (result.type === 'success') {
				editingQty = null;
				armedDelete = null;
				if (typeof result.data?.ok === 'string') flash(result.data.ok);
			}
			await update();
		};

	function expiryText(iso: string | null) {
		const d = daysUntil(iso);
		if (d == null) return '';
		if (d < 0) return `périmé depuis ${-d} j`;
		if (d === 0) return "aujourd'hui";
		if (d === 1) return 'demain';
		return `dans ${d} j`;
	}

	let toastTimer: ReturnType<typeof setTimeout> | undefined;
	function flash(msg: string) {
		toast = msg;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = null), 3000);
	}
</script>

<svelte:head><title>Stock · FrigoMalin</title></svelte:head>

<div class="stack">
	<div class="spread">
		<h1>Mon stock</h1>
		<div class="row">
			<button class="btn" onclick={() => (showAdd = !showAdd)} aria-expanded={showAdd}>
				<Plus size={18} strokeWidth={1.75} /> Saisie manuelle
			</button>
			<a class="btn btn-accent" href="/stock/scanner"><ScanBarcode size={18} strokeWidth={2} /> Scanner</a>
		</div>
	</div>

	{#if toast}<p class="alert alert-ok" role="status">{toast}</p>{/if}
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	{#if showAdd}
		<section class="card">
			<h2>Ajouter un article</h2>
			<StockForm zone={filter === 'all' ? 'frigo' : filter} onsaved={flash} />
		</section>
	{/if}

	<div class="filters">
		<div class="tabs" role="tablist" aria-label="Zones de stockage">
			<button role="tab" aria-selected={filter === 'all'} class:active={filter === 'all'} onclick={() => (filter = 'all')}>
				Tout <span class="count">{data.items.length}</span>
			</button>
			{#each Object.entries(ZONE_LABELS) as [z, label] (z)}
				<button role="tab" aria-selected={filter === z} class:active={filter === z} onclick={() => (filter = z as ZoneKey)}>
					{label} <span class="count">{counts[z]}</span>
				</button>
			{/each}
		</div>
		<label class="search">
			<span class="sr-only">Rechercher</span>
			<Search size={18} strokeWidth={1.75} />
			<input type="search" placeholder="Rechercher un article" bind:value={query} />
		</label>
	</div>

	{#if data.items.length === 0}
		<div class="card empty">
			<p>Votre stock est vide.</p>
			<p>Scannez vos courses au retour du magasin ou ajoutez vos articles à la main.</p>
		</div>
	{:else if zones.length === 0}
		<p class="empty">Aucun article ne correspond.</p>
	{/if}

	{#each zones as group (group.zone)}
		<section class="card stack">
			<h2 class="row">
				{#if group.zone === 'frigo'}<Refrigerator size={20} strokeWidth={1.75} />{:else if group.zone === 'congelateur'}<Snowflake size={20} strokeWidth={1.75} />{:else}<Package size={20} strokeWidth={1.75} />{/if}
				{ZONE_LABELS[group.zone]}
			</h2>
			<ul class="items">
				{#each group.items as item (item.id)}
					<li class="item status-{item.freshness ?? 'none'}">
						{#if item.photo}
							<img class="thumb" src={item.photo} alt="" loading="lazy" />
						{:else}
							<div class="thumb placeholder" aria-hidden="true">{item.name.charAt(0).toUpperCase()}</div>
						{/if}
						<div class="info">
							<strong>{item.name}</strong>
							<div class="row small muted">
								{#if item.freshness}
									<span class="dot dot-{item.freshness}" aria-hidden="true"></span>
									<span>{FRESHNESS_LABELS[item.freshness]}{item.expiresOn && item.zone !== 'congelateur' ? ` · ${expiryText(item.expiresOn)}` : ''}</span>
								{/if}
							</div>
						</div>
						<div class="qty row">
							{#if editingQty === item.id}
								<form method="POST" action="?/quantite" class="qty-edit row" use:enhance={afterAction}>
									<input type="hidden" name="id" value={item.id} />
									<label class="qty-field">
										<span class="sr-only">Quantité de {item.name}</span>
										<input
											id="qty-{item.id}"
											name="set"
											type="number"
											inputmode="decimal"
											min="0"
											step="any"
											value={item.quantity}
											onkeydown={(e) => e.key === 'Escape' && (editingQty = null)}
										/>
										<span class="unit small muted">{UNIT_SHORT[item.unit] ?? item.unit}</span>
									</label>
									<button class="btn btn-icon btn-primary" aria-label="Valider la quantité"><Check size={16} /></button>
								</form>
							{:else}
								<form method="POST" action="?/quantite" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="delta" value={-step(item.unit)} />
									<button class="btn btn-icon" aria-label="Retirer {step(item.unit)} de {item.name}"><Minus size={16} /></button>
								</form>
								<button type="button" class="qty-value num" title="Modifier la quantité" aria-label="Modifier la quantité de {item.name} ({formatQuantity(item.quantity, item.unit) || '0'})" onclick={() => openQty(item.id)}>
									{formatQuantity(item.quantity, item.unit) || '0'}
								</button>
								<form method="POST" action="?/quantite" use:enhance>
									<input type="hidden" name="id" value={item.id} />
									<input type="hidden" name="delta" value={step(item.unit)} />
									<button class="btn btn-icon" aria-label="Ajouter {step(item.unit)} à {item.name}"><Plus size={16} /></button>
								</form>
							{/if}
							<form method="POST" action="?/supprimer" use:enhance={afterAction}>
								<input type="hidden" name="id" value={item.id} />
								<button
									class="btn btn-icon trash"
									class:armed={armedDelete === item.id}
									aria-label={armedDelete === item.id ? `Confirmer la suppression de ${item.name}` : `Supprimer ${item.name} du stock`}
									onclick={(e) => armDelete(e, item.id)}
								>
									<Trash2 size={16} />{#if armedDelete === item.id}<span class="small">Supprimer ?</span>{/if}
								</button>
							</form>
						</div>
						<details class="more">
							<summary class="btn btn-sm btn-ghost">Modifier</summary>
							<div class="stack panel">
								<form method="POST" action="?/modifier" class="stack" use:enhance={afterEdit}>
									<input type="hidden" name="id" value={item.id} />
									{const shown = $derived(displayQty(item.quantity, item.unit))}
									<div class="qty-edit">
										<label>
											Quantité
											<input type="number" name="quantity" min="0" step="any" inputmode="decimal" value={shown.q} required />
										</label>
										<label>
											Unité
											<select name="unit" value={shown.u}>
												{#each UNIT_CHOICES as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
											</select>
										</label>
										<label>
											Paquets
											<input type="number" name="packs" min="1" max="99" step="1" inputmode="numeric" value="1" />
										</label>
									</div>
									<p class="small muted hint">Avec plusieurs paquets, la quantité est celle d'un paquet. Mettre 0 retire l'article du stock.</p>
									<label>
										Zone
										<select name="zone" value={item.zone}>
											{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
										</select>
									</label>
									<label>À consommer avant <input type="date" name="expiresOn" value={item.expiresOn ?? ''} /></label>
									<button class="btn btn-sm btn-primary">Enregistrer</button>
								</form>
							</div>
						</details>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
		justify-content: space-between;
	}
	.tabs {
		display: flex;
		gap: 0.25rem;
		overflow-x: auto;
		padding-bottom: 2px;
	}
	.tabs button {
		border: 1px solid var(--border-subtle);
		background: var(--bg-card);
		color: var(--text-muted);
		border-radius: 9999px;
		padding: 0.4rem 0.85rem;
		font: 500 0.875rem var(--font-body);
		white-space: nowrap;
		cursor: pointer;
	}
	.tabs button.active {
		background: var(--primary);
		border-color: var(--primary);
		color: #fff;
	}
	.count {
		opacity: 0.75;
		font-variant-numeric: tabular-nums;
	}
	.search {
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		flex: 1;
		min-width: 200px;
		max-width: 320px;
		color: var(--text-muted);
	}
	.items {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	.item {
		display: grid;
		grid-template-columns: auto 1fr auto;
		grid-template-areas: 'thumb info qty' 'more more more';
		align-items: center;
		gap: 0.25rem 0.75rem;
		padding: 0.6rem 0 0.6rem 0.6rem;
		border-top: 1px solid var(--border-subtle);
		border-left: 3px solid transparent;
	}
	.item:first-child {
		border-top: none;
	}
	.status-fresh {
		border-left-color: var(--status-fresh);
	}
	.status-soon {
		border-left-color: var(--status-soon);
	}
	.status-urgent {
		border-left-color: var(--status-urgent);
	}
	.status-frozen {
		border-left-color: var(--status-frozen);
	}
	.thumb {
		grid-area: thumb;
	}
	.placeholder {
		display: grid;
		place-items: center;
		font: 700 1.1rem var(--font-display);
		color: var(--primary-text);
		background: var(--primary-soft);
	}
	.info {
		grid-area: info;
		min-width: 0;
	}
	.info strong {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.qty {
		grid-area: qty;
		flex-wrap: nowrap;
		gap: 0.35rem;
	}
	.qty-value {
		min-width: 3.5rem;
		min-height: 36px;
		padding: 0 0.35rem;
		text-align: center;
		font: 600 0.95rem var(--font-body);
		color: inherit;
		background: transparent;
		border: 1px dashed var(--border-subtle);
		border-radius: var(--radius-btn);
		cursor: text;
	}
	.qty-value:hover {
		border-color: var(--primary);
	}
	.qty-edit {
		flex-wrap: nowrap;
		gap: 0.35rem;
	}
	.qty-field {
		flex-direction: row;
		align-items: center;
		gap: 0.3rem;
		font-weight: 400;
	}
	.qty-field input {
		width: 6rem;
		min-height: 36px;
		text-align: right;
	}
	.trash {
		color: var(--text-muted);
	}
	.trash.armed {
		width: auto;
		white-space: nowrap;
		gap: 0.25rem;
		padding: 0 0.6rem;
		color: #fff;
		background: var(--status-urgent);
		border-color: var(--status-urgent);
	}
	.more {
		grid-area: more;
	}
	.more summary {
		list-style: none;
		display: inline-flex;
		color: var(--text-muted);
	}
	.more summary::-webkit-details-marker {
		display: none;
	}
	.panel {
		padding: 0.5rem 0;
		max-width: 360px;
	}
	.qty-edit {
		display: grid;
		grid-template-columns: 1fr 1fr 5rem;
		gap: 0.5rem;
	}
	.hint {
		margin: -0.25rem 0 0;
	}
	@media (max-width: 560px) {
		.item {
			grid-template-columns: auto 1fr;
			grid-template-areas: 'thumb info' 'thumb qty' 'more more';
			padding-right: 0.25rem;
		}
		.qty {
			justify-self: start;
		}
	}
</style>
