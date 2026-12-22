import { describe, expect, it } from 'vitest';
import { WELCOME_CODE, welcomeInviteMailto } from './access';

describe('welcomeInviteMailto', () => {
	it("rédige l'e-mail avec le lien et le code de bienvenue", () => {
		const href = welcomeInviteMailto('https://frigomalin.example', 'sophie@exemple.fr', 'Sophie', 'Thomas');
		expect(href.startsWith('mailto:sophie@exemple.fr?subject=')).toBe(true);
		const body = decodeURIComponent(href.split('&body=')[1]);
		expect(body).toContain('Bonjour Sophie,');
		expect(body).toContain(`https://frigomalin.example/inscription?code=${WELCOME_CODE}&email=sophie%40exemple.fr`);
		expect(body).toContain('offre_de_bienvenue');
		expect(body.trimEnd().endsWith('Thomas')).toBe(true);
	});
});
