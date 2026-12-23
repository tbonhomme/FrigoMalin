import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { extractRecipeFromText, friendlyAiError } from '$lib/server/ai';
import { aiUsageRecorder } from '$lib/server/ai-usage';
import { assertAiAllowed } from '$lib/server/ai-quota';
import { fetchRecipePage } from '$lib/server/recipe-url';
import { isBotChallenge, pageText, pageTitle, recipeFromHtml, recipeFromMarkup } from '$lib/recipe-url';

/**
 * Import d'une recette depuis l'adresse d'une page web.
 * La fiche schema.org de la page est lue sans IA ; à défaut, l'IA lit le texte
 * de la page (compte dans les crédits IA de la famille).
 */
export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user || !locals.household) error(401, 'Connexion requise');
	const { household, user, db } = requireHousehold(locals);
	const body = (await request.json().catch(() => ({}))) as { url?: unknown };
	if (typeof body.url !== 'string' || !body.url.trim()) error(400, 'Adresse manquante');

	try {
		const page = await fetchRecipePage(body.url.slice(0, 2000));
		if (isBotChallenge(page.html))
			return json({ message: 'Ce site bloque la lecture automatique de ses pages : copiez la recette à la main' }, { status: 422 });
		const found = recipeFromHtml(page.html) ?? recipeFromMarkup(page.html);
		if (found) return json({ recipe: found, sourceUrl: page.url, via: 'page' });

		const text = pageText(page.html);
		if (text.length < 80) return json({ message: "Aucune recette n'a été trouvée sur cette page" }, { status: 422 });
		await assertAiAllowed(db, household, platform?.env);
		const recipe = await extractRecipeFromText(
			platform!.env,
			pageTitle(page.html),
			text,
			aiUsageRecorder(db, platform, { householdId: household.id, userId: user.id }, 'scan')
		);
		return json({ recipe, sourceUrl: page.url, via: 'ia' });
	} catch (e) {
		console.error('import recette par adresse', e);
		return json({ message: friendlyAiError(e).message }, { status: 422 });
	}
};
