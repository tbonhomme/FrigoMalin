<script lang="ts">
	import {
		GRADES,
		LEVEL_LABELS,
		NOVA_TEXT,
		NUTRIENTS,
		NUTRIENT_LABELS,
		gradeText,
		type NutrientLevels,
		type Nutriscore
	} from '$lib/nutrition';

	let {
		grade,
		nova = null,
		levels = {}
	}: { grade: Nutriscore | null; nova?: number | null; levels?: NutrientLevels } = $props();

	const text = $derived(gradeText(grade));
	const known = $derived(grade && (GRADES as readonly string[]).includes(grade));
	const shownLevels = $derived(NUTRIENTS.filter((n) => levels[n]));
</script>

<section class="nutri stack" aria-labelledby="nutri-title">
	<h3 id="nutri-title">Est-ce bon pour la santé ?</h3>
	{#if known}
		<div class="scale" role="img" aria-label="Nutri-Score {grade?.toUpperCase()}">
			{#each GRADES as g (g)}
				<span class="g g-{g}" class:on={g === grade}>{g.toUpperCase()}</span>
			{/each}
		</div>
		<p class="verdict"><strong>Nutri-Score {grade?.toUpperCase()}</strong> : {text}</p>
	{:else if text}
		<p class="muted small">{text}</p>
	{:else}
		<p class="muted small">Nutri-Score non renseigné pour ce produit dans Open Food Facts.</p>
	{/if}

	{#if nova}
		<p class="nova nova-{nova}"><span class="nova-badge">NOVA {nova}</span> {NOVA_TEXT[nova]}</p>
	{/if}

	{#if shownLevels.length}
		<ul class="levels">
			{#each shownLevels as n (n)}
				<li><span class="dot lv-{levels[n]}" aria-hidden="true"></span>{NUTRIENT_LABELS[n]} : {LEVEL_LABELS[levels[n]!]}</li>
			{/each}
		</ul>
	{/if}
	<p class="muted tiny">Source : Open Food Facts. Notes calculées par la base collaborative, à titre indicatif.</p>
</section>

<style>
	.nutri h3 {
		margin: 0;
	}
	.scale {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 4px;
		border-radius: 12px;
		background: var(--bg-card);
		border: 1px solid var(--border-subtle);
		align-self: flex-start;
	}
	.g {
		display: grid;
		place-items: center;
		width: 34px;
		height: 38px;
		border-radius: 8px;
		color: #fff;
		font-weight: 800;
		font-size: 1rem;
		opacity: 0.35;
	}
	.g.on {
		width: 46px;
		height: 52px;
		font-size: 1.5rem;
		opacity: 1;
		box-shadow: 0 0 0 3px #fff, 0 0 0 5px currentColor;
	}
	.g-a { background: #038141; color: #038141; }
	.g-b { background: #85bb2f; color: #85bb2f; }
	.g-c { background: #fecb02; color: #fecb02; }
	.g-d { background: #ee8100; color: #ee8100; }
	.g-e { background: #e63e11; color: #e63e11; }
	.g {
		-webkit-text-fill-color: #fff;
	}
	.g-c {
		-webkit-text-fill-color: #3b2f00;
	}
	.verdict {
		margin: 0;
	}
	.nova {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.92rem;
	}
	.nova-badge {
		font-weight: 700;
		font-size: 0.8rem;
		padding: 0.15rem 0.5rem;
		border-radius: 6px;
		color: #fff;
		background: #00aa00;
	}
	.nova-2 .nova-badge { background: #b8a200; }
	.nova-3 .nova-badge { background: #e67e00; }
	.nova-4 .nova-badge { background: #e60000; }
	.levels {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.3rem 1rem;
		font-size: 0.9rem;
	}
	.levels li {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.dot {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		flex: none;
	}
	.lv-low { background: #038141; }
	.lv-moderate { background: #fecb02; }
	.lv-high { background: #e63e11; }
	.tiny {
		font-size: 0.75rem;
		margin: 0;
	}
</style>
