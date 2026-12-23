import type { PageServerLoad } from './$types';
import { requireHousehold } from '$lib/server/guards';
import { communityPhotoKey, listCommunity } from '$lib/server/community';
import { parseTagsColumn } from '$lib/recipe-tags';
import { photoSrc } from '$lib/image';
import { searchKey } from '$lib/community';

/** Recettes partagées par toutes les familles FrigoMalin */
export const load: PageServerLoad = async ({ locals, url }) => {
	const { household, db } = requireHousehold(locals, url);
	const rows = await listCommunity(db);
	return {
		recipes: rows.map((r) => ({
			id: r.id,
			title: r.title,
			servings: r.servings,
			author: r.author ?? 'Une famille',
			mine: r.householdId === household.id,
			tags: parseTagsColumn(r.tags),
			photo: photoSrc(communityPhotoKey(r)),
			ingredientCount: r.ingredients.length,
			search: searchKey([r.title, ...r.ingredients].join(' '))
		}))
	};
};
