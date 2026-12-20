import { ZONES, type Zone } from './db/schema';
import { toBase } from '$lib/units';

export function str(form: FormData, key: string, max = 200): string {
	return String(form.get(key) ?? '').trim().slice(0, max);
}

export function zoneOf(value: unknown, fallback: Zone = 'frigo'): Zone {
	return ZONES.includes(value as Zone) ? (value as Zone) : fallback;
}

/** Lit « quantité + unité » depuis un formulaire et convertit en unité de base */
export function quantityOf(form: FormData, qKey = 'quantity', uKey = 'unit') {
	const raw = String(form.get(qKey) ?? '').replace(',', '.').trim();
	const q = raw === '' ? NaN : Number(raw);
	const unit = String(form.get(uKey) ?? 'piece');
	if (!Number.isFinite(q) || q < 0) return null;
	return toBase(q, unit);
}

export function isoDateOrNull(value: unknown): string | null {
	const s = String(value ?? '');
	return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}
