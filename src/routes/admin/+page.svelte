<script lang="ts">
	import { enhance } from '$app/forms';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import AiUsage from '$lib/components/AiUsage.svelte';

	let { data, form } = $props();
	let copied = $state<string | null>(null);

	async function copy(link: string) {
		await navigator.clipboard.writeText(link);
		copied = link;
		setTimeout(() => (copied = null), 2000);
	}

	const fmt = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
</script>

<svelte:head><title>Administration · FrigoMalin</title></svelte:head>

<div class="stack">
	<h1>Administration du foyer</h1>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	<section class="card stack">
		<h2>Membres</h2>
		{#each data.members as m (m.id)}
			<div class="spread member">
				<div>
					<strong>{m.name}</strong>
					{#if m.id === data.user?.id}<span class="badge badge-neutral">vous</span>{/if}
					<div class="muted small">{m.email}</div>
				</div>
				<div class="row">
					<form method="POST" action="?/role" use:enhance>
						<input type="hidden" name="userId" value={m.id} />
						<select name="role" value={m.role} onchange={(e) => e.currentTarget.form?.requestSubmit()} aria-label="Rôle de {m.name}">
							<option value="member">Membre</option>
							<option value="admin">Administrateur</option>
						</select>
					</form>
					<form method="POST" action="?/retirer" use:enhance>
						<input type="hidden" name="userId" value={m.id} />
						<button class="btn btn-icon btn-ghost btn-danger" title="Retirer {m.name} du foyer" aria-label="Retirer {m.name} du foyer">
							<Trash2 size={18} strokeWidth={1.75} />
						</button>
					</form>
				</div>
			</div>
		{/each}
	</section>

	<section class="card stack">
		<h2>Invitations</h2>
		{#if data.household?.demoExpiresAt}
			<p class="muted small">Les invitations sont désactivées dans la démo. Créez votre compte pour inviter votre famille.</p>
		{:else}
			<form method="POST" action="?/inviter" class="row" use:enhance>
				<select name="role" aria-label="Rôle de la personne invitée" style="max-width: 220px">
					<option value="member">Membre</option>
					<option value="admin">Administrateur</option>
				</select>
				<button class="btn btn-primary">Créer un lien d'invitation</button>
			</form>
		{/if}
		{#each data.invitations as inv (inv.id)}
			<div class="spread invite">
				<div class="link-box">
					<code>{inv.link}</code>
					<div class="muted small">
						{inv.role === 'admin' ? 'Administrateur' : 'Membre'} · valable jusqu'au {fmt(inv.expiresAt)}
					</div>
				</div>
				<div class="row">
					<button class="btn btn-sm" type="button" onclick={() => copy(inv.link)}>
						{copied === inv.link ? 'Copié ✓' : 'Copier'}
					</button>
					<form method="POST" action="?/revoquer" use:enhance>
						<input type="hidden" name="id" value={inv.id} />
						<button class="btn btn-sm btn-danger">Révoquer</button>
					</form>
				</div>
			</div>
		{:else}
			<p class="muted small">Aucune invitation en attente.</p>
		{/each}
	</section>

	<section class="card stack">
		<h2>Paramètres du foyer et thème</h2>
		<form method="POST" action="?/foyer" class="stack" use:enhance>
			<label>Nom du foyer <input name="name" value={data.household?.name} required maxlength="80" /></label>
			<div class="form-grid">
				<label>Couleur principale <input type="color" name="primary" value={data.household?.themePrimary ?? '#0891b2'} /></label>
				<label>Couleur d'accent <input type="color" name="accent" value={data.household?.themeAccent ?? '#f97316'} /></label>
			</div>
			<div class="row">
				<button class="btn btn-primary">Enregistrer</button>
				<button class="btn" name="reset" value="1">Revenir à la charte (turquoise / clémentine)</button>
			</div>
		</form>
	</section>

	{#if data.aiUsage}<AiUsage usage={data.aiUsage} />{/if}

	<section class="card stack">
		<h2>Supervision technique</h2>
		<div class="form-grid num">
			<div><strong>{data.stats.stock}</strong><div class="muted small">articles en stock</div></div>
			<div><strong>{data.stats.recipes}</strong><div class="muted small">recettes</div></div>
			<div><strong>{data.stats.meals}</strong><div class="muted small">repas planifiés</div></div>
			<div><strong>{data.stats.shopping}</strong><div class="muted small">articles à acheter</div></div>
			<div><strong>{data.stats.productCache}</strong><div class="muted small">produits en cache Open Food Facts</div></div>
		</div>
		<div class="row small">
			<span class="badge {data.bindings.d1 ? '' : 'badge-accent'}">D1 {data.bindings.d1 ? 'OK' : 'absent'}</span>
			<span class="badge {data.bindings.ai ? '' : 'badge-accent'}">Workers AI {data.bindings.ai ? 'OK' : 'absent'}</span>
		</div>
		<p class="muted small">Modèle vision : <code>{data.models.vision}</code><br />Modèle texte : <code>{data.models.text}</code><br />Modèle image : <code>{data.models.image}</code></p>
	</section>
</div>

<style>
	.member,
	.invite {
		border-top: 1px solid var(--border-subtle);
		padding-top: 0.75rem;
	}
	.member select {
		min-width: 160px;
	}
	.link-box {
		min-width: 0;
		flex: 1;
	}
	code {
		font-size: 0.8rem;
		word-break: break-all;
	}
	input[type='color'] {
		padding: 0.2rem;
		height: 44px;
	}
</style>
