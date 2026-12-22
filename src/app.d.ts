import type { Database } from '$lib/server/db';
import type { Role } from '$lib/server/db/schema';

declare global {
	namespace App {
		interface Locals {
			db: Database;
			sessionId: string | null;
			user: { id: string; email: string; name: string } | null;
			household: {
				id: string;
				name: string;
				role: Role;
				themePrimary: string | null;
				themeAccent: string | null;
				/** Renseigné pour un foyer de démonstration (date d'effacement, ISO) */
				demoExpiresAt: string | null;
				/** Fermeture annoncée par le propriétaire de l'appli (date ISO et message) */
				closureAt: string | null;
				closureMessage: string | null;
			} | null;
		}
		interface Platform {
			env: {
				DB: D1Database;
				AI: Ai;
				/** Photos (recettes et produits), compressées par le téléphone */
				BUCKET?: R2Bucket;
				AI_MODEL_VISION?: string;
				AI_MODEL_TEXT?: string;
				AI_MODEL_IMAGE?: string;
				OFF_USER_AGENT?: string;
				/** Code d'accès à l'inscription (secret Cloudflare) ; absent = inscription fermée */
				SIGNUP_CODE?: string;
				/** Adresses du propriétaire de l'appli (secret Cloudflare), seules à voir toutes les familles */
				OWNER_EMAILS?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage & { default: Cache };
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
