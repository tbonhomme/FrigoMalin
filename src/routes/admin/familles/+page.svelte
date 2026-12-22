<script lang="ts">
	import { enhance } from '$app/forms';
	import Mail from '@lucide/svelte/icons/mail';
	import BellRing from '@lucide/svelte/icons/bell-ring';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Check from '@lucide/svelte/icons/check';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import X from '@lucide/svelte/icons/x';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import { formatClosureDate } from '$lib/closure';

	let { data, form } = $props();

	let filter = $state<'toutes' | 'attente' | 'prevenues'>('toutes');
	const shown = $derived(
		filter === 'prevenues'
			? data.families.filter((f) => f.closureAt)
			: filter === 'attente'
				? data.families.filter((f) => f.pendingSince)
				: data.families
	);
	const notified = $derived(data.families.filter((f) => f.closureAt).length);
	const pending = $derived(data.families.filter((f) => f.pendingSince).length);

	// Lien de mot de passe : la messagerie s'ouvre avec l'e-mail rédigé
	const openMail: import('@sveltejs/kit').SubmitFunction = () => {
		return async ({ result, update }) => {
			await update();
			if (result.type === 'success' && typeof result.data?.mailto === 'string') window.location.href = result.data.mailto;
		};
	};
	let copied = $state(false);

	const fmt = (iso: string | null) =>
		iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : 'jamais';
</script>

<svelte:head><title>Toutes les familles · FrigoMalin</title></svelte:head>

