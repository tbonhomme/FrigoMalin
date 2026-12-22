import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { friendlyAiError, generateRecipeImage } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertAiAllowed } from '$lib/server/ai-quota';
import { putPhoto, requireBucket } from '$lib/server/photos';

/** Génère une photo de la recette avec l'IA et la range dans R2. */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household, user, db } = requireHousehold(locals);
	const env = platform!.env;
	const bucket = requireBucket(env);
	const body = (await request.json().catch(() => ({}))) as { title?: unknown; ingredients?: unknown; steps?: unknown };
	const title = typeof body.title === 'string' ? body.title.trim() : '';
	if (!title) error(400, "Donnez d'abord un titre à la recette");
	const ingredients = (Array.isArray(body.ingredients) ? body.ingredients : [])
		.map((i) => String(i).trim().slice(0, 60))
		.filter(Boolean);
	const steps = (Array.isArray(body.steps) ? body.steps : [])
		.map((s) => String(s).trim().slice(0, 400))
		.filter(Boolean)
		.slice(0, 20);
	try {
		await assertAiAllowed(db, household, platform?.env);
		const jpeg = await generateRecipeImage(
			env,
			title,
			ingredients,
			aiUsageRecorder(db, platform, { householdId: household.id, userId: user.id }, 'image'),
			steps
		);
		const key = await putPhoto(bucket, household.id, 'recettes', jpeg, 'image/jpeg', { source: 'ia' });
		return json({ key });
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		return json({ message: `${friendlyAiError(e).message}.` }, { status: 502 });
	}
};
