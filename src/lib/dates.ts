/** Utilitaires de dates (AAAA-MM-JJ, semaines commençant le lundi) */

export function toISODate(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

export function parseISODate(s: string | null | undefined): Date | null {
	if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
	const [y, m, d] = s.split('-').map(Number);
	const date = new Date(y, m - 1, d);
	return Number.isNaN(date.getTime()) ? null : date;
}

export function mondayOf(d: Date): Date {
	const r = new Date(d.getFullYear(), d.getMonth(), d.getDate());
	const day = (r.getDay() + 6) % 7; // lundi = 0
	r.setDate(r.getDate() - day);
	return r;
}

export function addDays(d: Date, n: number): Date {
	const r = new Date(d);
	r.setDate(r.getDate() + n);
	return r;
}

export function weekDays(monday: Date): string[] {
	return Array.from({ length: 7 }, (_, i) => toISODate(addDays(monday, i)));
}

export function formatDay(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
	const d = parseISODate(iso);
	return d ? d.toLocaleDateString('fr-FR', opts) : iso;
}

/** Nombre de jours avant la date limite (négatif si dépassée) */
export function daysUntil(iso: string | null | undefined, today = new Date()): number | null {
	const d = parseISODate(iso);
	if (!d) return null;
	const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	return Math.round((d.getTime() - t.getTime()) / 86_400_000);
}

export type Freshness = 'fresh' | 'soon' | 'urgent' | 'frozen' | null;

export function freshness(expiresOn: string | null | undefined, zone: string): Freshness {
	if (zone === 'congelateur') return 'frozen';
	const days = daysUntil(expiresOn);
	if (days == null) return null;
	if (days <= 1) return 'urgent';
	if (days <= 5) return 'soon';
	return 'fresh';
}
