<script lang="ts">
	/**
	 * Progression de la lecture d'une recette par l'IA.
	 * L'envoi de la photo est mesuré réellement ; la lecture par l'IA, qui ne
	 * renvoie pas d'avancement, est estimée (approche 95 % sans l'atteindre).
	 */
	let { percent, label, image }: { percent: number; label: string; image: string | null } = $props();
	const shown = $derived(Math.max(0, Math.min(100, Math.round(percent))));
</script>

<div class="progress stack" role="status" aria-live="polite">
	<div class="row top">
		{#if image}
			<div class="frame" aria-hidden="true">
				<img src={image} alt="" />
				<span class="beam"></span>
			</div>
		{/if}
		<div class="text">
			<div class="spread">
				<strong>{label}</strong>
				<span class="num pct">{shown} %</span>
			</div>
			<div
				class="bar"
				role="progressbar"
				aria-label="Lecture de la recette"
				aria-valuemin="0"
				aria-valuemax="100"
				aria-valuenow={shown}
			>
				<span class="fill" style="width: {shown}%"></span>
			</div>
			<p class="small muted">Cela prend en général 10 à 30 secondes. Vous pouvez rester sur la page.</p>
		</div>
	</div>
</div>

<style>
	.progress {
		background: var(--bg-card);
		border-radius: var(--radius-btn);
		padding: 0.75rem;
	}
	.top {
		align-items: center;
		gap: 0.75rem;
	}
	.text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		min-width: 0;
	}
	.text p {
		margin: 0;
	}
	.pct {
		font-weight: 700;
		color: var(--accent-text);
	}
	.frame {
		position: relative;
		flex: none;
		width: 64px;
		height: 64px;
		border-radius: 10px;
		overflow: hidden;
		box-shadow: 0 0 0 2px var(--accent);
	}
	.frame img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.beam {
		position: absolute;
		left: 0;
		right: 0;
		height: 30%;
		background: linear-gradient(to bottom, transparent, rgba(249, 115, 22, 0.55), transparent);
		animation: scan 1.6s ease-in-out infinite alternate;
	}
	.bar {
		height: 10px;
		border-radius: 9999px;
		background: var(--accent-soft);
		overflow: hidden;
	}
	.fill {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: repeating-linear-gradient(
			-45deg,
			var(--accent) 0 10px,
			var(--accent-hover) 10px 20px
		);
		background-size: 28px 28px;
		animation: stripes 0.8s linear infinite;
		transition: width 0.4s ease-out;
	}
	@keyframes scan {
		from {
			top: -30%;
		}
		to {
			top: 100%;
		}
	}
	@keyframes stripes {
		to {
			background-position: 28px 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.beam,
		.fill {
			animation: none;
		}
	}
</style>
