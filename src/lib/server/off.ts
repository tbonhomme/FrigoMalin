import { eq } from 'drizzle-orm';
import type { Database } from './db';
import { productCache } from './db/schema';
import { parseQuantityText } from '$lib/units';
import { parseNutrientLevels, parseNutriscore, type NutrientLevels, type Nutriscore } from '$lib/nutrition';

export interface ProductInfo {
	barcode: string;
	found: boolean;
	name: string | null;
	quantityText: string | null;
	quantity: number | null;
	unit: string | null;
	imageUrl: string | null;
	nutriscore: Nutriscore | null;
	nova: number | null;
	nutrientLevels: NutrientLevels;
	cached: boolean;
}

const FOUND_TTL = 30 * 86_400_000; // 30 jours
const NOT_FOUND_TTL = 86_400_000; // 1 jour

export function isValidBarcode(code: string) {
	return /^\d{8,14}$/.test(code);
}

/**
 * Recherche un produit par code-barres.
 * Le cache D1 est consulté d'abord : Open Food Facts limite la lecture
 * à 15 requêtes / minute / IP.
 */
export async function lookupProduct(db: Database, barcode: string, userAgent: string): Promise<ProductInfo> {
	const cached = await db.select().from(productCache).where(eq(productCache.barcode, barcode)).get();
	if (cached) {
		const ttl = cached.found ? FOUND_TTL : NOT_FOUND_TTL;
		// Une fiche trouvée sans Nutri-Score date d'avant son ajout : on la recharge
		const stale = cached.found && cached.nutriscore === null;
		if (!stale && Date.now() - cached.fetchedAt.getTime() < ttl) {
			return {
				...cached,
				nutriscore: parseNutriscore(cached.nutriscore),
				nutrientLevels: parseNutrientLevels(cached.nutrientLevels ? JSON.parse(cached.nutrientLevels) : null),
				cached: true
			};
		}
	}

	const fields = 'product_name,product_name_fr,generic_name_fr,brands,quantity,product_quantity,product_quantity_unit,selected_images,image_front_url,nutriscore_grade,nova_group,nutrient_levels';
	let res: Response;
	try {
		res = await fetch(`https://world.openfoodfacts.org/api/v3/product/${barcode}?fields=${fields}&lc=fr`, {
			headers: { 'User-Agent': userAgent, Accept: 'application/json' },
			signal: AbortSignal.timeout(8000)
		});
	} catch {
		throw new Error("Open Food Facts ne répond pas pour l'instant. Complétez la fiche à la main.");
	}

	if (res.status === 429) {
		throw new Error('Open Food Facts est momentanément saturé (limite de 15 requêtes/minute). Réessayez dans un instant ou saisissez le produit à la main.');
	}

	let info: Omit<ProductInfo, 'cached'> = {
		barcode,
		found: false,
		name: null,
		quantityText: null,
		quantity: null,
		unit: null,
		imageUrl: null,
		nutriscore: 'unknown',
		nova: null,
		nutrientLevels: {}
	};

	if (res.ok || res.status === 404) {
		const body = (await res.json().catch(() => null)) as OffResponse | null;
		const p = body?.product;
		if (p && (body?.status === 'success' || body?.status === 'success_with_warnings')) {
			const name = p.product_name_fr || p.product_name || p.generic_name_fr || null;
			const parsed =
				p.product_quantity && p.product_quantity_unit
					? parseQuantityText(`${p.product_quantity} ${p.product_quantity_unit}`)
					: parseQuantityText(p.quantity);
			info = {
				barcode,
				found: Boolean(name),
				name: name ? [name, p.brands?.split(',')[0]?.trim()].filter(Boolean).join(' – ') : null,
				quantityText: p.quantity ?? null,
				quantity: parsed?.quantity ?? null,
				unit: parsed?.unit ?? null,
				imageUrl: pickImage(p),
				nutriscore: parseNutriscore(p.nutriscore_grade) ?? 'unknown',
				nova: [1, 2, 3, 4].includes(Number(p.nova_group)) ? Number(p.nova_group) : null,
				nutrientLevels: parseNutrientLevels(p.nutrient_levels)
			};
		}
	} else {
		throw new Error(`Open Food Facts a répondu ${res.status}`);
	}

	const row = { ...info, nutrientLevels: JSON.stringify(info.nutrientLevels), fetchedAt: new Date() };
	await db.insert(productCache).values(row).onConflictDoUpdate({ target: productCache.barcode, set: row });

	return { ...info, cached: false };
}

interface OffResponse {
	status?: string;
	product?: {
		product_name?: string;
		product_name_fr?: string;
		generic_name_fr?: string;
		brands?: string;
		quantity?: string;
		product_quantity?: string | number;
		product_quantity_unit?: string;
		image_front_url?: string;
		nutriscore_grade?: string;
		nova_group?: number | string;
		nutrient_levels?: Record<string, string>;
		selected_images?: {
			front?: { display?: Record<string, string>; small?: Record<string, string> };
		};
	};
}

function pickImage(p: NonNullable<OffResponse['product']>): string | null {
	const front = p.selected_images?.front;
	const pick = (m?: Record<string, string>) => m?.fr ?? (m ? Object.values(m)[0] : undefined);
	return pick(front?.display) ?? pick(front?.small) ?? p.image_front_url ?? null;
}
