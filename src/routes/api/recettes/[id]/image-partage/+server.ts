import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { getRecipe } from '$lib/server/recipes';
import { friendlyAiError, generateRecipeImage } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertDemoAiAllowed } from '$lib/server/demo';
import { photoMeta, requireBucket, shareImageKey } from '$lib/server/photos';
import { photoSrc } from '$lib/image';

/**
 * Image du plat pour le visuel de partage, jamais la photo d'une page de magazine :
 * - photo de la recette prise par le foyer, photo libre de droits ou image IA :
 *   elle est reprise telle quelle, avec son crédit (auteur, licence) ;
 * - sinon (magazine, ancienne photo, pas de photo, ou `ia: true`), une image IA est
 *   générée une fois puis conservée pour les partages suivants
 *   (`regenerer: true` en crée une nouvelle).
 */
export const POST: RequestHandler = async ({ request, locals, platform, params }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household, user, db } = requireHousehold(locals);
	const env = platform!.env;
	const bucket = requireBucket(env);
	const recipe = await getRecipe(db, household.id, params.id);
	if (!recipe) error(404, 'Recette introuvable');
	const body = (await request.json().catch(() => ({}))) as { regenerer?: unknown; ia?: unknown };
	const regenerate = body.regenerer === true;

	if (!regenerate && body.ia !== true) {
		const meta = await photoMeta(bucket, recipe.photoKey);
		if (meta.source === 'ia' || meta.source === 'perso' || meta.source === 'libre') {
			return json({ url: photoSrc(recipe.photoKey), credit: meta.credit, kind: meta.source });
		}
	}

	const key = shareImageKey(household.id, recipe.id);
	if (!regenerate) {
		const existing = await bucket.head(key).catch(() => null);
		if (existing) return json({ url: `${photoSrc(key)}?v=${existing.uploaded.getTime()}`, credit: null, kind: 'ia' });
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
		return json({ url: `${photoSrc(key)}?v=${Date.now()}`, credit: null, kind: 'ia' });
	} catch (e) {
		if (e && typeof e === 'object' && 'status' in e) throw e;
		return json({ message: `${friendlyAiError(e).message}.` }, { status: 502 });
	}
};
