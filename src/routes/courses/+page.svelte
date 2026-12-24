<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { formatQuantity, UNIT_CHOICES } from '$lib/units';
	import { ZONE_LABELS } from '$lib/labels';
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import Refrigerator from '@lucide/svelte/icons/refrigerator';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import Clock from '@lucide/svelte/icons/clock';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import Heart from '@lucide/svelte/icons/heart';
	import Check from '@lucide/svelte/icons/check';
	import { splitSuggestions } from '$lib/frequent';

	let { data, form } = $props();

	const current = $derived(data.items.filter((i) => !i.later));
	const todo = $derived(current.filter((i) => !i.checked));
	const done = $derived(current.filter((i) => i.checked));
	const later = $derived(data.items.filter((i) => i.later));

	// Mes articles : favoris (cœur) et articles achetés souvent
	const suggestions = $derived(splitSuggestions(data.frequent));
	const inList = $derived(new Set(current.filter((i) => !i.checked).map((i) => i.nameKey)));
	const favoriteKeys = $derived(new Set(data.frequent.filter((f) => f.favorite).map((f) => f.nameKey)));
	const missingFavorites = $derived(suggestions.favorites.filter((f) => !inList.has(f.nameKey)).length);
	let manage = $state(false);

	// Liste partagée : on se resynchronise régulièrement pour voir les achats des autres membres
	onMount(() => {
		const id = setInterval(() => {
			if (document.visibilityState === 'visible' && !document.querySelector('form :focus')) void invalidateAll();
		}, 15_000);
		return () => clearInterval(id);
	});
</script>

<svelte:head><title>Courses · FrigoMalin</title></svelte:head>

