<script lang="ts">
	import { enhance } from '$app/forms';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import AnnouncementCard from '$lib/components/AnnouncementCard.svelte';
	import { ANNOUNCEMENT_STATE_LABELS, safeButtonUrl } from '$lib/announcements';

	let { data, form } = $props();

	let title = $state('');
	let body = $state('');
	let buttonLabel = $state('');
	let buttonUrl = $state('');
	let startsLocal = $state('');
	let endsLocal = $state('');
	let busy = $state(false);

	// Les dates sont saisies à l'heure locale du navigateur, puis envoyées en ISO (UTC)
	const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
	const previewUrl = $derived(safeButtonUrl(buttonUrl));
	const fmt = (iso: string) =>
		new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
	let confirmDelete = $state<string | null>(null);

	// « Revoir la fenêtre » : la montre telle que les membres la voient, sans rien enregistrer
	let review = $state<(typeof data.items)[number] | null>(null);
	let reviewDialog: HTMLDialogElement | undefined = $state();
	$effect(() => {
		if (review && reviewDialog && !reviewDialog.open) reviewDialog.showModal();
	});
	const fromLabel = $derived(data.portee === 'toutes' ? 'L’équipe FrigoMalin' : `${data.me}, pour toute la famille`);
</script>

<svelte:head><title>Annonces · FrigoMalin</title></svelte:head>

