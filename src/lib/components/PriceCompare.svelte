<script lang="ts">
	import type { PriceComparison } from '$lib/price-compare';

	let { barcode, onprices }: { barcode: string; onprices?: (data: PriceComparison) => void } = $props();

	let phase = $state<'loading' | 'ready' | 'error'>('loading');
	let data = $state<PriceComparison | null>(null);
	let message = $state('');

	$effect(() => {
		const code = barcode;
		phase = 'loading';
		const ctrl = new AbortController();
		fetch(`/api/prix/${encodeURIComponent(code)}`, { signal: ctrl.signal })
			.then(async (res) => {
				const body = (await res.json().catch(() => null)) as { message?: string } | null;
				if (!res.ok) throw new Error(body?.message ?? 'Comparaison des prix impossible');
				data = body as PriceComparison;
				phase = 'ready';
				onprices?.(data);
			})
			.catch((e) => {
				if (ctrl.signal.aborted) return;
				message = e instanceof Error ? e.message : 'Comparaison des prix impossible';
				phase = 'error';
			});
		return () => ctrl.abort();
	});

	const euro = (n: number) => n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
	const when = (iso: string, days: number) =>
		days === 0
			? "aujourd'hui"
			: days === 1
				? 'hier'
				: days < 60
					? `il y a ${days} jours`
					: new Date(iso + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
</script>

<section class="prices stack" aria-labelledby="prices-title" aria-busy={phase === 'loading'}>
	<h3 id="prices-title">Prix dans les grandes enseignes</h3>

	{#if phase === 'loading'}
		<p class="muted small">Recherche des prix relevés…</p>
	{:else if phase === 'error'}
		<p class="alert small" role="alert">{message}</p>
	{:else if data}
		{#if !data.prices.length}
			<p class="none">Pas de prix disponible pour ce produit.</p>
		{/if}
		<ul class="list">
			{#each data.prices as p (p.key)}
				<li class:stale={p.stale} class:best={p.cheapest}>
					<div class="who">
						<strong>{p.label}</strong>
						{#if p.cheapest}<span class="badge">Le moins cher</span>{/if}
						<div class="muted small">
							{[p.store, p.city].filter(Boolean).join(' · ')}{p.store || p.city ? ' · ' : ''}{when(p.date, p.ageDays)}
							{#if p.stale}<span class="old">prix ancien</span>{/if}
						</div>
					</div>
					<div class="amount">
						<span class="price">{euro(p.price)}</span>
						{#if p.discounted}
							<span class="small promo"
								>promo{p.priceWithoutDiscount ? ` (au lieu de ${euro(p.priceWithoutDiscount)})` : ''}</span
							>
						{/if}
					</div>
				</li>
			{/each}
			{#if data.prices.length}
				{#each data.missing as label (label)}
					<li class="missing">
						<strong>{label}</strong>
						<span class="muted small">Pas de prix disponible</span>
					</li>
				{/each}
			{/if}
		</ul>
		<p class="muted small note">
			Prix relevés par les consommateurs sur Open Prices (Open Food Facts) : ils peuvent varier d'un magasin à l'autre.
			{#if data.prices.some((p) => p.stale)}« Prix ancien » : relevé il y a plus de 6 mois.{/if}
		</p>
	{/if}
</section>

<style>
	.prices {
		border-top: 1px solid var(--border-subtle);
		padding-top: 0.75rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.75rem;
		padding: 0.55rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 12px;
	}
	li.best {
		border-color: var(--primary);
		background: var(--primary-soft);
	}
	li.stale .price {
		color: var(--text-muted);
	}
	li.missing {
		background: var(--bg-app);
	}
	.amount {
		text-align: right;
		display: flex;
		flex-direction: column;
	}
	.price {
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 1.1rem;
		font-variant-numeric: tabular-nums;
	}
	.promo {
		color: var(--accent-text);
	}
	.old {
		margin-left: 0.35rem;
		color: var(--accent-text);
		font-weight: 600;
	}
	.none {
		margin: 0;
		font-weight: 600;
	}
	.note {
		margin: 0;
	}
</style>
