import { error } from '@sveltejs/kit';

const MAX_BYTES = 8 * 1024 * 1024;
const TYPES: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp',
	'image/heic': 'heic',
	'image/heif': 'heif'
};

/**
 * Dépose une photo sur R2 sous le préfixe du foyer et renvoie sa clé.
 * Le préfixe sert au contrôle d'accès lors de la lecture (/photos/...).
 */
export async function savePhoto(
	bucket: R2Bucket,
	householdId: string,
	folder: 'stock' | 'recettes',
	file: File | Blob | null | undefined
): Promise<string | null> {
	if (!file || file.size === 0) return null;
	const ext = TYPES[file.type];
	if (!ext) error(400, 'Format de photo non pris en charge (JPEG, PNG, WebP ou HEIC)');
	if (file.size > MAX_BYTES) error(400, 'Photo trop lourde (8 Mo maximum)');
	const key = `${householdId}/${folder}/${crypto.randomUUID()}.${ext}`;
	await bucket.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
	return key;
}

export function photoUrl(key: string | null | undefined) {
	return key ? `/photos/${key}` : null;
}

export async function deletePhoto(bucket: R2Bucket, key: string | null | undefined) {
	if (key) await bucket.delete(key).catch(() => {});
}
