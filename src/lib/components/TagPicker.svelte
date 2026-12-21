<script lang="ts">
	import { TAG_GROUPS, normalizeTags } from '$lib/recipe-tags';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	let { tags = $bindable([]) }: { tags?: string[] } = $props();

	const secondary = TAG_GROUPS.filter((g) => !g.primary);
	let showMore = $state(false);
	const hasSecondary = $derived(secondary.some((g) => g.tags.some((t) => tags.includes(t.key))));

	function toggle(key: string) {
		tags = normalizeTags(tags.includes(key) ? tags.filter((t) => t !== key) : [...tags, key]);
	}
</script>

<fieldset class="stack tags">
	<legend><h2>Catégories</h2></legend>
	<p class="muted small">Choisissez-en autant que vous voulez, par exemple « Salé » et « Apéro ».</p>
	{#each TAG_GROUPS as group (group.id)}
		{#if group.primary || showMore || hasSecondary}
			<div class="group">
				<span class="small muted group-label">{group.label}</span>
				<div class="chips">
					{#each group.tags as t (t.key)}
						<button
							type="button"
							class="chip"
							class:on={tags.includes(t.key)}
							aria-pressed={tags.includes(t.key)}
							onclick={() => toggle(t.key)}
						>
							<span aria-hidden="true">{t.emoji}</span>
							{t.label}
						</button>
					{/each}
				</div>
			</div>
		{/if}
	{/each}
	{#if !showMore && !hasSecondary}
		<button type="button" class="btn btn-sm btn-ghost more" onclick={() => (showMore = true)}>
			<ChevronDown size={16} /> Plus de catégories (régime, pratique, occasion…)
		</button>
	{/if}
</fieldset>

<style>
	.tags {
		border: none;
		padding: 0;
		margin: 0;
	}
	legend {
		padding: 0;
	}
	legend h2 {
		margin: 0;
	}
	.tags p {
		margin: 0;
	}
	.group {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.group-label {
		font-weight: 600;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.3rem 0.7rem;
		border-radius: 9999px;
		border: 1.5px solid var(--border-subtle);
		background: var(--bg-card);
		color: var(--text-main);
		font: inherit;
		font-size: 0.875rem;
		cursor: pointer;
	}
	.chip.on {
		border-color: var(--primary);
		background: var(--primary-soft);
		color: var(--primary-text);
		font-weight: 600;
	}
	.more {
		align-self: flex-start;
	}
</style>
