<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let { data, form } = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Créer un compte · FrigoMalin</title></svelte:head>

<AuthCard
	title="Créer un compte"
	subtitle={data.householdName
		? `Vous rejoindrez le foyer « ${data.householdName} ».`
		: 'Vous pourrez ensuite créer votre foyer ou en rejoindre un.'}
>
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
		<label>Prénom <input name="name" autocomplete="given-name" required maxlength="80" value={form?.name ?? ''} /></label>
		<label>E-mail <input name="email" type="email" autocomplete="email" required value={form?.email ?? ''} /></label>
		<label>
			Mot de passe (8 caractères minimum)
			<input name="password" type="password" autocomplete="new-password" minlength="8" required />
		</label>
		<button class="btn btn-primary" disabled={busy}>Créer mon compte</button>
	</form>
	<p class="muted small">Déjà inscrit ? <a href="/connexion">Se connecter</a></p>
</AuthCard>
