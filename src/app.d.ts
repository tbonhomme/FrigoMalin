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
				/** Famille en attente de validation par le superutilisateur (date ISO) */
				pendingSince: string | null;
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
				/** Adresses du propriétaire de l'appli (secret Cloudflare), seules à voir toutes les familles */
				OWNER_EMAILS?: string;
				/** Code de secours du superutilisateur (mot de passe oublié), 16 caractères minimum */
				OWNER_RECOVERY_CODE?: string;
				/** IA de secours gratuite (Groq), quand Workers AI n'a plus de neurones */
				GROQ_API_KEY?: string;
				GROQ_MODEL_VISION?: string;
				GROQ_MODEL_TEXT?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage & { default: Cache };
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
