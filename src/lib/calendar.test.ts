import { describe, expect, it } from 'vitest';
import { googleCalendarLink, googleSubscribeLink, mealsToICS, type CalendarMeal } from './calendar';

const meal: CalendarMeal = {
	id: 'abc',
	date: '2026-12-31',
	slot: 'soir',
	title: 'Blanquette de veau, à l’ancienne',
	servings: 8,
	url: 'https://frigomalin.example/recettes/r1'
};

describe('calendar', () => {
	it('prépare un lien Google Agenda à l’heure de Paris', () => {
		const u = new URL(googleCalendarLink(meal));
		expect(u.searchParams.get('dates')).toBe('20261231T193000/20261231T210000');
		expect(u.searchParams.get('ctz')).toBe('Europe/Paris');
		expect(u.searchParams.get('text')).toBe('Dîner : Blanquette de veau, à l’ancienne');
		expect(u.searchParams.get('details')).toContain('Pour 8 personnes');
	});
	it('propose l’abonnement en webcal', () => {
		expect(googleSubscribeLink('https://x.fr/calendrier/t.ics')).toContain('cid=webcal%3A%2F%2Fx.fr');
	});
	it('produit un flux iCalendar valide', () => {
		const ics = mealsToICS([meal, { ...meal, id: 'def', slot: 'midi', title: 'Pâtes', servings: null, url: null }], 'Repas', new Date('2026-12-28T10:00:00Z'));
		expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
		expect(ics).toContain('DTSTART;TZID=Europe/Paris:20261231T193000');
		expect(ics).toContain('SUMMARY:Dîner : Blanquette de veau\\, à l’ancienne');
		expect(ics).toContain('UID:def@frigomalin');
		expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
		for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
	});
});
