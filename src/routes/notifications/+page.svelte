<script lang="ts">
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import KeyRound from '@lucide/svelte/icons/key-round';

	let { data } = $props();

	function when(iso: string) {
		const d = new Date(iso);
		const mins = Math.round((Date.now() - d.getTime()) / 60_000);
		if (mins < 1) return "à l'instant";
		if (mins < 60) return `il y a ${mins} min`;
		const today = new Date().toDateString() === d.toDateString();
		const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
		return today ? `aujourd'hui à ${time}` : `${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} à ${time}`;
	}
</script>

<svelte:head><title>Notifications · FrigoMalin</title></svelte:head>

<div class="stack">
	<h1>Notifications</h1>
	<p class="muted small">Les ajouts au stock et à la liste de courses faits dans votre famille, et les demandes de mot de passe,, sur les {data.days} derniers jours.</p>

	{#if data.items.length}
		<ul class="list card">
			{#each data.items as n (n.id)}
				<li class:unread={n.unread}>
					<a href={n.kind === 'stock' ? '/stock' : n.kind === 'compte' ? '/admin' : '/courses'}>
						<span class="ico" class:courses={n.kind === 'courses'}>
							{#if n.kind === 'stock'}<Refrigerator size={18} />{:else if n.kind === 'compte'}<KeyRound size={18} />{:else}<ShoppingCart size={18} />{/if}
						</span>
						<span class="txt">
							<span><strong>{n.mine ? 'Vous' : n.actorName}</strong> {n.mine ? n.text.replace(/^a /, 'avez ') : n.text}</span>
							<span class="muted small">{when(n.createdAt)}</span>
						</span>
						{#if n.unread}<span class="dot dot-urgent" aria-label="non lue"></span>{/if}
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="card muted">Rien de neuf pour l'instant. Quand un membre de la famille ajoutera un article, vous le verrez ici.</p>
	{/if}
</div>

<style>
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow: hidden;
	}
	.list li + li {
		border-top: 1px solid var(--border-subtle);
	}
	.list a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		color: inherit;
		text-decoration: none;
	}
	.list a:hover {
		background: var(--bg-app);
	}
	.unread {
		background: var(--primary-soft);
	}
	.ico {
		flex: none;
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		background: #7cb342;
		color: #fff;
	}
	.ico.courses {
		background: #0097a7;
	}
	.txt {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
	}
</style>
