import { and, count, desc, eq, gt, isNull, lte, notExists, or } from 'drizzle-orm';
import type { Database } from './db';
import { announcementViews, announcements } from './db/schema';
import type { AnnouncementInput } from '$lib/announcements';

/**
 * Portée d'une annonce : `null` = FrigoMalin à toutes les familles (superutilisateur seul),
 * sinon l'id de la famille de l'administrateur (jamais une autre famille).
 */
export type AnnouncementScope = string | null;

/** Annonce en cours que ce compte n'a pas encore fermée : celles de FrigoMalin et celles de sa famille active */
export async function pendingAnnouncement(db: Database, userId: string, householdId: string, now = new Date()) {
	return (
		(await db
			.select({
				id: announcements.id,
				title: announcements.title,
				body: announcements.body,
				buttonLabel: announcements.buttonLabel,
				buttonUrl: announcements.buttonUrl,
				householdId: announcements.householdId,
				authorName: announcements.authorName
			})
			.from(announcements)
			.where(
				and(
					or(isNull(announcements.householdId), eq(announcements.householdId, householdId)),
					isNull(announcements.stoppedAt),
					lte(announcements.startsAt, now),
					or(isNull(announcements.endsAt), gt(announcements.endsAt, now)),
					notExists(
						db
							.select({ x: announcementViews.userId })
							.from(announcementViews)
							.where(and(eq(announcementViews.announcementId, announcements.id), eq(announcementViews.userId, userId)))
					)
				)
			)
			.orderBy(desc(announcements.startsAt))
			.get()) ?? null
	);
}

/** Marque l'annonce comme vue, seulement si ce compte pouvait la voir */
export async function markAnnouncementSeen(db: Database, announcementId: string, userId: string, householdId: string | null) {
	const a = await db.select({ householdId: announcements.householdId }).from(announcements).where(eq(announcements.id, announcementId)).get();
	if (!a || (a.householdId && a.householdId !== householdId)) return;
	await db.insert(announcementViews).values({ announcementId, userId }).onConflictDoNothing();
}

export async function createAnnouncement(
	db: Database,
	userId: string,
	scope: AnnouncementScope,
	authorName: string | null,
	input: AnnouncementInput
) {
	const id = crypto.randomUUID();
	await db.batch([
		db.insert(announcements).values({ id, ...input, householdId: scope, authorName: scope ? authorName : null, createdBy: userId }),
		// L'auteur connaît déjà son annonce : elle ne s'ouvre pas chez lui
		db.insert(announcementViews).values({ announcementId: id, userId })
	]);
	return id;
}

/** Condition « cette annonce appartient à la portée » : empêche d'agir sur l'annonce d'une autre famille */
function inScope(id: string, scope: AnnouncementScope) {
	return and(eq(announcements.id, id), scope ? eq(announcements.householdId, scope) : isNull(announcements.householdId));
}

export async function stopAnnouncement(db: Database, id: string, scope: AnnouncementScope) {
	await db
		.update(announcements)
		.set({ stoppedAt: new Date() })
		.where(and(inScope(id, scope), isNull(announcements.stoppedAt)));
}

export async function deleteAnnouncement(db: Database, id: string, scope: AnnouncementScope) {
	await db.delete(announcements).where(inScope(id, scope));
}

/** Annonces d'une portée, avec le nombre de comptes qui les ont vues */
export async function listAnnouncements(db: Database, scope: AnnouncementScope) {
	const rows = await db
		.select()
		.from(announcements)
		.where(scope ? eq(announcements.householdId, scope) : isNull(announcements.householdId))
		.orderBy(desc(announcements.createdAt))
		.limit(100);
	const views = await db
		.select({ id: announcementViews.announcementId, n: count() })
		.from(announcementViews)
		.groupBy(announcementViews.announcementId);
	const byId = new Map(views.map((v) => [v.id, v.n]));
	return rows.map((r) => ({ ...r, views: byId.get(r.id) ?? 0 }));
}
