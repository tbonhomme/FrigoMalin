/**
 * Recettes de la communauté : une famille peut partager une de ses recettes avec
 * toutes les familles inscrites. Les recettes recopiées d'un magazine ou d'un site
 * ne peuvent pas l'être (droits d'auteur), ni celles reprises de la communauté.
 */
export type RecipeSource = 'manuel' | 'magazine' | 'ia' | 'web' | 'communaute';

/** Pourquoi cette recette ne peut pas être partagée avec la communauté (null = elle le peut) */
export function communityBlockReason(source: RecipeSource, sourceUrl?: string | null): string | null {
	if (source === 'magazine') return "Recette numérisée d'un magazine : elle reste dans votre famille (droits d'auteur).";
	if (source === 'web' || sourceUrl) return "Recette importée d'un site : elle reste dans votre famille (droits d'auteur).";
	if (source === 'communaute') return "Cette recette vient déjà de la communauté : seule la famille qui l'a écrite peut la partager.";
	return null;
}

/** Recherche sans accents ni majuscules */
export function searchKey(s: string) {
	return s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim();
}
