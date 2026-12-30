<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDay } from '$lib/dates';
	import { SLOT_LABELS } from '$lib/labels';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import Plus from '@lucide/svelte/icons/plus';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import CalendarPlus from '@lucide/svelte/icons/calendar-plus';
	import { googleCalendarLink, googleSubscribeLink } from '$lib/calendar';

	let { data, form } = $props();

	const slots = ['midi', 'soir'] as const;
	let editing = $state<string | null>(null);
	let mode = $state<'recette' | 'note'>('recette');
	/** Valeur de la liste des recettes ; NEW = créer une recette à la volée */
	const NEW = '__nouvelle__';
	let choice = $state('');

	const planOf = (date: string, slot: string) => data.plans.find((p) => p.date === date && p.slot === slot);
	const range = $derived({
		from: data.today > data.days[0] && data.today <= data.days[6] ? data.today : data.days[0],
		to: data.days[6]
	});
	const weekLabel = $derived(
		`${formatDay(data.days[0], { day: 'numeric', month: 'long' })} – ${formatDay(data.days[6], { day: 'numeric', month: 'long', year: 'numeric' })}`
	);
	const isPast = (d: string) => d < data.today;

	const googleLink = (plan: NonNullable<ReturnType<typeof planOf>>) =>
		googleCalendarLink({
			id: plan.id,
			date: plan.date,
			slot: plan.slot,
			title: plan.recipeTitle ?? plan.note ?? 'Repas',
			servings: plan.servings,
			url: plan.recipeId ? `${data.origin}/recettes/${plan.recipeId}` : null
		});
	let copied = $state(false);
	async function copyFeed() {
		if (!data.feedUrl) return;
		await navigator.clipboard?.writeText(data.feedUrl);
		copied = true;
		setTimeout(() => (copied = false), 2500);
	}

	function open(date: string, slot: string) {
		editing = `${date}|${slot}`;
		mode = 'recette';
		choice = data.recipes.length ? '' : NEW;
	}
</script>

<svelte:head><title>Agenda · FrigoMalin</title></svelte:head>

