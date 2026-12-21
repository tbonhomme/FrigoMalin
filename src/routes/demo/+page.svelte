<script lang="ts">
	let { data, form } = $props();
	let pending = $state(false);
</script>

<svelte:head><title>Essayer la démo · FrigoMalin</title></svelte:head>

<div class="demo card stack">
	<img src="/logo.png" alt="FrigoMalin" width="200" height="150" />
	<h1>Essayez FrigoMalin sans créer de compte</h1>
	<p>
		Vous entrez dans la <strong>Famille Démo</strong> : un frigo, un congélateur et des placards déjà remplis, des
		recettes classées, les repas de la semaine et une liste de courses. Modifiez tout ce que vous voulez.
	</p>
	<ul class="small">
		<li>Votre démo vous est réservée : personne d'autre ne la voit.</li>
		<li>Tout est effacé automatiquement au bout de {data.hours} heures.</li>
		<li>L'IA (numérisation, idées de recettes, photos) est limitée à {data.aiLimit} utilisations.</li>
	</ul>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	<form method="POST" action="?/entrer" onsubmit={() => (pending = true)}>
		<button class="btn btn-accent" disabled={pending}>{pending ? 'Préparation de la démo…' : 'Entrer dans la démo'}</button>
	</form>
	<p class="small muted">Déjà convaincu ? <a href="/inscription">Créer mon compte gratuit</a></p>
</div>

<style>
	.demo {
		max-width: 560px;
		margin: 1.5rem auto;
		text-align: center;
		align-items: center;
	}
	.demo ul {
		text-align: left;
		margin: 0;
		padding-left: 1.2rem;
	}
	h1 {
		margin: 0;
	}
</style>
