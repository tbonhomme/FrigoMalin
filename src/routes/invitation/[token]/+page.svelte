<script lang="ts">
	import AuthCard from '$lib/components/AuthCard.svelte';
	let { data, form } = $props();
</script>

<svelte:head><title>Invitation · FrigoMalin</title></svelte:head>

{#if data.valid}
	<AuthCard title="Invitation" subtitle={`Vous êtes invité(e) à rejoindre le foyer « ${data.householdName} ».`}>
		{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
		<form method="POST"><button class="btn btn-primary" style="width:100%">Rejoindre le foyer</button></form>
	</AuthCard>
{:else}
	<AuthCard title="Invitation expirée" subtitle="Ce lien n'est plus valable. Demandez-en un nouveau à un administrateur du foyer.">
		<a class="btn" href="/">Retour à l'accueil</a>
	</AuthCard>
{/if}