<div class="stack">
	<a class="small" href="/admin">← Administration</a>
	<h1>Toutes les familles</h1>
	<p class="muted">
		{data.families.length} foyer{data.families.length > 1 ? 's' : ''} inscrit{data.families.length > 1 ? 's' : ''} (hors démo).
		Les nouvelles familles attendent votre <strong>validation</strong>. Pour fermer un foyer : <strong>prévenez-le</strong> (message dans son appli et e-mail préparé), attendez le délai, puis
		supprimez-le. Seuls le nom, les membres et les dates sont affichés, jamais le contenu des foyers.
	</p>
	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}
	{#if form?.resetLink}
		<p class="row small reset-link">
			<code>{form.resetLink}</code>
			<button
				class="btn btn-sm"
				onclick={async () => {
					await navigator.clipboard.writeText(form.resetLink);
					copied = true;
				}}>{copied ? 'Copié ✓' : 'Copier'}</button
			>
		</p>
	{/if}

	{#if data.resetRequests.length}
		<section class="card stack">
			<h2 class="row"><KeyRound size={20} /> Mots de passe oubliés</h2>
			{#each data.resetRequests as r (r.userId)}
				<div class="row spread">
					<span><strong>{r.name}</strong> <span class="muted small">{r.email} · {fmt(r.at)}</span></span>
					<form method="POST" action="?/motdepasse" use:enhance={openMail}>
						<input type="hidden" name="userId" value={r.userId} />
						<button class="btn btn-sm btn-primary">Envoyer un lien</button>
					</form>
				</div>
			{/each}
		</section>
	{/if}

	<section class="card stack">
		<h2 class="row"><Sparkles size={20} /> Crédits IA</h2>
		<p class="small muted">
			Le compte Cloudflare offre 10 000 crédits (neurones) par jour pour toutes les familles. Une numérisation ≈ 35, une image ≈ 70,
			des idées ≈ 40. Quand une famille a utilisé ses crédits du jour, l'IA se met en pause pour elle jusqu'à la nuit, le
			reste de l'appli continue. Votre famille n'a pas de limite.
		</p>
		<form method="POST" action="?/creditsDefaut" use:enhance class="row credits">
			<label>
				Par famille et par jour
				<input name="limit" type="number" min="0" step="50" value={data.aiDefault} required />
			</label>
			<button class="btn btn-primary">Enregistrer</button>
		</form>
	</section>

	<div class="row filters" role="radiogroup" aria-label="Filtre">
		<button type="button" role="radio" aria-checked={filter === 'toutes'} class="btn btn-sm" class:btn-primary={filter === 'toutes'} onclick={() => (filter = 'toutes')}>
			Toutes ({data.families.length})
		</button>
		<button type="button" role="radio" aria-checked={filter === 'attente'} class="btn btn-sm" class:btn-primary={filter === 'attente'} onclick={() => (filter = 'attente')}>
			À valider ({pending})
		</button>
		<button type="button" role="radio" aria-checked={filter === 'prevenues'} class="btn btn-sm" class:btn-primary={filter === 'prevenues'} onclick={() => (filter = 'prevenues')}>
			Prévenues ({notified})
		</button>
	</div>

	{#each shown as f (f.id)}
		<section class="card stack family" class:closing={f.closureAt} class:pending={f.pendingSince}>
			<div class="spread">
				<h2>{f.name}</h2>
				{#if f.mine}
					<span class="badge badge-neutral">votre foyer</span>
				{:else if f.pendingSince}
					<span class="badge badge-accent">à valider</span>
				{:else if f.due}
					<span class="badge badge-due">délai écoulé</span>
				{:else if f.closureAt}
					<span class="badge badge-accent">fermeture le {formatClosureDate(f.closureAt)}</span>
				{/if}
			</div>
			<p class="small muted">
				Créé le {fmt(f.createdAt)} · dernière connexion : {fmt(f.lastSeen)} · {f.members.length} membre{f.members.length > 1 ? 's' : ''}
			</p>
			<form method="POST" action="?/credits" use:enhance class="row credits small">
				<input type="hidden" name="id" value={f.id} />
				<span>
					IA aujourd'hui : <strong>{f.aiUsed.toLocaleString('fr-FR')}</strong>
					{#if f.mine}(illimitée){:else}/ {(f.aiLimit ?? data.aiDefault).toLocaleString('fr-FR')}{/if}
				</span>
				{#if !f.mine}
					<input
						name="limit"
						type="number"
						min="0"
						step="50"
						value={f.aiLimit ?? ''}
						placeholder="défaut ({data.aiDefault})"
						aria-label="Crédits IA par jour de {f.name}"
					/>
					<button class="btn btn-sm">OK</button>
				{/if}
			</form>
			<ul class="members small">
				{#each f.members as m (m.email)}
					<li>{m.name} <span class="muted">{m.email}</span>{#if m.role === 'admin'} <span class="badge badge-neutral">admin</span>{/if}</li>
				{/each}
			</ul>

			{#if !f.mine && f.pendingSince}
				<div class="row actions">
					<form method="POST" action="?/valider" use:enhance>
						<input type="hidden" name="id" value={f.id} />
						<button class="btn btn-primary"><Check size={16} /> Valider l'inscription</button>
					</form>
					<details>
						<summary class="btn btn-danger"><X size={16} /> Refuser…</summary>
						<form method="POST" action="?/refuser" use:enhance class="stack inner">
							<input type="hidden" name="id" value={f.id} />
							<p class="small">Supprime la famille et les comptes de ses membres. La famille n'est pas prévenue.</p>
							<button class="btn btn-danger">Refuser et supprimer</button>
						</form>
					</details>
				</div>
			{:else if !f.mine}
				{#if !f.closureAt}
					<details>
						<summary class="btn btn-sm"><BellRing size={16} /> Prévenir de la fermeture</summary>
						<form method="POST" action="?/prevenir" use:enhance class="stack inner">
							<input type="hidden" name="id" value={f.id} />
							<label>
								Message affiché dans leur appli et repris dans l'e-mail
								<textarea name="message" rows="4" maxlength="1000">{data.defaultMessage}</textarea>
							</label>
							<label class="days">
								Suppression possible dans
								<span class="row"><input type="number" name="days" min="1" max="365" value={data.closureDays} /> jours</span>
							</label>
							<button class="btn btn-accent"><BellRing size={16} /> Prévenir « {f.name} »</button>
						</form>
					</details>
				{:else}
					<div class="notice small">
						<strong>Prévenu le {fmt(f.closureNoticeAt)}</strong> : « {f.closureMessage} »
					</div>
					<div class="row actions">
						{#if f.mailto}
							<a class="btn btn-sm" href={f.mailto}><Mail size={16} /> E-mail aux membres</a>
						{/if}
						<form method="POST" action="?/annuler" use:enhance>
							<input type="hidden" name="id" value={f.id} />
							<button class="btn btn-sm btn-ghost"><Undo2 size={16} /> Annuler la fermeture</button>
						</form>
					</div>
					<details>
						<summary class="btn btn-sm btn-danger"><Trash2 size={16} /> Supprimer le foyer…</summary>
						<form method="POST" action="?/supprimer" use:enhance class="stack inner">
							<input type="hidden" name="id" value={f.id} />
							{#if !f.due}
								<p class="alert small" role="alert">
									Le délai annoncé court jusqu'au {formatClosureDate(f.closureAt)}. Supprimez avant seulement si la famille est
									d'accord.
								</p>
							{/if}
							<p class="small">
								Efface définitivement le foyer, son stock, ses recettes, ses photos, ses repas, ses courses, et les comptes des
								membres qui n'ont pas d'autre foyer. Cette action ne peut pas être annulée.
							</p>
							<label>
								Recopiez le nom du foyer pour confirmer
								<input name="confirm" autocomplete="off" placeholder={f.name} required />
							</label>
							<button class="btn btn-danger"><Trash2 size={16} /> Supprimer définitivement</button>
						</form>
					</details>
				{/if}
			{/if}
		</section>
	{:else}
		<p class="muted">Aucun foyer à afficher.</p>
	{/each}
</div>

<style>
	.family.pending {
		border-left: 4px solid var(--accent);
	}
	.family.closing {
		border-left: 4px solid var(--status-soon);
	}
	.badge-due {
		background: var(--status-urgent);
		color: #fff;
	}
	.members {
		margin: 0;
		padding-left: 1.1rem;
	}
	details summary {
		list-style: none;
		display: inline-flex;
		cursor: pointer;
	}
	details summary::-webkit-details-marker {
		display: none;
	}
	.inner {
		margin-top: 0.75rem;
	}
	.days input {
		width: 6rem;
	}
	.notice {
		background: var(--bg-app);
		border-radius: var(--radius-btn);
		padding: 0.6rem 0.8rem;
	}
	.actions {
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.credits {
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.5rem;
	}
	.credits input[type='number'] {
		width: 9rem;
	}
	.filters {
		gap: 0.5rem;
	}
	.reset-link code {
		word-break: break-all;
		flex: 1;
	}
</style>
