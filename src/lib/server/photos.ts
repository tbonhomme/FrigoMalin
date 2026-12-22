import { error } from '@sveltejs/kit';
import type { PhotoFolder } from '$lib/image';

/** Les photos arrivent déjà compressées par le téléphone : 2 Mo suffisent largement. */
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

type Env = App.Platform['env'];

export function requireBucket(env: Env): R2Bucket {
	if (!env.BUCKET) error(503, "Le stockage des photos n'est pas encore activé");
	return env.BUCKET;
}

/**
 * Dépose une photo sous le préfixe du foyer (`<foyer>/<dossier>/<uuid>.<ext>`) et
 * renvoie sa clé. Le préfixe sert au contrôle d'accès à la lecture (/photos/...).
 */
export async function putPhoto(
	bucket: R2Bucket,
	householdId: string,
	folder: PhotoFolder,
	data: ArrayBuffer | Uint8Array,
	contentType: string,
	/** Métadonnées R2, ex. { source: 'ia' } pour une image générée */
	customMetadata?: Record<string, string>
): Promise<string> {
	const ext = TYPES[contentType];
	if (!ext) error(400, 'Format de photo non pris en charge (WebP, JPEG ou PNG)');
	if (data.byteLength === 0) error(400, 'Photo vide');
	if (data.byteLength > MAX_BYTES) error(400, 'Photo trop lourde (2 Mo maximum après compression)');
	const key = `${householdId}/${folder}/${crypto.randomUUID()}.${ext}`;
	await bucket.put(key, data, {
		httpMetadata: { contentType, cacheControl: 'private, max-age=31536000, immutable' },
		customMetadata
	});
	return key;
}

/** Image IA servant au partage d'une recette dont la photo n'a pas été générée par l'IA */
export function shareImageKey(householdId: string, recipeId: string) {
	return `${householdId}/recettes/partage-${recipeId}.jpg`;
}

/** La photo a-t-elle été générée par l'IA ? (métadonnée posée à la génération) */
export async function isAiPhoto(bucket: R2Bucket, key: string | null | undefined) {
	if (!key) return false;
	const head = await bucket.head(key).catch(() => null);
	return head?.customMetadata?.source === 'ia';
}

/** Une clé fournie par le navigateur n'est acceptée que si elle appartient au foyer. */
export function ownedPhotoKey(householdId: string, folder: PhotoFolder, key: unknown): string | null {
	if (typeof key !== 'string' || !key) return null;
	const re = new RegExp(`^${householdId}/${folder}/[0-9a-f-]{36}\\.(webp|jpg|png)$`);
	return re.test(key) ? key : null;
}

export async function deletePhoto(bucket: R2Bucket | undefined, key: string | null | undefined) {
	if (bucket && key) await bucket.delete(key).catch(() => {});
}
