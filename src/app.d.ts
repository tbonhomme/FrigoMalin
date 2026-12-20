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
			} | null;
		}
		interface Platform {
			env: {
				DB: D1Database;
				BUCKET: R2Bucket;
				AI: Ai;
				AI_MODEL_VISION?: string;
				AI_MODEL_TEXT?: string;
				OFF_USER_AGENT?: string;
			};
			ctx: ExecutionContext;
			caches: CacheStorage & { default: Cache };
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
