<script lang="ts">
	import { FREE_DAILY_NEURONS, WORKERS_PAID_MONTHLY } from '$lib/ai-usage';
	import type { loadAiUsage } from '$lib/server/ai-usage';

	type Usage = Awaited<ReturnType<typeof loadAiUsage>>;
	let { usage }: { usage: Usage } = $props();

	type Key = 'today' | 'week' | 'month';
	const TABS: { key: Key; label: string }[] = [
		{ key: 'today', label: "Aujourd'hui" },
		{ key: 'week', label: '7 jours' },
		{ key: 'month', label: 'Ce mois-ci' }
	];
	let tab = $state<Key>('today');
	const p = $derived(usage[tab]);
	const pct = $derived(p.limit ? Math.round((p.neurons / p.limit) * 100) : 0);
	const level = $derived(pct >= 80 ? 'high' : pct >= 50 ? 'mid' : 'low');

	const n = (x: number) => Math.round(x).toLocaleString('fr-FR');
	const usd = (x: number) => x.toLocaleString('fr-FR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
	// Heure locale du navigateur (le serveur est en UTC) : calculée après hydratation
	let resetTime = $state('minuit UTC');
	$effect(() => {
		resetTime = new Date(usage.resetAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
	});
	const dayLabel = (d: string) => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

	/** Échelle du graphique : au moins la limite gratuite, pour que la ligne reste visible */
	const max = $derived(Math.max(FREE_DAILY_NEURONS * 1.15, ...usage.daily.map((d) => d.neurons)));
	const limitPos = $derived((FREE_DAILY_NEURONS / max) * 100);
	let hover = $state<number | null>(null);
	const hovered = $derived(hover === null ? null : usage.daily[hover]);

	const ADVICE = {
		ok: { title: "L'offre gratuite suffit", text: 'Votre consommation reste confortablement sous la limite quotidienne.' },
		attention: {
			title: 'À surveiller',
			text: "Vous approchez de la limite certains jours. Au-delà, l'IA refuse les demandes jusqu'au lendemain."
		},
		pro: {
			title: "L'offre payante devient intéressante",
			text: "Vous atteignez souvent la limite gratuite : l'offre Workers Paid lève ce blocage."
		}
	} as const;
	const advice = $derived(ADVICE[usage.advice]);
</script>

<section class="card stack" aria-labelledby="ai-usage-title">
	<div class="spread">
		<h2 id="ai-usage-title">Consommation de l'IA</h2>
		<div class="tabs" role="tablist" aria-label="Période">
			{#each TABS as t (t.key)}
				<button
					type="button"
					role="tab"
					aria-selected={tab === t.key}
					class="tab"
					class:on={tab === t.key}
					onclick={() => (tab = t.key)}>{t.label}</button
				>
			{/each}
		</div>
	</div>

	<div class="hero">
		<div>
			<div class="big">{n(p.neurons)} <span class="unit">neurones</span></div>
			<div class="muted small">
				sur {n(p.limit)} gratuits
				{#if tab !== 'today'}({p.days} jours × {n(FREE_DAILY_NEURONS)}){/if}
				· {p.calls} appel{p.calls > 1 ? 's' : ''} à l'IA
			</div>
		</div>
		<div class="pct {level}">{pct} %</div>
	</div>
	<div
		class="gauge"
		role="meter"
		aria-valuemin="0"
		aria-valuemax={p.limit}
		aria-valuenow={Math.round(p.neurons)}
		aria-label="Part de l'allocation gratuite utilisée"
	>
		<div class="fill {level}" style:width="{Math.min(100, pct)}%"></div>
	</div>

	{#if tab === 'today'}
		<p class="small">
			Il reste <strong>{n(usage.remaining)} neurones</strong> aujourd'hui. Le compteur repart à zéro à {resetTime}.
		</p>
		{#if usage.leftToday.some((l) => l.left !== null)}
			<ul class="left small">
				{#each usage.leftToday as l (l.feature)}
					{#if l.left !== null}
						<li>≈ <strong>{l.left}</strong> {l.label} <span class="muted">(≈ {n(l.avg ?? 0)} neurones l'unité)</span></li>
					{/if}
				{/each}
			</ul>
		{/if}
	{/if}

	<table class="small feat">
		<caption class="sr-only">Détail par fonction</caption>
		<thead><tr><th>Fonction</th><th>Appels</th><th>Neurones</th><th>Moyenne</th></tr></thead>
		<tbody>
			{#each p.byFeature as f (f.feature)}
				<tr>
					<td>{f.label}</td>
					<td class="num">{f.calls}</td>
					<td class="num">{n(f.neurons)}</td>
					<td class="num">{f.calls ? n(f.avg) : '–'}</td>
				</tr>
			{/each}
		</tbody>
	</table>

	<div class="stack-sm">
		<h3 class="small">30 derniers jours</h3>
		<div class="chart" role="img" aria-label="Neurones consommés par jour sur 30 jours, comparés à la limite gratuite de {n(FREE_DAILY_NEURONS)} par jour">
			<div class="limit" style:bottom="{limitPos}%"><span>limite gratuite</span></div>
			{#each usage.daily as d, i (d.day)}
				<button
					type="button"
					class="col"
					onmouseenter={() => (hover = i)}
					onmouseleave={() => (hover = null)}
					onfocus={() => (hover = i)}
					onblur={() => (hover = null)}
					aria-label="{dayLabel(d.day)} : {n(d.neurons)} neurones"
				>
					<span class="bar" class:over={d.neurons >= FREE_DAILY_NEURONS} style:height="{(d.neurons / max) * 100}%"></span>
				</button>
			{/each}
		</div>
		<div class="axis muted small">
			<span>{dayLabel(usage.daily[0].day)}</span>
			<span class="tip" aria-live="polite">
				{#if hovered}<strong>{dayLabel(hovered.day)}</strong> : {n(hovered.neurons)} neurones · {hovered.calls} appel{hovered.calls > 1 ? 's' : ''}{/if}
			</span>
			<span>aujourd'hui</span>
		</div>
	</div>

	<div class="advice {usage.advice}">
		<strong>{advice.title}</strong>
		<p class="small">{advice.text}</p>
		<p class="small">
			Sur l'offre Workers Paid ({WORKERS_PAID_MONTHLY} $ par mois), vos 30 derniers jours auraient coûté
			<strong>{usd(WORKERS_PAID_MONTHLY + usage.paidEstimate)}</strong>
			({WORKERS_PAID_MONTHLY} $ d'abonnement{usage.paidEstimate > 0 ? ` + ${usd(usage.paidEstimate)} de dépassement` : ', aucun dépassement'}).
			Les 10 000 neurones quotidiens restent offerts, puis 0,011 $ les 1 000.
		</p>
	</div>

	<p class="muted small">
		Votre foyer : {n(usage.mineToday)} neurones aujourd'hui, {n(usage.mineMonth)} ce mois-ci. Le quota est commun à tous les
		foyers de l'appli. Chiffres estimés d'après la grille tarifaire de Cloudflare ; le tableau de bord Cloudflare (Workers AI)
		fait foi.
	</p>
</section>

<style>
	.tabs {
		display: inline-flex;
		background: var(--bg-app);
		border: 1px solid var(--border-subtle);
		border-radius: 999px;
		padding: 2px;
	}
	.tab {
		border: 0;
		background: none;
		padding: 0.35rem 0.8rem;
		border-radius: 999px;
		font: inherit;
		font-size: 0.85rem;
		color: var(--text-muted);
		cursor: pointer;
		min-height: 36px;
	}
	.tab.on {
		background: var(--primary);
		color: #fff;
		font-weight: 600;
	}
	.hero {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
	}
	.big {
		font-family: var(--font-display);
		font-size: 2rem;
		font-weight: 700;
		line-height: 1.1;
	}
	.unit {
		font-size: 1rem;
		font-weight: 500;
		color: var(--text-muted);
	}
	.pct {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.4rem;
	}
	.pct.low { color: var(--primary-text); }
	.pct.mid { color: var(--accent-text); }
	.pct.high { color: var(--status-urgent); }
	.gauge {
		height: 12px;
		border-radius: 999px;
		background: var(--border-subtle);
		overflow: hidden;
	}
	.fill {
		height: 100%;
		border-radius: 999px;
		transition: width 0.4s;
	}
	.fill.low { background: var(--primary); }
	.fill.mid { background: var(--accent); }
	.fill.high { background: var(--status-urgent); }
	.left {
		margin: 0;
		padding-left: 1.1rem;
	}
	.feat {
		width: 100%;
		border-collapse: collapse;
	}
	.feat th {
		text-align: left;
		font-weight: 600;
		color: var(--text-muted);
	}
	.feat th:not(:first-child),
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.feat td,
	.feat th {
		padding: 0.35rem 0;
		border-bottom: 1px solid var(--border-subtle);
	}
	h3 {
		margin: 0;
		font-weight: 600;
	}
	.chart {
		position: relative;
		height: 140px;
		display: flex;
		align-items: flex-end;
		gap: 2px;
		border-bottom: 1px solid var(--border-subtle);
	}
	.col {
		flex: 1;
		height: 100%;
		display: flex;
		align-items: flex-end;
		border: 0;
		padding: 0;
		background: none;
		cursor: default;
	}
	.col:hover,
	.col:focus-visible {
		background: var(--primary-soft);
		outline: none;
	}
	.bar {
		display: block;
		width: 100%;
		min-height: 0;
		background: var(--primary);
		border-radius: 4px 4px 0 0;
	}
	.bar.over {
		background: var(--accent);
	}
	.limit {
		position: absolute;
		left: 0;
		right: 0;
		border-top: 2px dashed var(--text-muted);
		pointer-events: none;
		z-index: 1;
	}
	.limit span {
		position: absolute;
		left: 0;
		top: -1.25rem;
		font-size: 0.7rem;
		border-radius: 4px;
		color: var(--text-muted);
		background: var(--bg-card);
		padding: 0 0.25rem;
	}
	.axis {
		display: flex;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.tip {
		text-align: center;
		flex: 1;
	}
	.advice {
		border-radius: 12px;
		padding: 0.8rem 1rem;
		border: 1px solid var(--border-subtle);
	}
	.advice p {
		margin: 0.3rem 0 0;
	}
	.advice.ok { background: var(--primary-soft); }
	.advice.attention,
	.advice.pro { background: var(--accent-soft); border-color: var(--accent); }
	.stack-sm {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
