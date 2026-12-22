import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { getRecipe } from '$lib/server/recipes';
import { friendlyAiError, generateRecipeImage } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertDemoAiAllowed } from '$lib/server/demo';
import { isAiPhoto, requireBucket, shareImageKey } from '$lib/server/photos';
import { photoSrc } from '$lib/image';

/**
 * Image du plat pour le visuel de partage : toujours une image créée par l'IA,
 * jamais la photo du magazine ni une photo personnelle.
 * - photo de la recette générée par l'IA : elle est reprise telle quelle ;
 * - sinon, une image IA est générée une fois puis conservée pour les partages suivants
 *   (`regenerer: true` en crée une nouvelle).
 */
export const POST: RequestHandler = async ({ request, locals, platform, params }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household, user, db } = requireHousehold(locals);
	const env = platform!.env;
	const bucket = requireBucket(env);
	const recipe = await getRecipe(db, household.id, params.id);
	if (!recipe) error(404, 'Recette introuvable');
	const body = (await request.json().catch(() => ({}))) as { regenerer?: unknown };
	const regenerate = body.regenerer === true;

	if (!regenerate && (await isAiPhoto(bucket, recipe.photoKey))) return json({ url: photoSrc(recipe.photoKey) });

	const key = shareImageKey(household.id, recipe.id);
	if (!regenerate) {
		const existing = await bucket.head(key).catch(() => null);
		if (existing) return json({ url: `${photoSrc(key)}?v=${existing.uploaded.getTime()}` });
	}

	try {
		await assertDemoAiAllowed(db, household);
		const jpeg = await generateRecipeImage(
			env,
			recipe.title,
			recipe.ingredients.map((i) => i.name),
			aiUsageRecorder(db, platform, { householdId: household.id, userId: user.id }, 'image'),
			(recipe.steps ?? '').split('\n').filter(Boolean)
		);
		await bucket.put(key, jpeg, {
			httpMetadata: { contentType: 'image/jpeg', cacheControl: 'private, max-age=31536000, immutable' },
			customMetadata: { source: 'ia' }
		});
		return json({ url: `${photoSrc(key)}?v=${Date.now()}` });
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		return json({ message: `${friendlyAiError(e).message}.` }, { status: 502 });
	}
};
