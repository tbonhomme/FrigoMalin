import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { extractRecipeFromImage, friendlyAiError } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertAiAllowed } from '$lib/server/ai-quota';

/** Numérisation d'une page de magazine : photo → Workers AI → recette structurée (photo non conservée) */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household, user, db } = requireHousehold(locals);
	const env = platform!.env;

	const form = await request.formData();
	const photo = form.get('photo');
	if (!(photo instanceof File) || photo.size === 0) error(400, 'Photo manquante');

	if (photo.size > 8 * 1024 * 1024) error(400, 'Photo trop lourde (8 Mo maximum)');
	const bytes = new Uint8Array(await photo.arrayBuffer());

	try {
		await assertAiAllowed(db, household, platform?.env);
		const recipe = await extractRecipeFromImage(
			env,
			bytes,
			photo.type,
			aiUsageRecorder(db, platform, { householdId: household.id, userId: user.id }, 'scan')
		);
		return json({ recipe });
	} catch (e) {
		console.error('extraction magazine', e);
		return json(
			{
				message:
					friendlyAiError(e).message + '. Vous pouvez aussi saisir la recette à la main.'
			},
			{ status: 422 }
		);
	}
};
