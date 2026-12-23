<script lang="ts">
	import { enhance } from '$app/forms';
	import Star from '@lucide/svelte/icons/star';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { FEEDBACK_KIND_LABELS, FEEDBACK_STATUS_LABELS } from '$lib/feedback';

	let { data, form } = $props();
	let kindFilter = $state<'tous' | keyof typeof FEEDBACK_KIND_LABELS>('tous');
	let statusFilter = $state<'tous' | keyof typeof FEEDBACK_STATUS_LABELS>('tous');
	const shown = $derived(
		data.items.filter((f) => (kindFilter === 'tous' || f.kind === kindFilter) && (statusFilter === 'tous' || f.status === statusFilter))
	);
	const s = $derived(data.summary);
	const maxStars = $derived(Math.max(1, ...s.stars));
	const fmt = (iso: string) =>
		new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
	const kindOf = (k: string) => FEEDBACK_KIND_LABELS[k as keyof typeof FEEDBACK_KIND_LABELS];
</script>

<svelte:head><title>Avis des utilisateurs · FrigoMalin</title></svelte:head>

<div class="stack">
	<a class="small" href="/admin">← Administration</a>
	<h1>Avis des utilisateurs</h1>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	<div class="summary">
		<section class="card score">
			<span class="avg num">{s.average ?? '–'}</span>
			<span class="muted small">/ 5 · {s.rated} note{s.rated > 1 ? 's' : ''}</span>
			<div class="bars" aria-label="Répartition des notes">
				{#each [5, 4, 3, 2, 1] as n (n)}
					<div class="bar-row small">
						<span>{n} <Star size={12} /></span>
						<span class="bar"><span style="width: {(s.stars[n - 1] / maxStars) * 100}%"></span></span>
						<span class="num">{s.stars[n - 1]}</span>
					</div>
				{/each}
			</div>
		</section>
		<section class="card counts">
			<p><strong class="num">{s.count}</strong> avis · <strong class="num">{s.fresh}</strong> nouveau{s.fresh > 1 ? 'x' : ''}</p>
			{#each Object.entries(FEEDBACK_KIND_LABELS) as [key, k] (key)}
				<p>{k.emoji} {k.label} : <strong class="num">{s.byKind[key as keyof typeof s.byKind]}</strong></p>
			{/each}
		</section>
	</div>

	<div class="row filters">
		<select bind:value={kindFilter} aria-label="Type d'avis">
			<option value="tous">Tous les types</option>
			{#each Object.entries(FEEDBACK_KIND_LABELS) as [key, k] (key)}<option value={key}>{k.emoji} {k.label}</option>{/each}
		</select>
		<select bind:value={statusFilter} aria-label="Statut">
			<option value="tous">Tous les statuts</option>
			{#each Object.entries(FEEDBACK_STATUS_LABELS) as [key, label] (key)}<option value={key}>{label}</option>{/each}
		</select>
	</div>

	{#if !shown.length}
		<p class="muted">Aucun avis pour l'instant.</p>
	{/if}
	{#each shown as f (f.id)}
		<article class="card stack item" class:fresh={f.status === 'nouveau'}>
			<div class="spread">
				<span>
					<strong>{kindOf(f.kind)?.emoji} {kindOf(f.kind)?.label}</strong>
					{#if f.rating}<span class="rating" aria-label="{f.rating} sur 5">{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span>{/if}
				</span>
				<span class="muted small">{fmt(f.createdAt)}</span>
			</div>
			{#if f.message}<p class="message">{f.message}</p>{/if}
			<div class="spread small">
				<span class="muted">{f.author}{f.family ? ` · ${f.family}` : ''}{f.page ? ` · depuis ${f.page}` : ''}</span>
				<span class="row">
					<form method="POST" action="?/statut" use:enhance>
						<input type="hidden" name="id" value={f.id} />
						<select name="status" value={f.status} onchange={(e) => e.currentTarget.form?.requestSubmit()} aria-label="Statut de l'avis">
							{#each Object.entries(FEEDBACK_STATUS_LABELS) as [key, label] (key)}<option value={key}>{label}</option>{/each}
						</select>
					</form>
					<form method="POST" action="?/supprimer" use:enhance>
						<input type="hidden" name="id" value={f.id} />
						<button class="btn btn-icon btn-ghost btn-danger" aria-label="Supprimer cet avis" title="Supprimer cet avis"><Trash2 size={16} /></button>
					</form>
				</span>
			</div>
		</article>
	{/each}
</div>

<style>
	.summary {
		display: grid;
		gap: 1rem;
		grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
	}
	.score {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	.avg {
		font-size: 2.6rem;
		font-weight: 800;
		line-height: 1;
		color: var(--tile-ink, var(--text-main));
	}
	.bars {
		margin-top: 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.bar-row {
		display: grid;
		grid-template-columns: 2.5rem 1fr 2rem;
		align-items: center;
		gap: 0.5rem;
	}
	.bar {
		height: 8px;
		border-radius: 4px;
		background: var(--bg-app);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: 4px;
		background: #f5a623;
	}
	.counts p {
		margin: 0.2rem 0;
	}
	.filters select {
		width: auto;
	}
	.item.fresh {
		border-left: 4px solid var(--primary);
	}
	.rating {
		color: #f5a623;
		margin-left: 0.4rem;
		letter-spacing: 1px;
	}
	.message {
		white-space: pre-wrap;
		margin: 0;
	}
	.item select {
		width: auto;
		padding: 0.25rem 0.5rem;
	}
</style>