<div class="stack page">
	<h1>Liste de courses</h1>

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}<p class="alert alert-ok" role="status">{form.ok}</p>{/if}

	<section class="card stack">
		<h2 class="row"><CalendarDays size={20} strokeWidth={1.75} /> D'après l'agenda</h2>
		<p class="muted small">Seuls les ingrédients manquants ou en quantité insuffisante dans votre stock sont ajoutés.</p>
		<div class="row">
			<form method="POST" action="?/generer" use:enhance>
				<input type="hidden" name="from" value={data.ranges.current.from} />
				<input type="hidden" name="to" value={data.ranges.current.to} />
				<button class="btn btn-accent">Cette semaine</button>
			</form>
			<form method="POST" action="?/generer" use:enhance>
				<input type="hidden" name="from" value={data.ranges.next.from} />
				<input type="hidden" name="to" value={data.ranges.next.to} />
				<button class="btn">Semaine prochaine</button>
			</form>
		</div>
	</section>

	<form method="POST" action="?/ajouter" class="card add" use:enhance>
		<input name="name" placeholder="Ajouter un article…" required maxlength="120" aria-label="Article" />
		<input name="quantity" type="number" step="any" min="0" inputmode="decimal" placeholder="Qté" aria-label="Quantité" />
		<select name="unit" aria-label="Unité">
			{#each UNIT_CHOICES as u (u.value)}<option value={u.value}>{u.label}</option>{/each}
		</select>
		<select name="zone" aria-label="Zone de rangement">
			{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
		</select>
		<button class="btn btn-primary btn-icon" aria-label="Ajouter"><Plus size={18} /></button>
		<label class="later-opt small">
			<input type="checkbox" name="later" value="1" /> À acheter prochainement
		</label>
	</form>

	<section class="card stack mine" aria-labelledby="mes-articles">
		<div class="spread">
			<h2 class="row" id="mes-articles"><Heart size={20} strokeWidth={1.75} /> Mes articles</h2>
			{#if missingFavorites}
				<form method="POST" action="?/ajouterFavoris" use:enhance>
					<button class="btn btn-sm btn-accent">Ajouter mes {missingFavorites} favori{missingFavorites > 1 ? 's' : ''}</button>
				</form>
			{/if}
		</div>
		{#if !suggestions.favorites.length && !suggestions.frequent.length}
			<p class="muted small">
				Appuyez sur le <Heart size={13} /> d'un article de la liste pour le garder en favori. Les articles que vous rangez
				souvent apparaîtront aussi ici : un appui suffira pour les remettre dans la liste.
			</p>
		{/if}
		{#each [{ title: 'Favoris', list: suggestions.favorites }, { title: 'Souvent achetés', list: suggestions.frequent }] as group (group.title)}
			{#if group.list.length}
				<div class="stack group">
					<h3 class="small muted">{group.title}</h3>
					<div class="chips">
						{#each group.list as f (f.id)}
							<span class="chip" class:in={inList.has(f.nameKey)}>
								<form method="POST" action="?/ajouterArticle" use:enhance>
									<input type="hidden" name="id" value={f.id} />
									<button
										class="chip-add"
										disabled={inList.has(f.nameKey)}
										aria-label={inList.has(f.nameKey) ? `${f.name} : déjà dans la liste` : `Ajouter ${f.name} à la liste`}
									>
										{#if inList.has(f.nameKey)}<Check size={14} />{:else}<Plus size={14} />{/if}
										{f.name}
										{#if f.quantity != null}<span class="muted num">{formatQuantity(f.quantity, f.unit)}</span>{/if}
									</button>
								</form>
								<form method="POST" action="?/favori" use:enhance>
									<input type="hidden" name="fid" value={f.id} />
									<button class="heart" class:on={f.favorite} aria-pressed={f.favorite} aria-label="{f.favorite ? 'Retirer' : 'Mettre'} {f.name} {f.favorite ? 'des' : 'en'} favoris">
										<Heart size={15} />
									</button>
								</form>
							</span>
						{/each}
					</div>
				</div>
			{/if}
		{/each}
		{#if data.frequent.length}
			<button type="button" class="link small" onclick={() => (manage = !manage)} aria-expanded={manage}>
				{manage ? 'Fermer' : `Gérer mes articles (${data.frequent.length})`}
			</button>
			{#if manage}
				<ul class="list manage">
					{#each data.frequent as f (f.id)}
						<li>
							<form method="POST" action="?/favori" use:enhance>
								<input type="hidden" name="fid" value={f.id} />
								<button class="heart" class:on={f.favorite} aria-pressed={f.favorite} aria-label="{f.favorite ? 'Retirer' : 'Mettre'} {f.name} {f.favorite ? 'des' : 'en'} favoris">
									<Heart size={16} />
								</button>
							</form>
							<div class="name">
								<span>{f.name}</span>
								<span class="muted small">{f.timesBought ? `acheté ${f.timesBought} fois` : 'jamais rangé'}</span>
							</div>
							<form method="POST" action="?/oublier" use:enhance>
								<input type="hidden" name="id" value={f.id} />
								<button class="btn btn-icon btn-ghost" aria-label="Oublier {f.name}" title="Oublier cet article"><X size={16} /></button>
							</form>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</section>

	<section class="card">
		{#if current.length === 0 && later.length}
			<p class="empty">Rien à acheter pour l'instant. Les articles mis de côté sont plus bas.</p>
		{/if}
		{#if data.items.length === 0}
			<p class="empty">La liste est vide. Planifiez des repas puis générez la liste, ou ajoutez des articles à la main.</p>
		{/if}
		<ul class="list">
			{#each [...todo, ...done] as item (item.id)}
				<li class:checked={item.checked}>
					<form method="POST" action="?/cocher" use:enhance class="check">
						<input type="hidden" name="id" value={item.id} />
						<button class="tick" role="checkbox" aria-checked={item.checked} aria-label="{item.checked ? 'Décocher' : 'Cocher'} {item.name}">
							{#if item.checked}✓{/if}
						</button>
					</form>
					<div class="name">
						<span>{item.name}</span>
						{#if item.quantity != null}<span class="muted num small">{formatQuantity(item.quantity, item.unit)}</span>{/if}
					</div>
					<form method="POST" action="?/favori" use:enhance>
						<input type="hidden" name="id" value={item.id} />
						<button
							class="heart"
							class:on={favoriteKeys.has(item.nameKey)}
							aria-pressed={favoriteKeys.has(item.nameKey)}
							aria-label="{favoriteKeys.has(item.nameKey) ? 'Retirer' : 'Mettre'} {item.name} {favoriteKeys.has(item.nameKey) ? 'des' : 'en'} favoris"
							title="Favori"
						>
							<Heart size={16} />
						</button>
					</form>
					<form method="POST" action="?/zone" use:enhance>
						<input type="hidden" name="id" value={item.id} />
						<select name="zone" value={item.zone} class="zone" aria-label="Zone de rangement de {item.name}" onchange={(e) => e.currentTarget.form?.requestSubmit()}>
							{#each Object.entries(ZONE_LABELS) as [value, label] (value)}<option {value}>{label}</option>{/each}
						</select>
					</form>
					{#if !item.checked}
						<form method="POST" action="?/plustard" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-icon btn-ghost" title="À acheter prochainement" aria-label="Mettre {item.name} de côté : à acheter prochainement"><Clock size={16} /></button>
						</form>
					{/if}
					<form method="POST" action="?/supprimer" use:enhance>
						<input type="hidden" name="id" value={item.id} />
						<button class="btn btn-icon btn-ghost" aria-label="Supprimer {item.name}"><X size={16} /></button>
					</form>
				</li>
			{/each}
		</ul>
	</section>

	{#if later.length}
		<section class="card stack later">
			<h2 class="row"><Clock size={20} strokeWidth={1.75} /> À acheter prochainement <span class="badge badge-neutral">{later.length}</span></h2>
			<p class="muted small">Articles mis de côté pour une prochaine fois. Remettez-les dans la liste le jour des courses.</p>
			<ul class="list">
				{#each later as item (item.id)}
					<li>
						<div class="name">
							<span>{item.name}</span>
							{#if item.quantity != null}<span class="muted num small">{formatQuantity(item.quantity, item.unit)}</span>{/if}
						</div>
						<form method="POST" action="?/plustard" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-sm" aria-label="Remettre {item.name} dans la liste de courses"><Undo2 size={16} /> Dans la liste</button>
						</form>
						<form method="POST" action="?/supprimer" use:enhance>
							<input type="hidden" name="id" value={item.id} />
							<button class="btn btn-icon btn-ghost" aria-label="Supprimer {item.name}"><X size={16} /></button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if done.length}
		<form method="POST" action="?/ranger" use:enhance class="sticky">
			<button class="btn btn-primary wide"><Refrigerator size={18} /> Ranger les {done.length} article(s) achetés dans le stock</button>
		</form>
	{/if}
</div>

<style>
	.page {
		max-width: 760px;
		margin: 0 auto;
	}
	.add {
		display: grid;
		grid-template-columns: 1fr 80px 110px 130px auto;
		gap: 0.4rem;
		padding: 0.6rem;
	}
	@media (max-width: 600px) {
		.add {
			grid-template-columns: 1fr 70px auto;
		}
		.add select {
			grid-row: 2;
		}
		.add select[name='unit'] {
			grid-column: 1 / 2;
		}
		.add select[name='zone'] {
			grid-column: 2 / 4;
		}
	}
	.later-opt {
		grid-column: 1 / -1;
		flex-direction: row;
		align-items: center;
		gap: 0.4rem;
		font-weight: 400;
		color: var(--text-muted);
	}
	.later {
		background: var(--bg-app);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.45rem 0;
		border-top: 1px solid var(--border-subtle);
	}
	.list li:first-child {
		border-top: none;
	}
	.tick {
		width: 28px;
		height: 28px;
		border-radius: 8px;
		border: 2px solid var(--border-subtle);
		background: var(--bg-card);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
		display: grid;
		place-items: center;
		padding: 0;
	}
	.checked .tick {
		background: var(--primary);
		border-color: var(--primary);
	}
	.name {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.5rem;
		align-items: baseline;
	}
	.checked .name span:first-child {
		text-decoration: line-through;
		color: var(--text-muted);
	}
	.zone {
		min-height: 36px;
		padding: 0.2rem 0.5rem;
		font-size: 0.8125rem;
		width: auto;
	}
	.sticky {
		position: sticky;
		bottom: calc(4.75rem + env(safe-area-inset-bottom));
	}
	@media (min-width: 900px) {
		.sticky {
			bottom: 1rem;
		}
	}
	.group h3 {
		margin: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		border: 1.5px solid var(--border-subtle);
		border-radius: 9999px;
		background: var(--bg-card);
		padding-right: 0.15rem;
	}
	.chip.in {
		opacity: 0.6;
	}
	.chip-add {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		border: none;
		background: none;
		font: inherit;
		font-size: 0.9rem;
		color: var(--text-main);
		padding: 0.35rem 0.3rem 0.35rem 0.7rem;
		min-height: 36px;
		cursor: pointer;
	}
	.chip-add:disabled {
		cursor: default;
	}
	.heart {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: none;
		border-radius: 50%;
		background: none;
		color: var(--text-muted);
		cursor: pointer;
		padding: 0;
	}
	.heart.on {
		color: #e11d48;
	}
	.heart.on :global(svg) {
		fill: currentColor;
	}
	.link {
		align-self: flex-start;
		background: none;
		border: none;
		padding: 0;
		color: var(--primary-text);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}
	.wide {
		width: 100%;
		box-shadow: 0 6px 20px rgba(31, 41, 55, 0.15);
	}
</style>