<div class="stack">
	<a class="small" href="/admin">← Administration</a>
	<h1 class="row"><Megaphone size={26} strokeWidth={1.75} /> Annonces</h1>
	{#if data.canAll && data.canFamily}
		<div class="tabs" role="tablist" aria-label="Destinataires">
			<a role="tab" class="chip" class:on={data.portee === 'toutes'} aria-selected={data.portee === 'toutes'} href="?portee=toutes">Toutes les familles</a>
			<a role="tab" class="chip" class:on={data.portee === 'famille'} aria-selected={data.portee === 'famille'} href="?portee=famille">Ma famille</a>
		</div>
	{/if}
	<p class="muted">
		{#if data.portee === 'toutes'}
			Diffusez un message à <strong>toutes les familles</strong>, signé « L'équipe FrigoMalin ».
		{:else}
			Affichez un message à <strong>toute la famille « {data.familyName} »</strong>, signé de votre prénom.
		{/if}
		Il s'ouvre dans une fenêtre à la prochaine visite de chaque personne, une seule fois, entre les dates choisies.
	</p>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	<div class="compose">
		<form
			method="POST"
			action="?/creer"
			class="card stack"
			use:enhance={() => {
				busy = true;
				return async ({ result, update }) => {
					busy = false;
					await update({ reset: false });
					if (result.type === 'success') title = body = buttonLabel = buttonUrl = startsLocal = endsLocal = '';
				};
			}}
		>
			<h2>Nouvelle annonce</h2>
			<input type="hidden" name="portee" value={data.portee} />
			<label>Titre <input name="title" bind:value={title} required maxlength="120" placeholder="Joyeuses fêtes !" /></label>
			<label>
				Message
				<textarea name="body" bind:value={body} rows="5" maxlength="2000" placeholder="Toute l'équipe FrigoMalin vous souhaite…"></textarea>
			</label>
			<div class="form-grid">
				<label>Bouton (facultatif) <input name="buttonLabel" bind:value={buttonLabel} maxlength="40" placeholder="Découvrir" /></label>
				<label>
					Lien du bouton
					<input name="buttonUrl" bind:value={buttonUrl} maxlength="500" placeholder="/recettes/communaute ou https://…" />
				</label>
			</div>
			<div class="form-grid">
				<label>Début <input type="datetime-local" bind:value={startsLocal} /></label>
				<label>Fin (facultatif) <input type="datetime-local" bind:value={endsLocal} /></label>
			</div>
			<input type="hidden" name="startsAt" value={toIso(startsLocal)} />
			<input type="hidden" name="endsAt" value={toIso(endsLocal)} />
			<p class="small muted">Sans date de début, l'annonce part tout de suite. Sans date de fin, elle reste jusqu'à ce que vous l'arrêtiez.</p>
			<button class="btn btn-primary" disabled={busy || !title.trim()}>
				<Megaphone size={18} />
				{startsLocal && new Date(startsLocal).getTime() > Date.now()
					? 'Programmer l’annonce'
					: data.portee === 'toutes'
						? 'Diffuser à toutes les familles'
						: 'Diffuser à ma famille'}
			</button>
		</form>

		<section class="stack">
			<h2>Aperçu</h2>
			<div class="preview card" aria-label="Aperçu de la fenêtre">
				<AnnouncementCard
					{title}
					{body}
					buttonLabel={previewUrl ? buttonLabel : null}
					buttonUrl={previewUrl}
					from={fromLabel}
				/>
			</div>
			{#if buttonUrl && !previewUrl}<p class="small alert">Lien non accepté : une page de l'appli (/…) ou une adresse en https://</p>{/if}
		</section>
	</div>

	<section class="stack">
		<h2>{data.portee === 'toutes' ? 'Annonces à toutes les familles' : 'Annonces à ma famille'}</h2>
		{#each data.items as a (a.id)}
			<article class="card stack item">
				<div class="spread">
					<strong>{a.title}</strong>
					<span class="badge state-{a.state}">{ANNOUNCEMENT_STATE_LABELS[a.state]}</span>
				</div>
				{#if a.body}<p class="body small">{a.body}</p>{/if}
				<p class="small muted">
					Du {fmt(a.startsAt)}{a.endsAt ? ` au ${fmt(a.endsAt)}` : ', sans date de fin'} · vue par {a.views} personne{a.views > 1 ? 's' : ''}
					{#if a.buttonUrl}· bouton « {a.buttonLabel} » → {a.buttonUrl}{/if}
				</p>
				<div class="row">
					<button type="button" class="btn btn-sm" onclick={() => (review = a)}>Revoir la fenêtre</button>
					{#if a.state === 'en-cours' || a.state === 'programmee'}
						<form method="POST" action="?/arreter" use:enhance>
							<input type="hidden" name="id" value={a.id} />
							<input type="hidden" name="portee" value={data.portee} />
							<button class="btn btn-sm">Arrêter l'annonce</button>
						</form>
					{/if}
					{#if confirmDelete === a.id}
						<form method="POST" action="?/supprimer" class="row" use:enhance>
							<input type="hidden" name="id" value={a.id} />
							<input type="hidden" name="portee" value={data.portee} />
							<button class="btn btn-sm btn-danger">Oui, supprimer</button>
							<button type="button" class="btn btn-sm" onclick={() => (confirmDelete = null)}>Annuler</button>
						</form>
					{:else}
						<button class="btn btn-sm btn-ghost btn-danger" onclick={() => (confirmDelete = a.id)}>Supprimer</button>
					{/if}
				</div>
			</article>
		{:else}
			<p class="muted small">Aucune annonce pour l'instant.</p>
		{/each}
	</section>
</div>

<dialog bind:this={reviewDialog} class="review-dialog" aria-labelledby="annonce-titre" onclose={() => (review = null)}>
	{#if review}
		<AnnouncementCard
			title={review.title}
			body={review.body}
			buttonLabel={review.buttonLabel}
			buttonUrl={review.buttonUrl}
			from={fromLabel}
			onclose={() => reviewDialog?.close()}
		/>
	{/if}
</dialog>

<style>
	.review-dialog {
		width: min(460px, calc(100vw - 2rem));
		border: none;
		border-radius: var(--radius-card);
		background: var(--bg-card);
		color: var(--text-main);
		padding: 1.5rem 1.25rem;
	}
	.review-dialog::backdrop {
		background: rgba(15, 23, 42, 0.55);
	}
	.tabs {
		display: flex;
		gap: 0.4rem;
	}
	.chip {
		padding: 0.35rem 0.8rem;
		border-radius: 9999px;
		border: 1.5px solid var(--border-subtle);
		text-decoration: none;
		color: var(--text-main);
		font-size: 0.9rem;
	}
	.chip.on {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-text);
		font-weight: 600;
	}
	.compose {
		display: grid;
		gap: 1rem;
		grid-template-columns: 1fr;
		align-items: start;
	}
	@media (min-width: 860px) {
		.compose {
			grid-template-columns: 3fr 2fr;
		}
	}
	.preview {
		padding: 1.5rem 1.25rem;
		box-shadow: 0 8px 30px rgba(15, 23, 42, 0.15);
	}
	.body {
		margin: 0;
		white-space: pre-wrap;
	}
	.item p {
		margin: 0;
	}
	.state-en-cours {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	.state-programmee {
		background: var(--accent-soft);
		color: var(--accent-text);
	}
	.state-terminee,
	.state-arretee {
		opacity: 0.7;
	}
</style>
