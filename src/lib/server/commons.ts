/**
 * Photos libres de droits via Wikimedia Commons (API publique, sans clé).
 * Toutes les images de Commons sont sous licence libre (CC0, domaine public,
 * CC BY, CC BY-SA…) : on garde l'auteur et la licence pour les afficher.
 */
const API = 'https://commons.wikimedia.org/w/api.php';
/** Wikimedia demande un User-Agent qui identifie l'appli */
const HEADERS = { 'user-agent': 'FrigoMalin/1.0 (application familiale anti-gaspi)', accept: 'application/json' };
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface FreePhoto {
	/** Nom du fichier sur Commons, ex. « File:Hachis parmentier.jpg » */
	file: string;
	thumb: string;
	author: string;
	license: string;
	page: string;
}

interface ImageInfo {
	url?: string;
	thumburl?: string;
	mime?: string;
	descriptionurl?: string;
	extmetadata?: Record<string, { value?: string }>;
}

/** Texte brut à partir du HTML de Commons (« Artist » contient souvent un lien) */
export function plainText(html: string | undefined, max = 120): string {
	return String(html ?? '')
		.replace(/<[^>]*>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&[a-z]+;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
		.slice(0, max);
}

function toPhoto(title: string, info: ImageInfo | undefined): FreePhoto | null {
	if (!info?.thumburl || !info.mime || !IMAGE_TYPES.has(info.mime)) return null;
	const meta = info.extmetadata ?? {};
	return {
		file: title,
		thumb: info.thumburl,
		author: plainText(meta.Artist?.value) || 'Auteur inconnu',
		license: plainText(meta.LicenseShortName?.value, 40) || 'Licence libre',
		page: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`
	};
}

/** Crédit à afficher sous la photo et sur le visuel partagé */
export function photoCredit(p: Pick<FreePhoto, 'author' | 'license'>): string {
	return `Photo : ${p.author} / Wikimedia Commons, ${p.license}`;
}

type Pages = Record<string, { title: string; index?: number; imageinfo?: ImageInfo[] }>;

/** Recherche de photos (24 au plus), vignettes de 320 px */
export async function searchFreePhotos(query: string): Promise<FreePhoto[]> {
	const params = new URLSearchParams({
		action: 'query',
		format: 'json',
		formatversion: '1',
		generator: 'search',
		gsrsearch: `${query.slice(0, 120)} filetype:bitmap`,
		gsrnamespace: '6',
		gsrlimit: '24',
		prop: 'imageinfo',
		iiprop: 'url|mime|extmetadata',
		iiurlwidth: '320',
		iiextmetadatafilter: 'Artist|LicenseShortName'
	});
	const res = await fetch(`${API}?${params}`, { headers: HEADERS });
	if (!res.ok) throw new Error(`Wikimedia Commons : ${res.status}`);
	const data = (await res.json()) as { query?: { pages?: Pages } };
	return Object.values(data.query?.pages ?? {})
		.sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
		.map((p) => toPhoto(p.title, p.imageinfo?.[0]))
		.filter((p): p is FreePhoto => p !== null);
}

/**
 * Télécharge une photo choisie (en 1200 px, ou 800 px si trop lourde). Le nom du
 * fichier est revérifié auprès de Commons : on ne télécharge jamais une adresse
 * fournie par le navigateur.
 */
export async function downloadFreePhoto(
	file: string,
	maxBytes: number
): Promise<{ bytes: ArrayBuffer; mime: string; photo: FreePhoto }> {
	if (!/^File:[^|#<>[\]{}]{1,240}$/.test(file)) throw new Error('Photo inconnue');
	for (const width of [1200, 800]) {
		const params = new URLSearchParams({
			action: 'query',
			format: 'json',
			formatversion: '1',
			titles: file,
			prop: 'imageinfo',
			iiprop: 'url|mime|extmetadata',
			iiurlwidth: String(width),
			iiextmetadatafilter: 'Artist|LicenseShortName'
		});
		const res = await fetch(`${API}?${params}`, { headers: HEADERS });
		if (!res.ok) throw new Error(`Wikimedia Commons : ${res.status}`);
		const data = (await res.json()) as { query?: { pages?: Pages } };
		const page = Object.values(data.query?.pages ?? {})[0];
		const photo = page && toPhoto(page.title, page.imageinfo?.[0]);
		if (!photo) throw new Error('Photo introuvable sur Wikimedia Commons');
		const thumbUrl = page.imageinfo![0].thumburl!;
		if (!thumbUrl.startsWith('https://upload.wikimedia.org/')) throw new Error('Adresse de photo inattendue');
		const img = await fetch(thumbUrl, { headers: { 'user-agent': HEADERS['user-agent'] } });
		if (!img.ok) throw new Error(`Téléchargement impossible (${img.status})`);
		const mime = (img.headers.get('content-type') ?? '').split(';')[0].trim();
		if (!IMAGE_TYPES.has(mime)) throw new Error('Format de photo non pris en charge');
		const bytes = await img.arrayBuffer();
		if (bytes.byteLength <= maxBytes) return { bytes, mime, photo };
	}
	throw new Error('Photo trop lourde, choisissez-en une autre');
}
