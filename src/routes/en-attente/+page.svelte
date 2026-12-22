<script lang="ts">
	import AuthCard from '$lib/components/AuthCard.svelte';
	import { ACCESS_EMAIL } from '$lib/access';

	let { data } = $props();
</script>

<svelte:head><title>Inscription en attente · FrigoMalin</title></svelte:head>

<AuthCard title="Merci, c'est presque prêt !" subtitle={`Votre famille « ${data.familyName} » attend la validation de son inscription.`}>
	<div class="stack">
		<p>
			Chaque nouvelle famille est validée à la main pour garder FrigoMalin entre personnes de confiance. Revenez un peu plus
			tard : l'appli s'ouvrira dès que votre famille sera validée.
		</p>
		<a class="btn btn-primary" href="/en-attente">Vérifier à nouveau</a>
		<p class="muted small">Une question ? Écrivez à <a href="mailto:{ACCESS_EMAIL}">{ACCESS_EMAIL}</a>.</p>
		<form method="POST" action="/deconnexion"><button class="btn btn-ghost">Se déconnecter</button></form>
	</div>
</AuthCard>
