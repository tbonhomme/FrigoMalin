<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/AuthCard.svelte';
	import { ACCESS_EMAIL, ACCESS_MAILTO } from '$lib/access';

	let { data, form } = $props();
	let busy = $state(false);
	const invited = $derived(Boolean(data.householdName));
</script>

<svelte:head><title>{invited ? 'Créer un compte' : 'Demander un accès'} · FrigoMalin</title></svelte:head>

<AuthCard
	title={invited ? 'Créer un compte' : 'Accès sur demande'}
	subtitle={invited
		? `Vous rejoindrez le foyer « ${data.householdName} ».`
		: "FrigoMalin s'ouvre petit à petit : demandez votre code d'accès par e-mail."}
>
	{#if !invited}
		<div class="request stack">
			<p class="small">
				Écrivez à <a href={ACCESS_MAILTO}><strong>{ACCESS_EMAIL}</strong></a> pour demander à utiliser l'application. Vous
				recevrez un code d'accès à saisir ci-dessous.
			</p>
			<a class="btn btn-accent" href={ACCESS_MAILTO}>Demander un accès par e-mail</a>
			<p class="muted small">Invité par un membre de votre famille ? Ouvrez simplement le lien d'invitation reçu.</p>
		</div>
	{/if}
	<form
		method="POST"
		class="stack"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		}}
	>
		{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
		<input type="hidden" name="invitation" value={data.token ?? ''} />
		{#if !invited}
			<label>Code d'accès <input name="code" autocomplete="off" required maxlength="80" value={data.code} /></label>
		{/if}
		<label>Prénom <input name="name" autocomplete="given-name" required maxlength="80" value={form?.name ?? ''} /></label>
		<label>E-mail <input name="email" type="email" autocomplete="email" required value={form?.email ?? data.email} /></label>
		<label>
			Mot de passe (8 caractères minimum)
			<input name="password" type="password" autocomplete="new-password" minlength="8" required />
		</label>
		<button class="btn btn-primary" disabled={busy}>Créer mon compte</button>
	</form>
	<p class="muted small">Déjà inscrit ? <a href="/connexion">Se connecter</a> · <a href="/demo">Essayer la démo</a></p>
</AuthCard>

<style>
	.request {
		background: var(--accent-soft);
		border-radius: 12px;
		padding: 0.8rem 1rem;
		margin-bottom: 0.5rem;
	}
	.request p {
		margin: 0;
	}
</style>
