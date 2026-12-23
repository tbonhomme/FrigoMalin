<script lang="ts">
	import Megaphone from '@lucide/svelte/icons/megaphone';

	/** Contenu d'une annonce : utilisé par la fenêtre et par l'aperçu du superutilisateur */
	let {
		title,
		body,
		buttonLabel = null,
		buttonUrl = null,
		from = 'L’équipe FrigoMalin',
		onclose
	}: {
		title: string;
		body: string;
		buttonLabel?: string | null;
		buttonUrl?: string | null;
		/** Qui parle : l'équipe FrigoMalin, ou l'administrateur de la famille */
		from?: string;
		onclose?: () => void;
	} = $props();
	const external = $derived(!!buttonUrl && !buttonUrl.startsWith('/'));
</script>

<div class="annonce">
	<div class="icon" aria-hidden="true"><Megaphone size={26} strokeWidth={1.75} /></div>
	<p class="from small">{from}</p>
	<h2 id="annonce-titre">{title || 'Titre de l’annonce'}</h2>
	{#if body}<p class="body">{body}</p>{/if}
	<div class="actions">
		{#if buttonUrl}
			<a
				class="btn btn-primary"
				href={buttonUrl}
				target={external ? '_blank' : undefined}
				rel={external ? 'noopener noreferrer' : undefined}
				onclick={() => onclose?.()}>{buttonLabel || 'En savoir plus'}</a
			>
		{/if}
		<button type="button" class="btn" onclick={() => onclose?.()}>{buttonUrl ? 'Plus tard' : 'OK, compris'}</button>
	</div>
</div>

<style>
	.annonce {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.75rem;
	}
	.icon {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--accent-soft);
		color: var(--accent-text);
	}
	h2 {
		margin: 0;
	}
	.from {
		margin: -0.25rem 0 -0.4rem;
		color: var(--text-muted);
		font-weight: 600;
	}
	.body {
		margin: 0;
		white-space: pre-wrap;
		line-height: 1.5;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.5rem;
		margin-top: 0.25rem;
	}
</style>
