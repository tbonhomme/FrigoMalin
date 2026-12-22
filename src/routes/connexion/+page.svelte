<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let { form } = $props();
	let busy = $state(false);
	const suite = $derived(page.url.searchParams.get('suite'));
</script>

<svelte:head><title>Connexion · FrigoMalin</title></svelte:head>

<AuthCard title="Connexion" subtitle="Retrouvez le stock, les recettes et les courses de votre foyer.">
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
			E-mail ou identifiant
			<input name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required value={form?.email ?? ''} />
		</label>
		<label>Mot de passe <input name="password" type="password" autocomplete="current-password" required /></label>
		<a class="small forgot" href="/mot-de-passe-oublie">Mot de passe oublié ?</a>
		<button class="btn btn-primary" disabled={busy}>Se connecter</button>
	</form>
	<p class="muted small">
		Pas encore de compte ? <a href="/inscription{suite ? `?suite=${encodeURIComponent(suite)}` : ''}">Créer sa famille gratuitement</a>
		· <a href="/demo">Essayer la démo</a>
	</p>
</AuthCard>

<style>
	.forgot {
		align-self: flex-end;
		margin-top: -0.4rem;
	}
</style>
