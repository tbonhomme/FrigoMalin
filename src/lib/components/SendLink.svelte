<script lang="ts">
	import Copy from '@lucide/svelte/icons/copy';
	import Mail from '@lucide/svelte/icons/mail';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { mailtoUrl, smsUrl, whatsappUrl, type ShareMessage } from '$lib/access';

	/** Envoi d'un lien sans serveur d'e-mail : c'est l'administrateur qui l'envoie, par le moyen de son choix. */
	let { message, compact = false }: { message: ShareMessage; compact?: boolean } = $props();

	let copied = $state<'lien' | 'message' | null>(null);
	const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	async function copy(what: 'lien' | 'message') {
		try {
			await navigator.clipboard.writeText(what === 'lien' ? message.link : message.body);
			copied = what;
			setTimeout(() => (copied = null), 2500);
		} catch {
			/* presse-papiers refusé : le lien reste affiché et sélectionnable */
		}
	}

	async function share() {
		try {
			await navigator.share({ title: message.subject, text: message.body });
		} catch {
			/* partage annulé */
		}
	}
</script>

<div class="send" class:compact>
	{#if !compact}
		<p class="title"><strong>{message.title}</strong> : le lien est prêt. Envoyez-le vous-même, FrigoMalin n'envoie pas d'e-mail.</p>
		<code class="link">{message.link}</code>
	{/if}
	<div class="buttons">
		<button type="button" class="btn btn-sm btn-primary" onclick={() => copy('message')}>
			<Copy size={16} />
			{copied === 'message' ? 'Message copié ✓' : 'Copier le message'}
		</button>
		<button type="button" class="btn btn-sm" onclick={() => copy('lien')}>
			<Copy size={16} />
			{copied === 'lien' ? 'Lien copié ✓' : 'Copier le lien'}
		</button>
		{#if canShare}
			<button type="button" class="btn btn-sm" onclick={share}><Share2 size={16} /> Partager…</button>
		{/if}
		<a class="btn btn-sm" href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /> WhatsApp</a>
		<a class="btn btn-sm" href={smsUrl(message)}><Smartphone size={16} /> SMS</a>
		<a class="btn btn-sm" href={mailtoUrl(message)}><Mail size={16} /> Ma messagerie</a>
	</div>
	{#if !compact}
		<p class="small muted">
			« Ma messagerie » ouvre Outlook, Gmail ou Mail s'il est installé sur cet appareil ; sinon, copiez le message et
			collez-le dans votre messagerie habituelle (Gmail dans le navigateur, par exemple){message.to ? `, pour ${message.to}` : ''}.
		</p>
	{/if}
</div>

<style>
	.send {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		padding: 0.9rem 1rem;
		border-radius: var(--radius-btn);
		background: var(--primary-soft);
		border: 1px solid var(--border-subtle);
	}
	.send.compact {
		padding: 0;
		background: none;
		border: 0;
	}
	.title {
		margin: 0;
	}
	.link {
		word-break: break-all;
		font-size: 0.85rem;
		user-select: all;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.buttons :global(.btn) {
		flex-direction: row;
		gap: 0.35rem;
	}
	p.small {
		margin: 0;
	}
</style>
