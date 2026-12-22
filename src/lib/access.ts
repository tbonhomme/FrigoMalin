/**
 * Inscription libre : chacun peut créer sa famille gratuitement depuis
 * l'accueil. Le chef de famille invite ensuite les siens depuis l'Admin, avec
 * un lien d'inscription propre à son foyer.
 */
export const ACCESS_EMAIL = 'contact@thomasbonhomme.tech';

/** E-mail d'invitation dans le foyer, prêt à envoyer depuis la messagerie du chef de famille */
export function familyInviteMailto(link: string, to: string, householdName: string, firstName = '', from = '') {
	const body = [
		`Bonjour${firstName ? ` ${firstName}` : ''},`,
		'',
		`Je t'invite à rejoindre notre famille « ${householdName} » sur FrigoMalin, l'appli anti-gaspi qui suit le stock du frigo et des placards, propose des recettes avec ce qu'on a et prépare la liste de courses.`,
		'',
		'Pour créer ton compte et nous rejoindre, ouvre ce lien :',
		link,
		'',
		'À bientôt !',
		from
	]
		.join('\n')
		.trimEnd();
	return `mailto:${to}?subject=${encodeURIComponent(`Rejoins la famille ${householdName} sur FrigoMalin 🏠`)}&body=${encodeURIComponent(body)}`;
}

/** E-mail avec le lien pour choisir un nouveau mot de passe, prêt à envoyer depuis la messagerie de l'administrateur */
export function passwordResetMailto(link: string, to: string, firstName = '', from = '', hours = 24) {
	const body = [
		`Bonjour${firstName ? ` ${firstName}` : ''},`,
		'',
		'Voici le lien pour choisir un nouveau mot de passe sur FrigoMalin :',
		link,
		'',
		`Il fonctionne une seule fois, pendant ${hours} heures.`,
		'',
		'À bientôt !',
		from
	]
		.join('\n')
		.trimEnd();
	return `mailto:${to}?subject=${encodeURIComponent('Ton nouveau mot de passe FrigoMalin 🔑')}&body=${encodeURIComponent(body)}`;
}
