import { browser } from '$app/environment';
import { LATEST_CHANGE_ID, SEEN_KEY } from './changelog';

/**
 * Suivi « déjà vu » des nouveautés, mémorisé sur l'appareil (localStorage).
 * Côté serveur on considère tout comme vu, pour ne pas faire clignoter la pastille.
 */
class ChangelogSeen {
	seenId = $state<string | null>(LATEST_CHANGE_ID);

	init() {
		if (!browser) return;
		try {
			this.seenId = localStorage.getItem(SEEN_KEY);
		} catch {
			this.seenId = LATEST_CHANGE_ID;
		}
	}

	get hasUnread() {
		return this.seenId !== LATEST_CHANGE_ID;
	}

	markAllSeen() {
		this.seenId = LATEST_CHANGE_ID;
		if (!browser) return;
		try {
			localStorage.setItem(SEEN_KEY, LATEST_CHANGE_ID);
		} catch {
			/* navigation privée : on garde l'état en mémoire */
		}
	}
}

export const changelogSeen = new ChangelogSeen();
