<script lang="ts">
	import { onMount } from 'svelte';
	import Megaphone from '@lucide/svelte/icons/megaphone';
	import { CHANGELOG, CHANGE_KIND_LABELS } from '$lib/changelog';
	import { changelogSeen } from '$lib/changelog-seen.svelte';

	// Ce qui était nouveau à l'arrivée sur la page reste mis en avant pendant la visite
	let unseenIds = $state<Set<string>>(new Set());

	onMount(() => {
		changelogSeen.init();
		const seenIndex = CHANGELOG.findIndex((e) => e.id === changelogSeen.seenId);
		const firstVisit = changelogSeen.seenId === null;
		unseenIds = new Set(
			CHANGELOG.slice(0, firstVisit ? 1 : seenIndex === -1 ? CHANGELOG.length : seenIndex).map((e) => e.id)
		);
		changelogSeen.markAllSeen();
	});

	const fmtDate = (iso: string) =>
		new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
</script>

<svelte:head><title>Nouveautés · FrigoMalin</title></svelte:head>

<div class="stack page">
	<div>
		<h1 class="row"><Megaphone size={24} strokeWidth={1.75} /> Nouveautés</h1>
		<p class="muted">Les dernières améliorations de FrigoMalin, de la plus récente à la plus ancienne.</p>
	</div>

	<ol class="timeline">
		{#each CHANGELOG as entry (entry.id)}
			<li class="card stack entry" class:fresh={unseenIds.has(entry.id)}>
				<div class="spread meta">
					<span class="small muted">
						<time datetime={entry.date}>{fmtDate(entry.date)}</time> · version {entry.version}
					</span>
					{#if unseenIds.has(entry.id)}<span class="badge-new">Nouveau pour vous</span>{/if}
				</div>
				<h2>{entry.title}</h2>
				<p class="muted">{entry.summary}</p>
				<ul class="changes">
					{#each entry.changes as change, i (i)}
						<li>
							<span class="kind kind-{change.kind}">{CHANGE_KIND_LABELS[change.kind]}</span>
							<span>
								{change.text}
								{#if change.href}<a class="small" href={change.href}>Voir →</a>{/if}
							</span>
						</li>
					{/each}
				</ul>
			</li>
		{/each}
	</ol>
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0 0 0 1.25rem;
		border-left: 2px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
	.entry {
		position: relative;
	}
	.entry::before {
		content: '';
		position: absolute;
		left: calc(-1.25rem - 7px);
		top: 1.35rem;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--primary);
		border: 2px solid var(--bg-app);
	}
	.entry.fresh {
		border-color: var(--accent);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.entry.fresh::before {
		background: var(--accent);
	}
	.meta {
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.badge-new {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--accent-text);
		background: var(--accent-soft);
		border-radius: 9999px;
		padding: 0.15rem 0.6rem;
	}
	.changes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.changes li {
		display: flex;
		gap: 0.6rem;
		align-items: baseline;
	}
	.kind {
		flex: none;
		font-size: 0.6875rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.03em;
		border-radius: 6px;
		padding: 0.1rem 0.45rem;
		min-width: 6.5rem;
		text-align: center;
	}
	.kind-nouveau {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	.kind-amelioration {
		background: var(--accent-soft);
		color: var(--accent-text);
	}
	.kind-correction {
		background: var(--bg-app);
		color: var(--text-muted);
	}
	@media (max-width: 480px) {
		.changes li {
			flex-direction: column;
			gap: 0.2rem;
		}
		.kind {
			min-width: 0;
		}
	}
</style>
