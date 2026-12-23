import { describe, expect, it } from 'vitest';
import { announcementState, parseAnnouncement, safeButtonUrl } from './announcements';

const now = new Date('2026-12-23T10:00:00Z');
const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

describe('safeButtonUrl', () => {
	it('accepte une page de l’appli ou un site en https', () => {
		expect(safeButtonUrl('/recettes/communaute')).toBe('/recettes/communaute');
		expect(safeButtonUrl('https://exemple.fr/a')).toBe('https://exemple.fr/a');
	});
	it('refuse le reste', () => {
		expect(safeButtonUrl('javascript:alert(1)')).toBeNull();
		expect(safeButtonUrl('http://exemple.fr')).toBeNull();
		expect(safeButtonUrl('//exemple.fr')).toBeNull();
	});
});

describe('parseAnnouncement', () => {
	it('exige un titre et commence maintenant par défaut', () => {
		expect(parseAnnouncement(form({ title: '' }), now)).toMatch(/titre/);
		const a = parseAnnouncement(form({ title: 'Joyeux Noël', body: 'Bonnes fêtes' }), now);
		expect(a).toMatchObject({ title: 'Joyeux Noël', startsAt: now, endsAt: null, buttonUrl: null, buttonLabel: null });
	});
	it('vérifie le lien et les dates', () => {
		expect(parseAnnouncement(form({ title: 'x', buttonUrl: 'ftp://a' }), now)).toMatch(/lien/);
		expect(parseAnnouncement(form({ title: 'x', startsAt: '2026-12-24T10:00:00Z', endsAt: '2026-12-24T09:00:00Z' }), now)).toMatch(/après/);
		const a = parseAnnouncement(form({ title: 'x', buttonUrl: '/idees' }), now);
		expect(a).toMatchObject({ buttonUrl: '/idees', buttonLabel: 'En savoir plus' });
	});
});

describe('announcementState', () => {
	it('suit les dates et l’arrêt', () => {
		const d = (s: string) => new Date(s);
		expect(announcementState({ startsAt: d('2026-12-24T00:00:00Z'), endsAt: null, stoppedAt: null }, now)).toBe('programmee');
		expect(announcementState({ startsAt: d('2026-12-22T00:00:00Z'), endsAt: null, stoppedAt: null }, now)).toBe('en-cours');
		expect(announcementState({ startsAt: d('2026-12-20T00:00:00Z'), endsAt: d('2026-12-22T00:00:00Z'), stoppedAt: null }, now)).toBe('terminee');
		expect(announcementState({ startsAt: d('2026-12-22T00:00:00Z'), endsAt: null, stoppedAt: now }, now)).toBe('arretee');
	});
});
