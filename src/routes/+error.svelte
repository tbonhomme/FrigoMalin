<script lang="ts">
	import { page } from '$app/state';
</script>

<svelte:head><title>Oups · FrigoMalin</title></svelte:head>

<div class="card stack err">
	<h1>{page.status === 404 ? 'Page introuvable' : 'Oups, un souci'}</h1>
	<p class="muted">{page.error?.message}</p>
	<a class="btn btn-primary" href="/">Retour à l'accueil</a>
</div>

<style>
	.err {
		max-width: 480px;
		margin: 2rem auto;
		text-align: center;
		align-items: center;
	}
</style>
