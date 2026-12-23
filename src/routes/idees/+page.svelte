<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Lightbulb from '@lucide/svelte/icons/lightbulb';
	import { AUTHOR_STATUS, FEEDBACK_KIND_LABELS } from '$lib/feedback';

	let { data, form } = $props();
	let busy = $state(false);
	let text = $state('');
	const from = $derived(page.url.searchParams.get('depuis') ?? '');
	const fmt = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
	const kindOf = (k: string) => FEEDBACK_KIND_LABELS[k as keyof typeof FEEDBACK_KIND_LABELS];
	const statusOf = (s: string) => AUTHOR_STATUS[s as keyof typeof AUTHOR_STATUS];
</script>

<svelte:head><title>Boîte à idées · FrigoMalin</title></svelte:head>

<div class="stack page">
	<h1 class="row"><Lightbulb size={28} strokeWidth={1.75} /> Boîte à idées</h1>
	<p class="muted">
		Une fonctionnalité qui vous manque, une amélioration, un rêve ? Proposez-la : chaque idée est lue, et vous suivez ici ce
		qu'elle devient.
	</p>

	{#if form?.sent}
		<p class="alert alert-ok" role="status">Merci ! Votre idée est bien arrivée. Vous verrez son statut changer ci-dessous.</p>
	{/if}
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	<form
		method="POST"
		action="?/proposer"
		class="card stack"
		use:enhance={() => {
			busy = true;
			return async ({ result, update }) => {
				busy = false;
				await update({ reset: result.type === 'success' });
				if (result.type === 'success') text = '';
			};
		}}
	>
		<input type="hidden" name="page" value={from} />
		<label>
			Mon idée pour FrigoMalin
			<textarea name="message" rows="4" maxlength="2000" required bind:value={text} placeholder="Ex. : pouvoir classer les courses par rayon du magasin"></textarea>
		</label>
		<p class="small muted">Votre prénom et votre famille sont joints à l'idée pour pouvoir vous répondre si besoin.</p>
		<button class="btn btn-primary" disabled={busy || text.trim().length < 5}><Lightbulb size={18} /> Proposer mon idée</button>
	</form>

	<section class="stack">
		<h2>Mes idées et avis</h2>
		{#each data.mine as f (f.id)}
			<article class="card item" class:fresh={f.unread}>
				<div class="spread">
					<span class="small"><strong>{kindOf(f.kind)?.emoji} {kindOf(f.kind)?.label}</strong> · {fmt(f.createdAt)}</span>
					<span class="badge status-{statusOf(f.status)?.tone}">{statusOf(f.status)?.label}</span>
				</div>
				{#if f.message}<p class="message">{f.message}</p>{:else if f.rating}<p class="message">Note : {'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</p>{/if}
				{#if f.unread}<p class="small new">Nouveau statut depuis votre dernière visite</p>{/if}
			</article>
		{:else}
			<p class="muted small">Vous n'avez encore rien proposé. Votre première idée apparaîtra ici.</p>
		{/each}
		<p class="small muted">Pour signaler un problème ou noter l'appli, utilisez <a href="/avis?depuis={encodeURIComponent(from)}">Donner mon avis</a>.</p>
	</section>
</div>

<style>
	.page {
		max-width: 680px;
		margin: 0 auto;
	}
	.item {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.item.fresh {
		border-left: 4px solid var(--primary);
	}
	.message {
		margin: 0;
		white-space: pre-wrap;
	}
	.new {
		margin: 0;
		color: var(--primary-text);
		font-weight: 600;
	}
	.status-accent {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	.status-ok {
		background: var(--accent-soft);
		color: var(--accent-text);
	}
	.status-muted {
		opacity: 0.7;
	}
	h2 {
		margin-top: 0.5rem;
	}
</style>
