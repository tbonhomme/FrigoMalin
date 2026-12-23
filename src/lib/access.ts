/**
 * Inscription libre : chacun peut créer sa famille gratuitement depuis
 * l'accueil. Le chef de famille invite ensuite les siens depuis l'Admin, avec
 * un lien d'inscription propre à son foyer.
 *
 * FrigoMalin n'envoie pas d'e-mail lui-même (pas d'offre payante) : l'administrateur
 * envoie le lien par sa messagerie, WhatsApp, SMS ou en le copiant.
 */
export const ACCESS_EMAIL = 'contact@thomasbonhomme.tech';

/** Message prêt à envoyer, avec son lien */
export interface ShareMessage {
	/** Titre affiché au-dessus des boutons */
	title: string;
	link: string;
	subject: string;
	body: string;
	/** Destinataire de l'e-mail, s'il est connu */
	to: string;
}

/** Invitation dans le foyer */
export function familyInviteMessage(link: string, householdName: string, firstName = '', from = '', to = ''): ShareMessage {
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
	return {
		title: `Invitation${firstName ? ` pour ${firstName}` : ''}`,
		link,
		subject: `Rejoins la famille ${householdName} sur FrigoMalin 🏠`,
		body,
		to
	};
}

/** Lien pour choisir un nouveau mot de passe */
export function passwordResetMessage(link: string, firstName = '', from = '', hours = 24, to = ''): ShareMessage {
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
	return { title: `Nouveau mot de passe${firstName ? ` pour ${firstName}` : ''}`, link, subject: 'Ton nouveau mot de passe FrigoMalin 🔑', body, to };
}

export function mailtoUrl(m: Pick<ShareMessage, 'to' | 'subject' | 'body'>) {
	return `mailto:${m.to}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}

export function whatsappUrl(m: Pick<ShareMessage, 'body'>) {
	return `https://wa.me/?text=${encodeURIComponent(m.body)}`;
}

/** SMS : « ?&body= » est compris à la fois par Android et par iPhone */
export function smsUrl(m: Pick<ShareMessage, 'body'>) {
	return `sms:?&body=${encodeURIComponent(m.body)}`;
}

/** Compatibilité : e-mail d'invitation prêt à envoyer */
export function familyInviteMailto(link: string, to: string, householdName: string, firstName = '', from = '') {
	return mailtoUrl(familyInviteMessage(link, householdName, firstName, from, to));
}

/** Compatibilité : e-mail de nouveau mot de passe prêt à envoyer */
export function passwordResetMailto(link: string, to: string, firstName = '', from = '', hours = 24) {
	return mailtoUrl(passwordResetMessage(link, firstName, from, hours, to));
}
