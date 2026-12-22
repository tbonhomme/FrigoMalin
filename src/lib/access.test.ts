import { describe, expect, it } from 'vitest';
import { familyInviteMailto, passwordResetMailto } from './access';

describe('familyInviteMailto', () => {
	it("rédige l'e-mail avec le lien d'invitation du foyer", () => {
		const href = familyInviteMailto('https://frigomalin.example/invitation/abc', 'sophie@exemple.fr', 'Les Martin', 'Sophie', 'Thomas');
		expect(href.startsWith('mailto:sophie@exemple.fr?subject=')).toBe(true);
		expect(decodeURIComponent(href.split('?subject=')[1].split('&body=')[0])).toContain('Les Martin');
		const body = decodeURIComponent(href.split('&body=')[1]);
		expect(body).toContain('Bonjour Sophie,');
		expect(body).toContain('https://frigomalin.example/invitation/abc');
		expect(body.trimEnd().endsWith('Thomas')).toBe(true);
	});
});

describe('passwordResetMailto', () => {
	it('prépare l’e-mail avec le lien', () => {
		const m = passwordResetMailto('https://x.fr/mot-de-passe/abc', 'lea@test.fr', 'Léa', 'Paul');
		expect(m.startsWith('mailto:lea@test.fr?subject=')).toBe(true);
		const body = decodeURIComponent(m.split('&body=')[1]);
		expect(body).toContain('Bonjour Léa,');
		expect(body).toContain('https://x.fr/mot-de-passe/abc');
		expect(body).toContain('24 heures');
	});
});
