<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let { form } = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Mot de passe oublié · FrigoMalin</title></svelte:head>

<AuthCard title="Mot de passe oublié" subtitle="L'administrateur de votre famille va recevoir votre demande et vous enverra un lien pour choisir un nouveau mot de passe.">
	{#if form?.sent}
		<p class="alert alert-ok" role="status">
			Demande envoyée ✓ Si un compte existe avec cet e-mail, l'administrateur de votre famille est prévenu dans l'appli. Il vous enverra un lien, valable 24 heures. Vous pouvez aussi le lui demander directement.
		</p>
		<a class="btn" href="/connexion">Retour à la connexion</a>
	{:else}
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
			<label>
				E-mail du compte
				<input name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" required value={form?.email ?? ''} />
			</label>
			<details class="small" open={form?.recovery}>
				<summary>Superutilisateur : j'ai un code de secours</summary>
				<label class="code">
					Code de secours
					<input name="code" type="password" autocomplete="off" />
				</label>
			</details>
			<button class="btn btn-primary" disabled={busy}>Demander un nouveau mot de passe</button>
		</form>
		<p class="muted small"><a href="/connexion">Retour à la connexion</a></p>
	{/if}
</AuthCard>
