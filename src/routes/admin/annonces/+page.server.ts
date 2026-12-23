import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad, RequestEvent } from './$types';
import { isOwner, requireUser } from '$lib/server/guards';
import { createAnnouncement, deleteAnnouncement, listAnnouncements, stopAnnouncement, type AnnouncementScope } from '$lib/server/announcements';
import { announcementState, parseAnnouncement } from '$lib/announcements';

/**
 * Annonces. Deux portées :
 * - « toutes » : FrigoMalin à toutes les familles, réservé au superutilisateur ;
 * - « famille » : un administrateur à sa famille active, et à elle seule.
 * La portée est toujours recalculée côté serveur : un administrateur ne peut pas viser une autre famille.
 */
function access(event: Pick<RequestEvent, 'locals' | 'platform' | 'url'>) {
	const { locals, platform, url } = event;
	const user = requireUser(locals, url);
	const owner = isOwner(locals, platform?.env);
	const h = locals.household;
	const familyAdmin = h && h.role === 'admin' && !h.demoExpiresAt && !h.pendingSince ? h : null;
	if (!owner && !familyAdmin) error(403, 'Réservé aux administrateurs de famille');
	return { user, owner, familyAdmin, db: locals.db };
}

function scopeFrom(raw: unknown, a: ReturnType<typeof access>): AnnouncementScope {
	if (raw === 'toutes') {
		if (!a.owner) error(403, 'Seul le superutilisateur peut écrire à toutes les familles');
		return null;
	}
	if (!a.familyAdmin) error(403, "Vous n'administrez pas cette famille");
	return a.familyAdmin.id;
}

export const load: PageServerLoad = async (event) => {
	const a = access(event);
	const portee = event.url.searchParams.get('portee') === 'famille' || !a.owner ? 'famille' : 'toutes';
	const scope = scopeFrom(portee, a);
	const now = new Date();
	return {
		portee,
		canAll: a.owner,
		canFamily: Boolean(a.familyAdmin),
		familyName: a.familyAdmin?.name ?? null,
		me: a.user.name,
		items: (await listAnnouncements(a.db, scope)).map((x) => ({
			id: x.id,
			title: x.title,
			body: x.body,
			buttonLabel: x.buttonLabel,
			buttonUrl: x.buttonUrl,
			startsAt: x.startsAt.toISOString(),
			endsAt: x.endsAt?.toISOString() ?? null,
			state: announcementState(x, now),
			views: x.views
		}))
	};
};

export const actions: Actions = {
	creer: async (event) => {
		const a = access(event);
		const form = await event.request.formData();
		const scope = scopeFrom(form.get('portee'), a);
		const input = parseAnnouncement(form);
		if (typeof input === 'string') return fail(400, { message: input });
		await createAnnouncement(a.db, a.user.id, scope, a.user.name, input);
		const later = input.startsAt.getTime() > Date.now() + 60_000;
		const who = scope ? 'chaque membre de la famille' : 'chaque personne';
		return {
			ok: later
				? 'Annonce programmée : elle s’ouvrira chez chacun, vous compris, à partir de la date de début.'
				: `Annonce diffusée : elle s’ouvre chez vous maintenant, et ${who} la verra à sa prochaine visite.`
		};
	},
	arreter: async (event) => {
		const a = access(event);
		const form = await event.request.formData();
		await stopAnnouncement(a.db, String(form.get('id') ?? ''), scopeFrom(form.get('portee'), a));
		return { ok: 'Annonce arrêtée : elle ne s’affiche plus.' };
	},
	supprimer: async (event) => {
		const a = access(event);
		const form = await event.request.formData();
		await deleteAnnouncement(a.db, String(form.get('id') ?? ''), scopeFrom(form.get('portee'), a));
		return { ok: 'Annonce supprimée.' };
	}
};
