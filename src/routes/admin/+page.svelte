<script lang="ts">
	import { enhance } from '$app/forms';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import AiUsage from '$lib/components/AiUsage.svelte';
	import Mail from '@lucide/svelte/icons/mail';
	import Users from '@lucide/svelte/icons/users';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import MessageSquareHeart from '@lucide/svelte/icons/message-square-heart';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import SendLink from '$lib/components/SendLink.svelte';
	import { familyInviteMessage } from '$lib/access';

	let { data, form } = $props();

	// FrigoMalin n'envoie pas d'e-mail : le serveur crée le lien, puis l'administrateur l'envoie (copie, WhatsApp, SMS, messagerie)
	let busy = $state(false);
	const prepare: import('@sveltejs/kit').SubmitFunction = () => {
		busy = true;
		return async ({ update }) => {
			busy = false;
			await update();
			document.getElementById('lien-pret')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		};
	};

	const fmt = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
</script>

<svelte:head><title>Administration · FrigoMalin</title></svelte:head>

<div class="stack">
	<h1>Administration du foyer</h1>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	{#if form?.share}
		<div id="lien-pret"><SendLink message={form.share} /></div>
	{/if}

	{#if data.resetRequests.length}
		<section class="card stack requests">
			<h2 class="row"><KeyRound size={20} strokeWidth={1.75} /> Mots de passe oubliés</h2>
			{#each data.resetRequests as r (r.userId)}
				<div class="spread member">
					<div>
						<strong>{r.name}</strong> a demandé un nouveau mot de passe
						<div class="muted small">{r.email} · le {fmt(r.at)}</div>
					</div>
					{#if r.resettable}
						<form method="POST" action="?/motdepasse" use:enhance={prepare}>
							<input type="hidden" name="userId" value={r.userId} />
							<button class="btn btn-sm btn-primary" disabled={busy}>Envoyer un lien</button>
						</form>
					{:else}
						<span class="muted small">Le superutilisateur s'en charge</span>
					{/if}
				</div>
			{/each}
		</section>
	{/if}

	{#if data.isOwner}
		<a class="card owner-link" href="/admin/familles">
			<Users size={22} />
			<span>
				<strong>Toutes les familles</strong>
				<span class="muted small">Superutilisateur : prévenir puis supprimer une famille</span>
			</span>
		</a>
		<a class="card owner-link" href="/admin/avis">
			<MessageSquareHeart size={22} />
			<span>
				<strong>Avis des utilisateurs</strong>
				<span class="muted small">Notes, idées et problèmes signalés</span>
			</span>
		</a>
	{/if}

	{#if !data.household?.demoExpiresAt}
		<a class="card owner-link" href="/admin/annonces">
			<Megaphone size={22} />
			<span>
				<strong>Annonces</strong>
				<span class="muted small">
					{data.isOwner ? 'Diffuser un message à toutes les familles ou à la vôtre' : 'Afficher un message à toute votre famille'}
				</span>
			</span>
		</a>
	{/if}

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
					{#if m.resettable}
						<form method="POST" action="?/motdepasse" use:enhance={prepare}>
							<input type="hidden" name="userId" value={m.id} />
							<button
								class="btn btn-icon btn-ghost"
								disabled={busy}
								title="Envoyer à {m.name} un lien pour changer de mot de passe"
								aria-label="Envoyer à {m.name} un lien pour changer de mot de passe"
							>
								<KeyRound size={18} strokeWidth={1.75} />
							</button>
						</form>
					{/if}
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
		<h2 class="row"><Mail size={20} strokeWidth={1.75} /> Inviter un membre de la famille</h2>
		{#if data.household?.demoExpiresAt}
			<p class="muted small">Les invitations sont désactivées dans la démo. Créez votre famille gratuitement pour inviter les vôtres.</p>
		{:else}
			<p class="muted small">
				FrigoMalin crée un lien d'inscription réservé à votre famille (valable {7} jours, pour une personne).
				<strong>C'est vous qui l'envoyez</strong> : par WhatsApp, SMS, ou en copiant le message dans votre messagerie.
			</p>
			<form class="invite-mail" method="POST" action="?/inviter" use:enhance={prepare}>
				<label>Prénom (facultatif) <input name="firstName" maxlength="60" placeholder="Sophie" /></label>
				<label>E-mail (facultatif) <input name="email" type="email" placeholder="prenom@exemple.fr" autocomplete="off" /></label>
				<label>
					Rôle
					<select name="role">
						<option value="member">Membre</option>
						<option value="admin">Administrateur</option>
					</select>
				</label>
				<button class="btn btn-primary" disabled={busy}>Créer le lien d'invitation</button>
			</form>
		{/if}
		{#if data.invitations.length}
			<h3 class="small muted">Invitations en attente</h3>
		{/if}
		{#each data.invitations as inv (inv.id)}
			<div class="stack invite">
				<div class="spread">
					<div class="link-box">
						<code>{inv.link}</code>
						<div class="muted small">
							{inv.role === 'admin' ? 'Administrateur' : 'Membre'} · valable jusqu'au {fmt(inv.expiresAt)}
						</div>
					</div>
					<form method="POST" action="?/revoquer" use:enhance>
						<input type="hidden" name="id" value={inv.id} />
						<button class="btn btn-sm btn-danger">Révoquer</button>
					</form>
				</div>
				<SendLink compact message={familyInviteMessage(inv.link, data.household?.name ?? '', '', data.user?.name ?? '')} />
			</div>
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

	{#if data.aiQuota}
		<section class="card stack">
			<h2>Crédits IA de la famille</h2>
			{#if data.aiQuota.unlimited}
				<p class="small">Illimités (famille du superutilisateur). Utilisés aujourd'hui : {data.aiQuota.used.toLocaleString('fr-FR')}.</p>
			{:else}
				<div class="quota-bar" role="progressbar" aria-valuemin="0" aria-valuemax={data.aiQuota.limit} aria-valuenow={Math.min(data.aiQuota.used, data.aiQuota.limit)}>
					<span style="width: {data.aiQuota.limit ? Math.min(100, (data.aiQuota.used / data.aiQuota.limit) * 100) : 100}%" class:full={data.aiQuota.exhausted}></span>
				</div>
				<p class="small">
					<strong>{data.aiQuota.used.toLocaleString('fr-FR')}</strong> sur {data.aiQuota.limit.toLocaleString('fr-FR')} crédits utilisés aujourd'hui.
					{data.aiQuota.limit === 0
						? "Forfait IA désactivé pour votre famille."
						: data.aiQuota.exhausted
						? `Forfait IA désactivé jusqu'à cette nuit à ${data.aiQuota.resetLabel}.`
						: `Le compteur repart à zéro cette nuit à ${data.aiQuota.resetLabel}.`}
				</p>
				<p class="muted small">
					Une numérisation de recette ≈ 35 crédits, une image ≈ 70, une demande d'idées ≈ 40. Quand ils sont utilisés, l'IA se
					met en pause et tout le reste de l'appli continue de fonctionner.
				</p>
			{/if}
		</section>
	{/if}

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
			<span class="badge {data.bindings.groq ? '' : 'badge-neutral'}">IA de secours (Groq) {data.bindings.groq ? 'OK' : 'non configurée'}</span>
		</div>
		<p class="muted small">Modèle vision : <code>{data.models.vision}</code><br />Modèle texte : <code>{data.models.text}</code><br />Modèle image : <code>{data.models.image}</code></p>
	</section>
</div>

<style>
	.invite-mail {
		display: grid;
		grid-template-columns: 1fr 1fr auto;
		gap: 0.5rem;
		align-items: end;
	}
	@media (max-width: 600px) {
		.invite-mail {
			grid-template-columns: 1fr;
		}
	}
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
	.owner-link {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		text-decoration: none;
		color: inherit;
		border-left: 4px solid var(--accent);
	}
	.owner-link > span {
		display: flex;
		flex-direction: column;
	}
	.quota-bar {
		height: 10px;
		border-radius: 5px;
		background: var(--bg-app);
		overflow: hidden;
	}
	.quota-bar span {
		display: block;
		height: 100%;
		background: var(--primary);
	}
	.quota-bar span.full {
		background: var(--status-urgent);
	}
</style>
