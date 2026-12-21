/**
 * Accès sur demande : l'inscription libre est fermée le temps de décider si
 * l'appli sera gratuite ou payante. Les nouveaux venus écrivent à cette
 * adresse et reçoivent un code d'accès (secret SIGNUP_CODE côté Cloudflare).
 * Les personnes invitées dans un foyer existant n'ont pas besoin de code.
 */
export const ACCESS_EMAIL = 'contact@thomasbonhomme.tech';

export const ACCESS_MAILTO =
	`mailto:${ACCESS_EMAIL}?subject=${encodeURIComponent("Demande d'accès à FrigoMalin")}` +
	`&body=${encodeURIComponent("Bonjour,\n\nJe souhaiterais utiliser FrigoMalin.\n\nMerci !")}`;
