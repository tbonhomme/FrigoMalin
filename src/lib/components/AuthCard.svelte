<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, subtitle, children }: { title: string; subtitle?: string; children: Snippet } = $props();
</script>

<div class="wrap">
	<img class="logo" src="/logo.png" alt="FrigoMalin" width="240" height="180" />
	<section class="card stack">
		<h1>{title}</h1>
		{#if subtitle}<p class="muted">{subtitle}</p>{/if}
		{@render children()}
	</section>
</div>

<style>
	.wrap {
		max-width: 420px;
		margin: 1rem auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1rem;
	}
	.logo {
		width: 200px;
		height: auto;
	}
	.card {
		width: 100%;
	}
</style>
