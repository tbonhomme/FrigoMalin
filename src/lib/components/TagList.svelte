<script lang="ts">
	import { tagInfo } from '$lib/recipe-tags';
	let { tags, max = Infinity }: { tags: string[]; max?: number } = $props();
	const shown = $derived(tags.slice(0, max));
	const extra = $derived(tags.length - shown.length);
</script>

{#if tags.length}
	<ul class="tag-list" aria-label="Catégories">
		{#each shown as key (key)}
			{const t = $derived(tagInfo(key))}
			{#if t}<li><span aria-hidden="true">{t.emoji}</span> {t.label}</li>{/if}
		{/each}
		{#if extra > 0}<li class="extra">+{extra}</li>{/if}
	</ul>
{/if}

<style>
	.tag-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.tag-list li {
		font-size: 0.75rem;
		padding: 0.1rem 0.5rem;
		border-radius: 9999px;
		background: var(--primary-soft);
		color: var(--primary-text);
		white-space: nowrap;
	}
	.tag-list .extra {
		background: var(--bg-app);
		color: var(--text-muted);
	}
</style>
