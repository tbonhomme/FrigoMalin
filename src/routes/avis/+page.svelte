<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Star from '@lucide/svelte/icons/star';
	import { FEEDBACK_KIND_LABELS } from '$lib/feedback';

	let { form } = $props();
	let rating = $state(0);
	let kind = $state<keyof typeof FEEDBACK_KIND_LABELS>('idee');
	let busy = $state(false);
	const from = $derived(page.url.searchParams.get('depuis') ?? '');
	const STAR_WORDS = ['', 'Pas du tout satisfait', 'Peu satisfait', 'Correct', 'Satisfait', 'Très satisfait'];
</script>

<svelte:head><title>Donner mon avis · FrigoMalin</title></svelte:head>

<div class="stack page">
	<h1>Donner mon avis</h1>
	{#if form?.sent}
		<div class="card stack thanks">
			<p class="big">Merci ! 🙏</p>
			<p>Votre avis a bien été envoyé. Il sert directement à améliorer FrigoMalin.</p>
			<div class="row">
				<a class="btn btn-primary" href="/">Retour à l'accueil</a>
				<a class="btn" href="/avis">Donner un autre avis</a>
			</div>
		</div>
	{:else}
		<p class="muted">Un bug, une idée, un mot gentil ? Tout est lu par l'équipe de FrigoMalin.</p>
		<form
			method="POST"
			action="?/envoyer"
			class="card stack"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
			<input type="hidden" name="page" value={from} />

			<fieldset class="stack-sm">
				<legend>Votre note de l'appli</legend>
				<div class="stars">
					{#each [1, 2, 3, 4, 5] as n (n)}
						<label class="star" class:on={rating >= n}>
							<input class="sr-only" type="radio" name="rating" value={n} bind:group={rating} aria-label="{n} sur 5" />
							<Star size={34} strokeWidth={1.75} />
						</label>
					{/each}
				</div>
				<span class="small muted">{STAR_WORDS[rating] || 'Facultatif'}</span>
			</fieldset>

			<fieldset class="stack-sm">
				<legend>C'est plutôt…</legend>
				<div class="kinds">
					{#each Object.entries(FEEDBACK_KIND_LABELS) as [key, k] (key)}
						<label class="chip" class:active={kind === key}>
							<input class="sr-only" type="radio" name="kind" value={key} bind:group={kind} />
							{k.emoji} {k.label}
						</label>
					{/each}
				</div>
			</fieldset>

			<label>
				{kind === 'probleme' ? 'Que s’est-il passé ? Sur quel écran ?' : kind === 'idee' ? 'Votre idée' : 'Ce qui vous plaît'}
				<textarea name="message" rows="5" maxlength="2000" placeholder="Écrivez ici…"></textarea>
			</label>
			<p class="small muted">Votre prénom et votre famille sont joints à l'avis pour pouvoir vous répondre si besoin.</p>
			<button class="btn btn-primary" disabled={busy}>Envoyer mon avis</button>
		</form>
	{/if}
</div>

<style>
	.page {
		max-width: 640px;
		margin: 0 auto;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
	}
	legend {
		font-weight: 600;
		margin-bottom: 0.4rem;
	}
	.stack-sm {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.stars {
		display: flex;
		gap: 0.25rem;
	}
	.star {
		cursor: pointer;
		color: var(--border-subtle);
		line-height: 0;
	}
	.star.on {
		color: #f5a623;
	}
	.star.on :global(svg) {
		fill: currentColor;
	}
	.star:focus-within {
		outline: 2px solid var(--primary);
		border-radius: 6px;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.chip {
		cursor: pointer;
		padding: 0.45rem 0.9rem;
		border-radius: 999px;
		border: 1px solid var(--border-subtle);
		background: var(--bg-card);
	}
	.chip.active {
		border-color: var(--primary);
		background: var(--primary-soft, var(--accent-soft));
		font-weight: 600;
	}
	.chip:focus-within {
		outline: 2px solid var(--primary);
	}
	.thanks .big {
		font-size: 1.6rem;
		font-weight: 700;
		margin: 0;
	}
</style>