<div class="stack">
	<div class="spread">
		<h1>Agenda de la semaine</h1>
		<form method="POST" action="?/courses" use:enhance>
			<input type="hidden" name="from" value={range.from} />
			<input type="hidden" name="to" value={range.to} />
			<button class="btn btn-accent"><ShoppingCart size={18} strokeWidth={2} /> Générer la liste de courses</button>
		</form>
	</div>

	<nav class="week row" aria-label="Changer de semaine">
		<a class="btn btn-icon" href="?semaine={data.prevWeek}" aria-label="Semaine précédente"><ChevronLeft size={18} /></a>
		<strong class="week-label">{weekLabel}</strong>
		<a class="btn btn-icon" href="?semaine={data.nextWeek}" aria-label="Semaine suivante"><ChevronRight size={18} /></a>
		<a class="btn btn-sm btn-ghost" href="/agenda">Aujourd'hui</a>
	</nav>

	{#if form?.message}<p class="alert" role="alert">{form.message}</p>{/if}
	{#if form?.ok}
		<p class="alert alert-ok" role="status">
			{form.ok}
			{#if form?.courses}<a href="/courses">Voir la liste</a>{/if}
			{#if form?.newRecipeId}<a href="/recettes/{form.newRecipeId}/modifier">Compléter la recette</a>{/if}
		</p>
	{/if}

	<div class="days">
		{#each data.days as day (day)}
			<section class="card day" class:today={day === data.today} class:past={isPast(day)}>
				<h2>{formatDay(day, { weekday: 'long', day: 'numeric' })}</h2>
				{#each slots as slot (slot)}
					{const plan = $derived(planOf(day, slot))}
					{const key = $derived(`${day}|${slot}`)}
					<div class="slot">
						<div class="slot-label small muted">{SLOT_LABELS[slot]}</div>
						{#if editing === key}
							<form
								method="POST"
								action="?/planifier"
								class="stack"
								use:enhance={() =>
									async ({ result, update }) => {
										if (result.type === 'success') editing = null;
										await update();
									}}
							>
								<input type="hidden" name="date" value={day} />
								<input type="hidden" name="slot" value={slot} />
								<div class="seg" role="radiogroup" aria-label="Type de repas">
									<button type="button" class:active={mode === 'recette'} onclick={() => (mode = 'recette')}>Recette</button>
									<button type="button" class:active={mode === 'note'} onclick={() => (mode = 'note')}>Note</button>
								</div>
								{#if mode === 'recette'}
									<select name="recipeId" required aria-label="Recette" bind:value={choice}>
										<option value="">Choisir une recette…</option>
										<option value={NEW}>+ Nouvelle recette…</option>
										{#each data.recipes as r (r.id)}<option value={r.id}>{r.title}</option>{/each}
									</select>
									{#if choice === NEW}
										<!-- svelte-ignore a11y_autofocus -->
										<input name="newTitle" maxlength="200" required autofocus placeholder="Nom de la recette (ex. Gratin de courgettes)" aria-label="Nom de la nouvelle recette" />
										<p class="small muted hint">La recette est ajoutée au carnet. Vous pourrez y mettre les ingrédients et les étapes plus tard.</p>
									{/if}
									<label class="inline small">Personnes <input type="number" name="servings" min="1" max="30" placeholder="selon la recette" /></label>
								{:else}
									<input name="note" maxlength="200" required placeholder="Restes, pizza, chez mamie…" aria-label="Note de repas" />
								{/if}
								<div class="row">
									<button class="btn btn-sm btn-primary">Valider</button>
									<button type="button" class="btn btn-sm" onclick={() => (editing = null)}>Annuler</button>
								</div>
							</form>
						{:else if plan}
							<div class="meal" class:done={plan.done}>
								<div class="meal-title">
									{#if plan.recipeId}
										<a href="/recettes/{plan.recipeId}">{plan.recipeTitle}</a>
									{:else if plan.recipeTitle === null && plan.note === null}
										<span class="muted">Recette supprimée</span>
									{:else}
										<span>{plan.note}</span>
									{/if}
									{#if plan.servings}<span class="badge badge-neutral">{plan.servings} pers.</span>{/if}
									{#if plan.done}<span class="badge"><Check size={12} /> Réalisé</span>{/if}
								</div>
								<div class="row actions">
									{#if !plan.done}
										<form method="POST" action="?/realise" use:enhance>
											<input type="hidden" name="id" value={plan.id} />
											<button class="btn btn-sm" title="Déduire les ingrédients du stock"><Check size={14} /> Cuisiné</button>
										</form>
									{/if}
									{#if plan.recipeTitle || plan.note}
										<a
											class="btn btn-icon btn-ghost"
											href={googleLink(plan)}
											target="_blank"
											rel="noopener noreferrer"
											aria-label="Ajouter à Google Agenda"
											title="Ajouter à Google Agenda"><CalendarPlus size={16} /></a
										>
									{/if}
									<button class="btn btn-sm btn-ghost" onclick={() => open(day, slot)}>Changer</button>
									<form method="POST" action="?/vider" use:enhance>
										<input type="hidden" name="id" value={plan.id} />
										<button class="btn btn-icon btn-ghost" aria-label="Vider le créneau"><X size={16} /></button>
									</form>
								</div>
							</div>
						{:else}
							<button class="add" onclick={() => open(day, slot)}><Plus size={16} /> Ajouter</button>
						{/if}
					</div>
				{/each}
			</section>
		{/each}
	</div>

	<section class="card stack gcal" aria-labelledby="gcal-title">
		<h2 class="row" id="gcal-title"><CalendarPlus size={20} strokeWidth={1.75} /> Dans Google Agenda</h2>
		<p class="small muted">
			Chaque repas a un bouton <CalendarPlus size={13} /> pour l'ajouter à votre Google Agenda. Vous pouvez aussi y
			<strong>abonner</strong> tout l'agenda des repas : ils apparaissent seuls, et les changements suivent (Google met à jour
			l'agenda abonné quelques fois par jour).
		</p>
		{#if data.feedUrl}
			<div class="row wrap">
				<a class="btn btn-primary" href={googleSubscribeLink(data.feedUrl)} target="_blank" rel="noopener noreferrer"
					><CalendarPlus size={18} /> S'abonner dans Google Agenda</a
				>
				<button type="button" class="btn" onclick={copyFeed}>{copied ? 'Lien copié ✓' : 'Copier le lien'}</button>
			</div>
			<details class="small">
				<summary>Le bouton ne marche pas ?</summary>
				<ol>
					<li>Copiez le lien ci-dessus.</li>
					<li>Sur un ordinateur, ouvrez Google Agenda, puis à gauche « Autres agendas » › « + » › « À partir de l'URL ».</li>
					<li>Collez le lien et validez. L'agenda « Repas » apparaît aussi sur le téléphone.</li>
				</ol>
				<p class="muted">Ce lien est privé : toute personne qui le connaît voit vos repas planifiés. En cas de doute, créez-en un nouveau.</p>
				<div class="row wrap">
					<form method="POST" action="?/calendrier" use:enhance><button class="btn btn-sm">Nouveau lien</button></form>
					<form method="POST" action="?/calendrierStop" use:enhance><button class="btn btn-sm btn-ghost">Supprimer le lien</button></form>
				</div>
			</details>
		{:else}
			<form method="POST" action="?/calendrier" use:enhance>
				<button class="btn btn-primary"><CalendarPlus size={18} /> Relier l'agenda des repas à Google Agenda</button>
			</form>
		{/if}
	</section>

	{#if !data.recipes.length}
		<p class="muted small">Astuce : ajoutez des recettes au <a href="/recettes">carnet</a> pour les planifier et générer vos courses automatiquement.</p>
	{/if}
</div>

<style>
	.wrap {
		flex-wrap: wrap;
	}
	.gcal ol {
		padding-left: 1.2rem;
		margin: 0.5rem 0;
	}
	.week-label {
		min-width: 14rem;
		text-align: center;
	}
	.days {
		display: grid;
		gap: 0.75rem;
		grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
	}
	.day {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.day h2 {
		text-transform: capitalize;
	}
	.day.today {
		border-color: var(--primary);
		box-shadow: 0 0 0 1px var(--primary);
	}
	.day.past {
		opacity: 0.75;
	}
	.slot {
		border-top: 1px solid var(--border-subtle);
		padding-top: 0.5rem;
	}
	.slot-label {
		text-transform: uppercase;
		letter-spacing: 0.04em;
		font-weight: 600;
		margin-bottom: 0.25rem;
	}
	.meal-title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
		font-weight: 500;
	}
	.meal.done .meal-title a,
	.meal.done .meal-title > span:first-child {
		text-decoration: line-through;
		color: var(--text-muted);
	}
	.actions {
		margin-top: 0.25rem;
		gap: 0.25rem;
	}
	.add {
		display: flex;
		align-items: center;
		gap: 0.3rem;
		width: 100%;
		min-height: 40px;
		border: 1px dashed var(--border-subtle);
		border-radius: var(--radius-btn);
		background: transparent;
		color: var(--text-muted);
		font: 500 0.875rem var(--font-body);
		padding: 0 0.75rem;
		cursor: pointer;
	}
	.add:hover {
		border-color: var(--primary);
		color: var(--primary-text);
	}
	.seg {
		display: flex;
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-btn);
		overflow: hidden;
	}
	.seg button {
		flex: 1;
		border: none;
		background: transparent;
		padding: 0.4rem;
		font: 500 0.875rem var(--font-body);
		color: var(--text-muted);
		cursor: pointer;
	}
	.seg button.active {
		background: var(--primary-soft);
		color: var(--primary-text);
	}
	.inline {
		flex-direction: row;
		align-items: center;
		gap: 0.5rem;
		font-weight: 400;
	}
	.hint {
		margin: 0;
	}
	.inline input {
		max-width: 140px;
	}
</style>
