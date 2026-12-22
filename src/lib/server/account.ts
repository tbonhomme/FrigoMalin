import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import type { Database } from './db';
import { households, memberships, users } from './db/schema';

/**
 * Suppression d'un compte (droit à l'effacement, RGPD art. 17).
 * - Foyer dont la personne est le seul membre : supprimé avec tout son contenu
 *   et ses photos.
 * - Foyer partagé : il reste à la famille ; si la personne en était le seul
 *   administrateur, le membre le plus ancien le devient.
 */
export async function deleteAccount(db: Database, bucket: R2Bucket | undefined, userId: string) {
	const mine = await db
		.select({ householdId: memberships.householdId, role: memberships.role })
		.from(memberships)
		.where(eq(memberships.userId, userId));

	for (const m of mine) {
		const others = await db
			.select({ userId: memberships.userId, role: memberships.role })
			.from(memberships)
			.where(and(eq(memberships.householdId, m.householdId), ne(memberships.userId, userId)))
			.orderBy(asc(memberships.createdAt));
		if (!others.length) {
			await deletePhotos(bucket, m.householdId);
			await db.delete(households).where(eq(households.id, m.householdId));
		} else if (m.role === 'admin' && !others.some((o) => o.role === 'admin')) {
			await db
				.update(memberships)
				.set({ role: 'admin' })
				.where(and(eq(memberships.householdId, m.householdId), eq(memberships.userId, others[0].userId)));
		}
	}
	// Sessions et appartenances partent en cascade ; recettes et repas partagés restent au foyer
	await db.delete(users).where(eq(users.id, userId));
}

export async function deletePhotos(bucket: R2Bucket | undefined, householdId: string) {
	if (!bucket) return;
	let cursor: string | undefined;
	do {
		const list = await bucket.list({ prefix: `${householdId}/`, cursor });
		if (list.objects.length) await bucket.delete(list.objects.map((o) => o.key));
		cursor = list.truncated ? list.cursor : undefined;
	} while (cursor);
}


/**
 * Suppression d'un foyer entier par le propriétaire de l'appli : photos,
 * contenu (en cascade) et comptes des membres qui n'appartiennent à aucun
 * autre foyer. Les membres présents dans d'autres foyers gardent leur compte.
 */
export async function deleteHousehold(db: Database, bucket: R2Bucket | undefined, householdId: string) {
	const members = await db.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.householdId, householdId));
	const orphans: string[] = [];
	for (const m of members) {
		const elsewhere = await db
			.select({ h: memberships.householdId })
			.from(memberships)
			.where(and(eq(memberships.userId, m.userId), ne(memberships.householdId, householdId)))
			.get();
		if (!elsewhere) orphans.push(m.userId);
	}
	await deletePhotos(bucket, householdId);
	await db.delete(households).where(eq(households.id, householdId));
	if (orphans.length) await db.delete(users).where(inArray(users.id, orphans));
	return { deletedAccounts: orphans.length };
}
