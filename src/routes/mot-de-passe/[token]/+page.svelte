<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let { data, form } = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Nouveau mot de passe · FrigoMalin</title></svelte:head>

{#if data.valid}
	<AuthCard title="Nouveau mot de passe" subtitle="Bonjour {data.name}, choisissez votre nouveau mot de passe.">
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
			<input type="hidden" name="username" autocomplete="username" value={data.email} />
			<label>Nouveau mot de passe <input name="password" type="password" autocomplete="new-password" minlength="8" required /></label>
			<label>Confirmez-le <input name="confirm" type="password" autocomplete="new-password" minlength="8" required /></label>
			<p class="muted small">8 caractères minimum. Vos autres appareils seront déconnectés.</p>
			<button class="btn btn-primary" disabled={busy}>Enregistrer et me connecter</button>
		</form>
	</AuthCard>
{:else}
	<AuthCard title="Lien expiré" subtitle="Ce lien a expiré ou a déjà servi.">
		<p>Demandez un nouveau lien à l'administrateur de votre famille, ou refaites une demande.</p>
		<a class="btn btn-primary" href="/mot-de-passe-oublie">Mot de passe oublié</a>
		<p class="muted small"><a href="/connexion">Retour à la connexion</a></p>
	</AuthCard>
{/if}
