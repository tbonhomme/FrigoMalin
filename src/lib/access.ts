/**
 * Accès sur demande : l'inscription libre est fermée le temps de décider si
 * l'appli sera gratuite ou payante. Les nouveaux venus écrivent à cette
 * adresse et reçoivent un code d'accès (secret SIGNUP_CODE côté Cloudflare).
 * Les personnes invitées dans un foyer existant n'ont pas besoin de code.
 */
export const ACCESS_EMAIL = 'contact@thomasbonhomme.tech';

/**
 * Code de l'offre de bienvenue, envoyé dans les invitations par e-mail depuis l'Admin.
 * Il ouvre l'inscription comme le code d'accès (SIGNUP_CODE).
 */
export const WELCOME_CODE = 'offre_de_bienvenue';

/** E-mail d'invitation prêt à envoyer depuis la messagerie de l'administrateur */
export function welcomeInviteMailto(origin: string, to: string, firstName = '', from = '') {
	const link = `${origin}/inscription?code=${WELCOME_CODE}&email=${encodeURIComponent(to)}`;
	const body = [
		`Bonjour${firstName ? ` ${firstName}` : ''},`,
		'',
		"Je t'invite à essayer FrigoMalin, l'appli anti-gaspi qui suit le stock du frigo et des placards, propose des recettes avec ce qu'on a et prépare la liste de courses.",
		'',
		'Pour créer ton compte, ouvre ce lien :',
		link,
		'',
		`Ton code offre de bienvenue : ${WELCOME_CODE}`,
		'(il est déjà rempli si tu passes par le lien)',
		'',
		'À bientôt !',
		from
	]
		.join('\n')
		.trimEnd();
	return `mailto:${to}?subject=${encodeURIComponent('Ton invitation à FrigoMalin 🎁')}&body=${encodeURIComponent(body)}`;
}

export const ACCESS_MAILTO =
	`mailto:${ACCESS_EMAIL}?subject=${encodeURIComponent("Demande d'accès à FrigoMalin")}` +
	`&body=${encodeURIComponent("Bonjour,\n\nJe souhaiterais utiliser FrigoMalin.\n\nMerci !")}`;
