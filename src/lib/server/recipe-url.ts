import { checkRecipeUrl } from '$lib/recipe-url';
import { AiError } from './ai';

/** Taille maximale lue sur la page (les pages de recettes font rarement plus de 1 Mo). */
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 5;

/**
 * Télécharge la page d'une recette. Chaque redirection est revérifiée
 * (pas d'adresse locale), la taille et la durée sont limitées.
 */
export async function fetchRecipePage(raw: string): Promise<{ url: string; html: string }> {
	let target = checkRecipeUrl(raw);
	for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
		if (typeof target === 'string') throw new AiError(target);
		let res: Response;
		try {
			res = await fetch(target.toString(), {
				redirect: 'manual',
				signal: AbortSignal.timeout(12_000),
				headers: {
					'user-agent': 'Mozilla/5.0 (compatible; FrigoMalin/1.0; +https://frigomalin.thomasbonhomme.tech)',
					accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5',
					'accept-language': 'fr-FR,fr;q=0.9,en;q=0.5'
				}
			});
		} catch (e) {
			console.error('import recette, fetch', target.toString(), e);
			throw new AiError("La page n'a pas pu être ouverte : vérifiez l'adresse ou réessayez");
		}
		if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
			target = checkRecipeUrl(new URL(res.headers.get('location')!, target).toString());
			continue;
		}
		if (res.status === 401 || res.status === 403 || res.status === 429)
			throw new AiError('Ce site refuse la lecture automatique de ses pages : copiez la recette à la main');
		if (!res.ok) throw new AiError(`La page n'a pas pu être ouverte (erreur ${res.status})`);
		const type = res.headers.get('content-type') ?? '';
		if (type && !/html|xml|text\/plain/i.test(type)) throw new AiError("Cette adresse n'est pas une page de recette");
		return { url: target.toString(), html: await readLimited(res) };
	}
	throw new AiError('Trop de redirections sur cette adresse');
}

async function readLimited(res: Response): Promise<string> {
	if (!res.body) return '';
	const reader = res.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	while (size < MAX_BYTES) {
		const { done, value } = await reader.read();
		if (done) break;
		chunks.push(value);
		size += value.byteLength;
	}
	await reader.cancel().catch(() => {});
	const all = new Uint8Array(Math.min(size, MAX_BYTES));
	let offset = 0;
	for (const c of chunks) {
		const part = c.subarray(0, all.length - offset);
		all.set(part, offset);
		offset += part.length;
		if (offset >= all.length) break;
	}
	const charset = /charset=["']?([\w-]+)/i.exec(res.headers.get('content-type') ?? '')?.[1];
	try {
		return new TextDecoder(charset ?? 'utf-8').decode(all);
	} catch {
		return new TextDecoder().decode(all);
	}
}
