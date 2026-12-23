<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '$lib/components/AuthCard.svelte';

	let { data, form } = $props();
	let busy = $state(false);
	const invited = $derived(Boolean(data.householdName));
</script>

<svelte:head><title>{invited ? 'Rejoindre ma famille' : 'Créer sa famille gratuitement'} · FrigoMalin</title></svelte:head>

<AuthCard
	title={invited ? 'Rejoindre ma famille' : 'Créer sa famille gratuitement'}
	subtitle={invited
		? `Vous rejoindrez la famille « ${data.householdName} ».`
		: 'Vous serez le chef de famille : depuis l’Admin, vous enverrez ensuite les liens d’inscription aux vôtres.'}
>
	<form
		method="POST"
		class="stack"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
		<input type="hidden" name="invitation" value={data.token ?? ''} />
		<!-- champ piège pour les robots, invisible pour les personnes -->
		<!-- Piège à robots : masqué (display: none) pour que le remplissage automatique des navigateurs l'ignore -->
		<div class="trap" aria-hidden="true">
			<input name="fm_piege" tabindex="-1" autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other" />
		</div>
		{#if !invited}
			<label>
				Nom de la famille
				<input name="family" required maxlength="80" placeholder="Famille Martin" value={form?.family ?? ''} />
			</label>
		{/if}
		<label>
			{invited ? 'Prénom' : 'Prénom du chef de famille'}
			<input name="name" autocomplete="given-name" required maxlength="80" value={form?.name ?? ''} />
		</label>
		<label>
			E-mail <span class="muted small">(pour vous reconnecter)</span>
			<input name="email" type="email" autocomplete="email" required value={form?.email ?? data.email} />
		</label>
		<label>
			Mot de passe (8 caractères minimum)
			<input name="password" type="password" autocomplete="new-password" minlength="8" required />
		</label>
		<button class="btn btn-accent" disabled={busy}>{invited ? 'Rejoindre ma famille' : 'Créer ma famille'}</button>
		<p class="muted small">Gratuit, sans engagement. <a href="/confidentialite">Vos données</a> restent privées à votre famille.</p>
	</form>
	<p class="muted small">Déjà inscrit ? <a href="/connexion">Se connecter</a> · <a href="/demo">Essayer la démo</a></p>
</AuthCard>

<style>
	.trap {
		display: none;
	}
</style>
