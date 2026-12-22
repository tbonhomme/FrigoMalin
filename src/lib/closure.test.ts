import { describe, expect, it } from 'vitest';
import { closureMailto, formatClosureDate, isOwnerEmail, parseOwnerEmails } from './closure';

describe('propriétaire de l’appli', () => {
	it('lit la liste du secret OWNER_EMAILS', () => {
		expect(parseOwnerEmails(' A@x.fr, b@y.fr ;; pas-une-adresse ')).toEqual(['a@x.fr', 'b@y.fr']);
		expect(parseOwnerEmails(undefined)).toEqual([]);
	});

	it('ne reconnaît personne quand le secret est absent', () => {
		expect(isOwnerEmail('a@x.fr', undefined)).toBe(false);
		expect(isOwnerEmail('', 'a@x.fr')).toBe(false);
		expect(isOwnerEmail('A@X.fr', 'a@x.fr')).toBe(true);
		expect(isOwnerEmail('a@x.fr.evil', 'a@x.fr')).toBe(false);
	});
});

describe('préavis de fermeture', () => {
	it('met les membres en copie cachée avec la date en français', () => {
		const href = closureMailto(['a@x.fr', 'b@y.fr'], 'Les Martin', 'Message', '2027-01-21T12:00:00Z');
		expect(href.startsWith('mailto:?bcc=a%40x.fr,b%40y.fr&subject=')).toBe(true);
		const body = decodeURIComponent(href.split('&body=')[1]);
		expect(body).toContain('Foyer concerné : Les Martin');
		expect(body).toContain(`Date de suppression prévue : ${formatClosureDate('2027-01-21T12:00:00Z')}`);
		expect(formatClosureDate('2027-01-21T12:00:00Z')).toBe('21 janvier 2027');
	});
});
