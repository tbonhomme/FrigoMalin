import { and, count, desc, eq, gt, lt, ne, or, isNull } from 'drizzle-orm';
import type { Database } from './db';
import { memberships, notifications } from './db/schema';

/** Durée de conservation des notifications de la cloche */
export const NOTIFICATION_DAYS = 30;

export type NotificationKind = 'stock' | 'courses' | 'compte';

/**
 * Prévient les autres membres de la famille (cloche) qu'un article a été ajouté.
 * Ne fait jamais échouer l'action principale.
 */
export async function notifyFamily(
	db: Database,
	householdId: string,
	actor: { id: string; name: string },
	kind: NotificationKind,
	text: string
) {
	try {
		await db.batch([
			db.insert(notifications).values({
				id: crypto.randomUUID(),
				householdId,
				actorId: actor.id,
				actorName: actor.name,
				kind,
				text: text.slice(0, 200)
			}),
			db
				.delete(notifications)
				.where(and(eq(notifications.householdId, householdId), lt(notifications.createdAt, new Date(Date.now() - NOTIFICATION_DAYS * 86_400_000))))
		]);
	} catch (e) {
		console.error('notification', e);
	}
}

async function seenAt(db: Database, householdId: string, userId: string) {
	const m = await db
		.select({ seen: memberships.notificationsSeenAt })
		.from(memberships)
		.where(and(eq(memberships.householdId, householdId), eq(memberships.userId, userId)))
		.get();
	return m?.seen ?? null;
}

/** Nombre de notifications non lues : ajouts des autres membres depuis la dernière ouverture de la cloche */
export async function unreadCount(db: Database, householdId: string, userId: string) {
	const seen = await seenAt(db, householdId, userId);
	const r = await db
		.select({ n: count() })
		.from(notifications)
		.where(
			and(
				eq(notifications.householdId, householdId),
				or(isNull(notifications.actorId), ne(notifications.actorId, userId)),
				seen ? gt(notifications.createdAt, seen) : undefined
			)
		)
		.get();
	return r?.n ?? 0;
}

/** Dernières notifications de la famille (les miennes comprises), puis la cloche est marquée comme lue */
export async function openBell(db: Database, householdId: string, userId: string) {
	const seen = await seenAt(db, householdId, userId);
	const list = await db
		.select()
		.from(notifications)
		.where(eq(notifications.householdId, householdId))
		.orderBy(desc(notifications.createdAt))
		.limit(50);
	await db
		.update(memberships)
		.set({ notificationsSeenAt: new Date() })
		.where(and(eq(memberships.householdId, householdId), eq(memberships.userId, userId)));
	return list.map((n) => ({
		id: n.id,
		kind: n.kind as NotificationKind,
		actorName: n.actorName,
		mine: n.actorId === userId,
		text: n.text,
		createdAt: n.createdAt.toISOString(),
		unread: n.actorId !== userId && (!seen || n.createdAt > seen)
	}));
}
