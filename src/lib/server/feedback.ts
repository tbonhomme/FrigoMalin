import { and, count, desc, eq, max } from 'drizzle-orm';
import type { Database } from './db';
import { feedback, FEEDBACK_KINDS, FEEDBACK_STATUSES, users, type FeedbackKind, type FeedbackStatus } from './db/schema';
import { NOTIFY_AUTHOR_STATUSES, shouldAskFeedback } from '$lib/feedback';

export interface FeedbackInput {
	rating: number | null;
	kind: FeedbackKind;
	message: string;
	page: string | null;
}

/** Valide le formulaire « Donner mon avis » */
export function parseFeedback(form: FormData): FeedbackInput | string {
	const kind = String(form.get('kind') ?? '') as FeedbackKind;
	if (!FEEDBACK_KINDS.includes(kind)) return 'Choisissez le type de votre avis';
	const r = Number(form.get('rating'));
	const rating = Number.isInteger(r) && r >= 1 && r <= 5 ? r : null;
	const message = String(form.get('message') ?? '').trim().slice(0, 2000);
	if (!message && rating === null) return 'Donnez une note ou écrivez quelques mots';
	const rawPage = String(form.get('page') ?? '');
	const page = rawPage.startsWith('/') && !rawPage.startsWith('//') ? rawPage.slice(0, 200) : null;
	return { rating, kind, message, page };
}

export async function saveFeedback(
	db: Database,
	who: { userId: string; name: string; householdId: string | null },
	input: FeedbackInput
) {
	await db.batch([
		db.insert(feedback).values({
			id: crypto.randomUUID(),
			userId: who.userId,
			householdId: who.householdId,
			authorName: who.name,
			...input
		}),
		db.update(users).set({ feedbackAskedAt: new Date() }).where(eq(users.id, who.userId))
	]);
}

/** « Plus tard » sur l'invitation */
export async function postponeFeedback(db: Database, userId: string) {
	await db.update(users).set({ feedbackAskedAt: new Date() }).where(eq(users.id, userId));
}

/** Faut-il inviter ce compte à donner son avis ? */
export async function askFeedback(db: Database, userId: string, now = new Date()) {
	const [u, last] = await Promise.all([
		db.select({ createdAt: users.createdAt, askedAt: users.feedbackAskedAt }).from(users).where(eq(users.id, userId)).get(),
		db.select({ at: max(feedback.createdAt) }).from(feedback).where(eq(feedback.userId, userId)).get()
	]);
	if (!u) return false;
	return shouldAskFeedback(u.createdAt, u.askedAt, last?.at ? new Date(last.at as unknown as number) : null, now);
}

export async function listFeedback(db: Database) {
	return db.select().from(feedback).orderBy(desc(feedback.createdAt)).limit(500);
}

export async function newFeedbackCount(db: Database) {
	const r = await db.select({ n: count() }).from(feedback).where(eq(feedback.status, 'nouveau')).get();
	return r?.n ?? 0;
}

export async function setFeedbackStatus(db: Database, id: string, status: FeedbackStatus) {
	if (!FEEDBACK_STATUSES.includes(status)) return false;
	await db
		.update(feedback)
		.set({ status, authorUnread: NOTIFY_AUTHOR_STATUSES.includes(status) })
		.where(eq(feedback.id, id));
	return true;
}

/** Avis et idées d'un compte, pour suivre leur statut */
export async function listMyFeedback(db: Database, userId: string) {
	return db
		.select({
			id: feedback.id,
			kind: feedback.kind,
			rating: feedback.rating,
			message: feedback.message,
			status: feedback.status,
			unread: feedback.authorUnread,
			createdAt: feedback.createdAt
		})
		.from(feedback)
		.where(eq(feedback.userId, userId))
		.orderBy(desc(feedback.createdAt))
		.limit(100);
}

/** Nombre de statuts changés que l'auteur n'a pas encore vus (point sur l'ampoule) */
export async function myUnreadFeedback(db: Database, userId: string) {
	const r = await db
		.select({ n: count() })
		.from(feedback)
		.where(and(eq(feedback.userId, userId), eq(feedback.authorUnread, true)))
		.get();
	return r?.n ?? 0;
}

export async function markMyFeedbackSeen(db: Database, userId: string) {
	await db
		.update(feedback)
		.set({ authorUnread: false })
		.where(and(eq(feedback.userId, userId), eq(feedback.authorUnread, true)));
}

export async function deleteFeedback(db: Database, id: string) {
	await db.delete(feedback).where(eq(feedback.id, id));
}
