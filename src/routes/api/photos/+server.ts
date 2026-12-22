import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { putPhoto, requireBucket } from '$lib/server/photos';

/** Envoi d'une photo compressée par le téléphone (recette ou produit du stock). */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household } = requireHousehold(locals);
	const bucket = requireBucket(platform!.env);
	const form = await request.formData();
	const photo = form.get('photo');
	const folder = form.get('dossier') === 'stock' ? 'stock' : 'recettes';
	if (!(photo instanceof File)) error(400, 'Photo manquante');
	// Origine d'une photo de recette : la sienne ou la page du magazine numérisée
	const source = form.get('source');
	const meta = folder === 'recettes' && (source === 'perso' || source === 'magazine') ? { source } : undefined;
	const key = await putPhoto(bucket, household.id, folder, await photo.arrayBuffer(), photo.type, meta);
	return json({ key });
};
