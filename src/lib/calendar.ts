/** Repas de l'agenda vers Google Agenda : lien « ajouter » et flux iCalendar (abonnement) */

export const TIMEZONE = 'Europe/Paris';

/** Horaires proposés pour chaque créneau (heure de Paris) */
export const SLOT_TIMES = {
	midi: { start: '120000', end: '133000' },
	soir: { start: '193000', end: '210000' }
} as const;

export interface CalendarMeal {
	id: string;
	date: string;
	slot: keyof typeof SLOT_TIMES;
	title: string;
	servings: number | null;
	url: string | null;
}

const compact = (date: string) => date.replaceAll('-', '');

export function mealSummary(m: Pick<CalendarMeal, 'title' | 'slot'>) {
	return `${m.slot === 'midi' ? 'Déjeuner' : 'Dîner'} : ${m.title}`;
}

function mealDetails(m: CalendarMeal) {
	return [m.servings ? `Pour ${m.servings} personne${m.servings > 1 ? 's' : ''}` : null, m.url ? `Recette : ${m.url}` : null, 'Planifié avec FrigoMalin']
		.filter(Boolean)
		.join('\n');
}

/** Lien qui ouvre Google Agenda avec l'événement prérempli (rien n'est envoyé sans l'accord de l'utilisateur) */
export function googleCalendarLink(m: CalendarMeal): string {
	const t = SLOT_TIMES[m.slot];
	const params = new URLSearchParams({
		action: 'TEMPLATE',
		text: mealSummary(m),
		dates: `${compact(m.date)}T${t.start}/${compact(m.date)}T${t.end}`,
		ctz: TIMEZONE,
		details: mealDetails(m)
	});
	return `https://calendar.google.com/calendar/render?${params}`;
}

/** Lien qui propose d'ajouter l'abonnement au flux dans Google Agenda */
export function googleSubscribeLink(feedUrl: string): string {
	return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feedUrl.replace(/^https?:/, 'webcal:'))}`;
}

const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Plie les lignes à 75 octets (RFC 5545) */
function fold(line: string): string {
	const bytes = new TextEncoder();
	if (bytes.encode(line).length <= 75) return line;
	const parts: string[] = [];
	let current = '';
	for (const ch of line) {
		if (bytes.encode(current + ch).length > (parts.length ? 74 : 75)) {
			parts.push(current);
			current = ch;
		} else current += ch;
	}
	parts.push(current);
	return parts.join('\r\n ');
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** Agenda iCalendar des repas, pour l'abonnement Google Agenda (ou tout autre agenda) */
export function mealsToICS(meals: CalendarMeal[], calendarName: string, now = new Date()): string {
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//FrigoMalin//Agenda des repas//FR',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		`X-WR-CALNAME:${escapeText(calendarName)}`,
		`X-WR-TIMEZONE:${TIMEZONE}`,
		'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
		'X-PUBLISHED-TTL:PT6H',
		'BEGIN:VTIMEZONE',
		`TZID:${TIMEZONE}`,
		'BEGIN:DAYLIGHT',
		'TZOFFSETFROM:+0100',
		'TZOFFSETTO:+0200',
		'TZNAME:CEST',
		'DTSTART:19700329T020000',
		'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU',
		'END:DAYLIGHT',
		'BEGIN:STANDARD',
		'TZOFFSETFROM:+0200',
		'TZOFFSETTO:+0100',
		'TZNAME:CET',
		'DTSTART:19701025T030000',
		'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU',
		'END:STANDARD',
		'END:VTIMEZONE'
	];
	for (const m of meals) {
		const t = SLOT_TIMES[m.slot];
		lines.push(
			'BEGIN:VEVENT',
			`UID:${m.id}@frigomalin`,
			`DTSTAMP:${stamp(now)}`,
			`DTSTART;TZID=${TIMEZONE}:${compact(m.date)}T${t.start}`,
			`DTEND;TZID=${TIMEZONE}:${compact(m.date)}T${t.end}`,
			`SUMMARY:${escapeText(mealSummary(m))}`,
			`DESCRIPTION:${escapeText(mealDetails(m))}`,
			...(m.url ? [`URL:${m.url}`] : []),
			'TRANSP:TRANSPARENT',
			'END:VEVENT'
		);
	}
	lines.push('END:VCALENDAR');
	return lines.map(fold).join('\r\n') + '\r\n';
}
