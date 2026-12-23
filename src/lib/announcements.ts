/** Annonces du superutilisateur : validation et état, partagés entre serveur et navigateur */

export interface AnnouncementInput {
	title: string;
	body: string;
	buttonLabel: string | null;
	buttonUrl: string | null;
	startsAt: Date;
	endsAt: Date | null;
}

export type AnnouncementState = 'programmee' | 'en-cours' | 'terminee' | 'arretee';

export const ANNOUNCEMENT_STATE_LABELS: Record<AnnouncementState, string> = {
	programmee: 'Programmée',
	'en-cours': 'En cours',
	terminee: 'Terminée',
	arretee: 'Arrêtée'
};

/** Adresse de bouton acceptée : une page de l'appli (/…) ou un site en https */
export function safeButtonUrl(raw: string): string | null {
	const url = raw.trim();
	if (!url) return null;
	if (url.startsWith('/') && !url.startsWith('//')) return url.slice(0, 500);
	try {
		const u = new URL(url);
		return u.protocol === 'https:' ? u.toString().slice(0, 500) : null;
	} catch {
		return null;
	}
}

function dateOrNull(raw: FormDataEntryValue | null) {
	const s = String(raw ?? '').trim();
	if (!s) return null;
	const d = new Date(s);
	return Number.isNaN(d.getTime()) ? null : d;
}

/** Valide le formulaire d'annonce ; les dates arrivent en ISO (converties par le navigateur depuis l'heure locale) */
export function parseAnnouncement(form: FormData, now = new Date()): AnnouncementInput | string {
	const title = String(form.get('title') ?? '').trim().slice(0, 120);
	if (!title) return 'Donnez un titre à votre annonce';
	const body = String(form.get('body') ?? '').trim().slice(0, 2000);
	const rawUrl = String(form.get('buttonUrl') ?? '').trim();
	const buttonUrl = safeButtonUrl(rawUrl);
	if (rawUrl && !buttonUrl) return 'Le lien du bouton doit être une page de l’appli (/recettes…) ou une adresse en https://';
	const buttonLabel = buttonUrl ? String(form.get('buttonLabel') ?? '').trim().slice(0, 40) || 'En savoir plus' : null;
	const startsAt = dateOrNull(form.get('startsAt')) ?? now;
	const endsAt = dateOrNull(form.get('endsAt'));
	if (endsAt && endsAt.getTime() <= startsAt.getTime()) return 'La date de fin doit être après la date de début';
	if (endsAt && endsAt.getTime() <= now.getTime()) return 'La date de fin est déjà passée';
	return { title, body, buttonLabel, buttonUrl, startsAt, endsAt };
}

export function announcementState(
	a: { startsAt: Date; endsAt: Date | null; stoppedAt: Date | null },
	now = new Date()
): AnnouncementState {
	if (a.stoppedAt) return 'arretee';
	if (a.endsAt && a.endsAt.getTime() <= now.getTime()) return 'terminee';
	if (a.startsAt.getTime() > now.getTime()) return 'programmee';
	return 'en-cours';
}
