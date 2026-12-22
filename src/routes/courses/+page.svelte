<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { formatQuantity, UNIT_CHOICES } from '$lib/units';
	import { ZONE_LABELS } from '$lib/labels';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Clock from '@lucide/svelte/icons/clock';
	import Undo2 from '@lucide/svelte/icons/undo-2';

	let { data, form } = $props();

	const current = $derived(data.items.filter((i) => !i.later));
	const todo = $derived(current.filter((i) => !i.checked));
	const done = $derived(current.filter((i) => i.checked));
	const later = $derived(data.items.filter((i) => i.later));

	// Liste partagée : on se resynchronise régulièrement pour voir les achats des autres membres
	onMount(() => {
		const id = setInterval(() => {
			if (document.visibilityState === 'visible' && !document.querySelector('form :focus')) void invalidateAll();
		}, 15_000);
		return () => clearInterval(id);
	});
</script>

<svelte:head><title>Courses · FrigoMalin</title></svelte:head>

<div class="stack page">
	<h1>Liste de courses</h1>

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	<section class="card stack">
		<h2 class="row"><CalendarDays size={20} strokeWidth={1.75} /> D'après l'agenda</h2>
		<p class="muted small">Seuls les ingrédients manquants ou en quantité insuffisante dans votre stock sont ajoutés.</p>
		<div class="row">
			<form method="POST" action="?/generer" use:enhance>
				<input type="hidden" name="from" value={data.ranges.current.from} />
				<input type="hidden" name="to" value={data.ranges.current.to} />
				<button class="btn btn-accent">Cette semaine</button>
			</form>
			<form method="POST" action="?/generer" use:enhance>
				<input type="hidden" name="from" value={data.ranges.next.from} />
				<input type="hidden" name="to" value={data.ranges.next.to} />
				<button class="btn">Semaine prochaine</button>
			</form>
		</div>
	</section>

	<form method="POST" action="?/ajouter" class="card add" use:enhance>
		<input name="name" placeholder="Ajouter un article…" required maxlength="120" aria-label="Article" />
		<input name="quantity" type="number" step="any" min="0" inputmode="decimal" placeholder="Qté" aria-label="Quantité" />
		<select name="unit" aria-label="Unité">
			{#each UNIT_CHOICES as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
		</select>
		<select name="zone" aria-label="Zone de rangement">
			{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
		</select>
		<button class="btn btn-primary btn-icon" aria-label="Ajouter"><Plus size={18} /></button>
		<label class="later-opt small">
			<input type="checkbox" name="later" value="1" /> À acheter prochainement
		</label>
	</form>

	<section class="card">
		{#if current.length === 0 && later.length}
			<p class="empty">Rien à acheter pour l'instant. Les articles mis de côté sont plus bas.</p>
		{/if}
		{#if data.items.length === 0}
			<p class="empty">La liste est vide. Planifiez des repas puis générez la liste, ou ajoutez des articles à la main.</p>
		{/if}
		<ul class="list">
			{#each [...todo, ...done] as item (item.id)}
				<li class:checked={item.checked}>
					<form method="POST" action="?/cocher" use:enhance class="check">
						<input type="hidden" name="id" value={item.id} />
						<button class="tick" role="checkbox" aria-checked={item.checked} aria-label="{item.checked ? 'Décocher' : 'Cocher'} {item.name}">
							{#if item.checked}✓{/if}
						</button>
					</form>
					<div class="name">
						<span>{item.name}</span>
						{#if item.quantity != null}<span class="muted num small">{formatQuantity(item.quantity, item.unit)}</span>{/if}
					</div>
					<form method="POST" action="?/zone" use:enhance>
						<input type="hidden" name="id" value={item.id} />
						<select name="zone" value={item.zone} class="zone" aria-label="Zone de rangement de {item.name}" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
							{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
						</select>
					</form>
					{#if !item.checked}
						<form method="POST" action="?/plustard" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-icon btn-ghost" title="À acheter prochainement" aria-label="Mettre {item.name} de côté : à acheter prochainement"><Clock size={16} /></button>
						</form>
					{/if}
					<form method="POST" action="?/supprimer" use:enhance>
						<input type="hidden" name="id" value={item.id} />
						<button class="btn btn-icon btn-ghost" aria-label="Supprimer {item.name}"><X size={16} /></button>
					</form>
				</li>
			{/each}
		</ul>
	</section>

	{#if later.length}
		<section class="card stack later">
			<h2 class="row"><Clock size={20} strokeWidth={1.75} /> À acheter prochainement <span class="badge badge-neutral">{later.length}</span></h2>
			<p class="muted small">Articles mis de côté pour une prochaine fois. Remettez-les dans la liste le jour des courses.</p>
			<ul class="list">
				{#each later as item (item.id)}
					<li>
						<div class="name">
							<span>{item.name}</span>
							{#if item.quantity != null}<span class="muted num small">{formatQuantity(item.quantity, item.unit)}</span>{/if}
						</div>
						<form method="POST" action="?/plustard" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-sm" aria-label="Remettre {item.name} dans la liste de courses"><Undo2 size={16} /> Dans la liste</button>
						</form>
						<form method="POST" action="?/supprimer" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-icon btn-ghost" aria-label="Supprimer {item.name}"><X size={16} /></button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if done.length}
		<form method="POST" action="?/ranger" use:enhance class="sticky">
			<button class="btn btn-primary wide"><Refrigerator size={18} /> Ranger les {done.length} article(s) achetés dans le stock</button>
		</form>
	{/if}
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
	.add {
		display: grid;
		grid-template-columns: 1fr 80px 110px 130px auto;
		gap: 0.4rem;
		padding: 0.6rem;
	}
	@media (max-width: 600px) {
		.add {
			grid-template-columns: 1fr 70px auto;
		}
		.add select {
			grid-row: 2;
		}
		.add select[name='unit'] {
			grid-column: 1 / 2;
		}
		.add select[name='zone'] {
			grid-column: 2 / 4;
		}
	}
	.later-opt {
		grid-column: 1 / -1;
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 400;
		color: var(--text-muted);
	}
	.later {
		background: var(--bg-app);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.45rem 0;
		border-top: 1px solid var(--border-subtle);
	}
	.list li:first-child {
		border-top: none;
	}
	.tick {
		width: 28px;
		height: 28px;
		border-radius: 8px;
		border: 2px solid var(--border-subtle);
		background: var(--bg-card);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
		display: grid;
		place-items: center;
		padding: 0;
	}
	.checked .tick {
		background: var(--primary);
		border-color: var(--primary);
	}
	.name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.5rem;
		align-items: baseline;
	}
	.checked .name span:first-child {
		text-decoration: line-through;
		color: var(--text-muted);
	}
	.zone {
		min-height: 36px;
		padding: 0.2rem 0.5rem;
		font-size: 0.8125rem;
		width: auto;
	}
	.sticky {
		position: sticky;
		bottom: calc(4.75rem + env(safe-area-inset-bottom));
	}
	@media (min-width: 900px) {
		.sticky {
			bottom: 1rem;
		}
	}
	.wide {
		width: 100%;
		box-shadow: 0 6px 20px rgba(31, 41, 55, 0.15);
	}
</style>
