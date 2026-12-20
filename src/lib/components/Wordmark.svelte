<script lang="ts">
	let { size = 1.25 }: { size?: number } = $props();
</script>

<span class="wordmark" style:font-size="{size}rem"><span class="frigo">Frigo</span><span class="malin">Malin</span></span>

<style>
	.wordmark {
		font-family: var(--font-display);
		font-weight: 800;
		letter-spacing: -0.01em;
	}
	.frigo {
		color: var(--primary);
	}
	.malin {
		color: var(--accent);
	}
</style>
