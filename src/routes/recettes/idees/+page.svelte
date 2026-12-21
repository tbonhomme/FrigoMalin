<script lang="ts">
	import TagList from '$lib/components/TagList.svelte';
	import { enhance } from '$app/forms';
	import { formatQuantity, toBase } from '$lib/units';
	import Sparkles from '@lucide/svelte/icons/sparkles';

	let { data, form } = $props();
	let busy = $state(false);

	const qty = (q: number | null, unit: string) => {
		if (q == null) return '';
		const b = toBase(q, unit);
		return formatQuantity(b.quantity, b.unit);
	};
</script>

<svelte:head><title>Idées de recettes · FrigoMalin</title></svelte:head>

<div class="stack page">
	<a class="small" href="/recettes">← Carnet de recettes</a>
	<h1>Que cuisiner avec mon stock ?</h1>
	<p class="muted">
		FrigoMalin propose des recettes à partir des {data.stockCount} articles de votre frigo, congélateur et stock sec, en
		donnant la priorité à ceux qui doivent être consommés vite.
	</p>
	{#if data.urgent.length}
		<p class="alert">À consommer vite : {data.urgent.slice(0, 8).join(', ')}{data.urgent.length > 8 ? '…' : ''}</p>
	{/if}

	<form
		method="POST"
		action="?/generer"
		class="card stack"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<label>
			Des envies ? (facultatif)
			<input name="wishes" maxlength="300" value={form?.wishes ?? ''} placeholder="végétarien, rapide, plat d'hiver…" />
		</label>
		<button class="btn btn-accent" disabled={busy}>
			<Sparkles size={18} strokeWidth={2} />
			{busy ? 'Le chef réfléchit…' : form?.ideas ? "D'autres idées" : 'Proposer des recettes'}
		</button>
	</form>

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	{#if form?.ideas}
		<div class="ideas">
			{#each form.ideas as idea, n (n)}
				<article class="card stack">
					<div class="spread">
						<h2>{idea.title}</h2>
						<span class="badge badge-neutral">{idea.servings} pers.</span>
					</div>
					<div>
						<TagList tags={idea.tags ?? []} />
					</div>
					<ul class="small">
						{#each idea.ingredients as ing, i (i)}<li><strong class="num">{qty(ing.quantity, ing.unit)}</strong> {ing.name}</li>{/each}
					</ul>
					<details>
						<summary>Voir les étapes</summary>
						<ol class="small">{#each idea.steps as s, i (i)}<li>{s}</li>{/each}</ol>
					</details>
					<form method="POST" action="?/enregistrer" class="stack">
						<input type="hidden" name="payload" value={JSON.stringify(idea)} />
						<div class="form-grid">
							<label>Jour <input type="date" name="date" value={data.today} /></label>
							<label>Créneau <select name="slot"><option value="midi">Midi</option><option value="soir" selected>Soir</option></select></label>
						</div>
						<div class="row">
							<button class="btn btn-primary" name="plan" value="1">Planifier</button>
							<button class="btn" name="plan" value="0">Enregistrer dans le carnet</button>
						</div>
					</form>
				</article>
			{/each}
		</div>
	{/if}
</div>

<style>
	.page {
		max-width: 960px;
		margin: 0 auto;
	}
	.ideas {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
	}
	ul,
	ol {
		margin: 0;
		padding-left: 1.1rem;
	}
	summary {
		cursor: pointer;
		color: var(--primary-text);
		font-weight: 500;
	}
</style>
