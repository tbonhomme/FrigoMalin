import { ACCESS_EMAIL } from './access';

/**
 * Fermeture d'un foyer par le propriétaire de l'appli : le foyer est prévenu
 * (message dans l'appli + e-mail préparé), puis peut être supprimé une fois le
 * délai écoulé. Le délai se change ici.
 */
export const CLOSURE_DAYS = 30;

export const DEFAULT_CLOSURE_MESSAGE =
	"FrigoMalin fait le ménage parmi les foyers inscrits. Si vous souhaitez garder votre foyer, répondez simplement à ce message. Sans réponse, il sera supprimé avec ses données à la date indiquée.";

export function formatClosureDate(d: Date | string) {
	return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
}

/** E-mail de préavis prêt à envoyer depuis la messagerie du propriétaire (destinataires en copie cachée) */
export function closureMailto(emails: string[], householdName: string, message: string, closureAt: Date | string) {
	const body = [
		'Bonjour,',
		'',
		message,
		'',
		`Foyer concerné : ${householdName}`,
		`Date de suppression prévue : ${formatClosureDate(closureAt)}`,
		'',
		`Pour toute question : ${ACCESS_EMAIL}`,
		'',
		"L'équipe FrigoMalin"
	].join('\n');
	const subject = `FrigoMalin : votre foyer « ${householdName} » sera fermé le ${formatClosureDate(closureAt)}`;
	return `mailto:?bcc=${emails.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Adresses du propriétaire de l'appli (secret Cloudflare OWNER_EMAILS, séparées par des virgules) */
export function parseOwnerEmails(raw: string | undefined | null): string[] {
	return (raw ?? '')
		.split(/[,;\s]+/)
		.map((e) => e.trim().toLowerCase())
		.filter((e) => e.includes('@'));
}

export function isOwnerEmail(email: string | undefined | null, raw: string | undefined | null) {
	return !!email && parseOwnerEmails(raw).includes(email.trim().toLowerCase());
}
