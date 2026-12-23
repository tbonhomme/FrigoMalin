<script lang="ts">
	import AnnouncementCard from './AnnouncementCard.svelte';

	/** Fenêtre d'annonce : s'ouvre seule, et une fois fermée ne revient plus pour ce compte */
	let {
		announcement
	}: {
		announcement: {
			id: string;
			title: string;
			body: string;
			buttonLabel: string | null;
			buttonUrl: string | null;
			householdId: string | null;
			authorName: string | null;
		};
	} = $props();
	const from = $derived(
		announcement.householdId ? `${announcement.authorName ?? 'Votre administrateur'}, pour toute la famille` : 'L’équipe FrigoMalin'
	);
	let dialog: HTMLDialogElement | undefined = $state();
	let closed = $state<string | null>(null);

	$effect(() => {
		if (dialog && closed !== announcement.id && !dialog.open) dialog.showModal();
	});

	function close() {
		const id = announcement.id;
		closed = id;
		dialog?.close();
		// keepalive : l'envoi aboutit même si le bouton ouvre une autre page
		fetch('/api/annonces', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }), keepalive: true }).catch(
			() => {}
		);
	}
</script>

<dialog bind:this={dialog} class="annonce-dialog" aria-labelledby="annonce-titre" oncancel={(e) => { e.preventDefault(); close(); }}>
	<AnnouncementCard title={announcement.title} body={announcement.body} buttonLabel={announcement.buttonLabel} buttonUrl={announcement.buttonUrl} {from} onclose={close} />
</dialog>

<style>
	.annonce-dialog {
		width: min(460px, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		border: none;
		border-radius: var(--radius-card);
		background: var(--bg-card);
		color: var(--text-main);
		padding: 1.5rem 1.25rem;
		overflow: auto;
	}
	.annonce-dialog::backdrop {
		background: rgba(15, 23, 42, 0.55);
	}
</style>
