/**
 * Informations légales affichées sur /confidentialite et /credits.
 * Pour passer en entreprise : renseigner `company` (raison sociale, SIRET,
 * adresse) ; la page s'adapte.
 */
export const EDITOR = {
	name: 'Thomas BONHOMME',
	email: 'contact@thomasbonhomme.tech',
	/** null = éditeur non professionnel (LCEN art. 6-III-2) */
	company: null as null | { legalName: string; siret: string; address: string }
};

export const HOST = {
	name: 'Cloudflare, Inc.',
	address: '101 Townsend Street, San Francisco, CA 94107, États-Unis',
	website: 'https://www.cloudflare.com',
	privacy: 'https://www.cloudflare.com/fr-fr/privacypolicy/'
};

export const LEGAL_UPDATED = '21 décembre 2026';
