import { and, eq, gt, isNull } from 'drizzle-orm';
import type { Database } from './db';
import { householdInvitations, households, memberships } from './db/schema';

/** Crée une famille dont l'utilisateur est administrateur ; `pending` = à valider par le superutilisateur */
export async function createHousehold(db: Database, userId: string, name: string, pending = false) {
	const id = crypto.randomUUID();
	await db.batch([
		db.insert(households).values({ id, name, pendingSince: pending ? new Date() : null }),
		db.insert(memberships).values({ userId, householdId: id, role: 'admin' })
	]);
	return id;
}

export async function findValidInvitation(db: Database, token: string) {
	return db
		.select({
			id: householdInvitations.id,
			householdId: householdInvitations.householdId,
			role: householdInvitations.role,
			householdName: households.name
		})
		.from(householdInvitations)
		.innerJoin(households, eq(households.id, householdInvitations.householdId))
		.where(
			and(
				eq(householdInvitations.token, token),
				isNull(householdInvitations.acceptedAt),
				gt(householdInvitations.expiresAt, new Date())
			)
		)
		.get();
}

/** Rattache l'utilisateur au foyer de l'invitation ; renvoie l'id du foyer */
export async function acceptInvitation(db: Database, token: string, userId: string): Promise<string | null> {
	const inv = await findValidInvitation(db, token);
	if (!inv) return null;
	await db.batch([
		db
			.insert(memberships)
			.values({ userId, householdId: inv.householdId, role: inv.role })
			.onConflictDoNothing(),
		db
			.update(householdInvitations)
			.set({ acceptedAt: new Date(), acceptedBy: userId })
			.where(eq(householdInvitations.id, inv.id))
	]);
	return inv.householdId;
}

export async function firstHouseholdOf(db: Database, userId: string) {
	const m = await db
		.select({ householdId: memberships.householdId })
		.from(memberships)
		.where(eq(memberships.userId, userId))
		.orderBy(memberships.createdAt)
		.get();
	return m?.householdId ?? null;
}
