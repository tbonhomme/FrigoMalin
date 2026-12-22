<script lang="ts">
	import { enhance } from '$app/forms';
	import Users from '@lucide/svelte/icons/users';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Crown from '@lucide/svelte/icons/crown';

	let { data, form } = $props();
</script>

<svelte:head><title>Mon foyer · FrigoMalin</title></svelte:head>

<div class="stack page">
	<h1>Bonjour {data.user?.name} 👋</h1>

	{#if data.isSuperuser}
		<a class="card superuser" href="/admin/familles">
			<Crown size={22} />
			<span><strong>Superutilisateur</strong><span class="muted small">Toutes les familles de l'appli : prévenir, supprimer</span></span>
		</a>
	{/if}

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}

	{#if data.households.length}
		<section class="card stack">
			<h2>Mes foyers</h2>
			{#each data.households as h (h.id)}
				<div class="spread">
					<div class="row">
						<Users size={18} strokeWidth={1.75} />
						<strong>{h.name}</strong>
						<span class="badge {h.role === 'admin' ? '' : 'badge-neutral'}">{h.role === 'admin' ? 'Administrateur famille' : 'Membre'}</span>
					</div>
					{#if data.household?.id === h.id}
						<span class="badge badge-accent">Foyer actif</span>
					{:else}
						<form method="POST" action="?/activer" use:enhance>
							<input type="hidden" name="id" value={h.id} />
							<button class="btn btn-sm">Utiliser ce foyer</button>
						</form>
					{/if}
				</div>
			{/each}
		</section>
	{:else}
		<p class="muted">Pour commencer, créez votre foyer ou rejoignez celui d'un proche grâce à son lien d'invitation.</p>
	{/if}

	<div class="grid">
		<section class="card stack">
			<h2>Créer un foyer</h2>
			<p class="muted small">Vous en serez l'administrateur et pourrez inviter les autres membres.</p>
			<form method="POST" action="?/creer" class="stack" use:enhance>
				<label>Nom du foyer <input name="name" placeholder="La maison" required maxlength="80" /></label>
				<button class="btn btn-primary">Créer</button>
			</form>
		</section>
		<section class="card stack">
			<h2>Rejoindre un foyer</h2>
			<p class="muted small">Collez le lien d'invitation reçu d'un administrateur du foyer.</p>
			<form method="POST" action="?/rejoindre" class="stack" use:enhance>
				<label>Lien ou code d'invitation <input name="token" required /></label>
				<button class="btn">Rejoindre</button>
			</form>
		</section>
	</div>

	<form method="POST" action="/deconnexion">
		<button class="btn btn-ghost"><LogOut size={18} strokeWidth={1.75} /> Se déconnecter</button>
	</form>

	<details class="card danger-zone" open={form?.action === 'supprimer'}>
		<summary>Supprimer mon compte</summary>
		<div class="stack">
			<p class="small">
				Votre compte et vos sessions sont effacés définitivement. Un foyer dont vous êtes le seul membre est supprimé avec
				son stock, ses recettes et ses photos. Un foyer partagé reste à votre famille. Voir la
				<a href="/confidentialite">politique de confidentialité</a>.
			</p>
			<form method="POST" action="?/supprimer" class="stack" use:enhance>
				{#if !data.isDemo}
					<label>Mot de passe pour confirmer <input name="password" type="password" autocomplete="current-password" required /></label>
				{/if}
				<button class="btn btn-danger">Supprimer définitivement mon compte</button>
			</form>
		</div>
	</details>
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
	.danger-zone summary {
		cursor: pointer;
		font-weight: 600;
		color: var(--status-urgent);
	}
	.danger-zone[open] summary {
		margin-bottom: 0.75rem;
	}
	.superuser {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		text-decoration: none;
		color: inherit;
		border-left: 4px solid var(--accent);
	}
	.superuser > span {
		display: flex;
		flex-direction: column;
	}
</style>
