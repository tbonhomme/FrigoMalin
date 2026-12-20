/**
 * Applique les migrations SQL générées par drizzle-kit (dossier /migrations)
 * au premier appel de chaque isolat Worker. Évite d'avoir à lancer
 * `wrangler d1 migrations apply` depuis le pipeline de déploiement.
 */
const files = import.meta.glob('/migrations/*.sql', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;

const migrations = Object.entries(files)
	.map(([path, sql]) => ({ name: path.split('/').pop()!, sql }))
	.sort((a, b) => a.name.localeCompare(b.name));

let ready: Promise<void> | null = null;

export function ensureMigrated(db: D1Database): Promise<void> {
	if (!ready) {
		ready = run(db).catch((err) => {
			ready = null;
			throw err;
		});
	}
	return ready;
}

async function run(db: D1Database) {
	await db
		.prepare(
			'CREATE TABLE IF NOT EXISTS _app_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)'
		)
		.run();
	const { results } = await db.prepare('SELECT name FROM _app_migrations').all<{ name: string }>();
	const done = new Set(results.map((r) => r.name));

	for (const m of migrations) {
		if (done.has(m.name)) continue;
		const statements = m.sql
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean)
			.map((s) => db.prepare(s));
		statements.push(
			db.prepare('INSERT OR IGNORE INTO _app_migrations (name, applied_at) VALUES (?, ?)').bind(m.name, Date.now())
		);
		// batch = transaction implicite côté D1
		await db.batch(statements);
	}
}
