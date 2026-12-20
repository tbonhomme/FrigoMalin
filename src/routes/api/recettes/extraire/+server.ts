import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { savePhoto } from '$lib/server/photos';
import { extractRecipeFromImage } from '$lib/server/ai';

/** Numérisation d'une page de magazine : photo → R2 → Workers AI → recette structurée */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household } = requireHousehold(locals);
	const env = platform!.env;

	const form = await request.formData();
	const photo = form.get('photo');
	if (!(photo instanceof File) || photo.size === 0) error(400, 'Photo manquante');

	const bytes = new Uint8Array(await photo.arrayBuffer());
	const photoKey = await savePhoto(env.BUCKET, household.id, 'recettes', new Blob([bytes], { type: photo.type }));

	try {
		const recipe = await extractRecipeFromImage(env, bytes, photo.type);
		return json({ recipe, photoKey });
	} catch (e) {
		console.error('extraction magazine', e);
		return json(
			{
				photoKey,
				message:
					(e instanceof Error ? e.message : 'Extraction impossible') +
					'. La photo est conservée : vous pouvez saisir la recette à la main.'
			},
			{ status: 422 }
		);
	}
};
