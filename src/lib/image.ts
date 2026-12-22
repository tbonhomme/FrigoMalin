/**
 * Compression des photos sur l'appareil avant l'envoi : 1200 px maximum,
 * WebP (ou JPEG si le navigateur ne sait pas produire de WebP).
 * Une photo de téléphone de 3 à 5 Mo passe ainsi à 100-250 Ko environ.
 */
export async function compressImage(file: Blob, maxSide = 1200, quality = 0.8): Promise<Blob> {
	const bitmap = await createImageBitmap(file).catch(() => null);
	if (!bitmap) return file;
	const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close?.();
	const encode = (type: string) =>
		new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), type, quality));
	const webp = await encode('image/webp');
	if (webp && webp.type === 'image/webp') return webp;
	return (await encode('image/jpeg')) ?? file;
}

export type PhotoFolder = 'recettes' | 'stock';

/** Envoie une photo (déjà compressée) et renvoie sa clé de stockage. */
export async function uploadPhoto(blob: Blob, folder: PhotoFolder, source?: 'perso' | 'magazine'): Promise<string> {
	const body = new FormData();
	body.append('photo', blob, blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg');
	body.append('dossier', folder);
	if (source) body.append('source', source);
	const res = await fetch('/api/photos', { method: 'POST', body });
	const data = (await res.json().catch(() => ({}))) as { key?: string; message?: string };
	if (!res.ok || !data.key) throw new Error(data.message ?? "La photo n'a pas pu être enregistrée");
	return data.key;
}

export function photoSrc(key: string | null | undefined): string | null {
	return key ? `/photos/${key}` : null;
}
