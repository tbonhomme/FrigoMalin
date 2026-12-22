/**
 * Visuel de partage d'une recette pour les réseaux sociaux, dessiné dans un
 * canvas aux couleurs de la charte FrigoMalin (bleu turquoise, orange
 * clémentine, Plus Jakarta Sans + Inter). Tout se fait dans le navigateur :
 * rien n'est envoyé ni stocké sur le serveur.
 */

export type ShareFormat = 'carre' | 'story';

export const SHARE_FORMATS: Record<ShareFormat, { label: string; hint: string; width: number; height: number }> = {
	carre: { label: 'Carré', hint: 'Publication Instagram, Facebook', width: 1080, height: 1080 },
	story: { label: 'Story', hint: 'Story Instagram, Facebook, WhatsApp', width: 1080, height: 1920 }
};

export interface ShareRecipe {
	title: string;
	servings: number;
	ingredients: { label: string }[];
	steps: string[];
	/** Image du plat (photo du foyer, photo libre ou image IA), facultative */
	image?: string | null;
	/** Auteur et licence d'une photo libre, écrits sur l'image */
	imageCredit?: string | null;
}

/** Couleurs fixes de la charte (version claire), indépendantes du thème du foyer. */
const C = {
	primary: '#0891b2',
	primaryDark: '#0e7490',
	primarySoft: '#ecfeff',
	primaryText: '#155e75',
	accent: '#f97316',
	accentSoft: '#fff7ed',
	text: '#1f2937',
	muted: '#6b7280',
	card: '#ffffff',
	border: '#e5e7eb'
};
const DISPLAY = '"Plus Jakarta Sans Variable", "Plus Jakarta Sans", system-ui, sans-serif';
const BODY = '"Inter Variable", Inter, system-ui, sans-serif';

async function loadFonts() {
	if (typeof document === 'undefined' || !document.fonts) return;
	await Promise.all(
		[`800 64px ${DISPLAY}`, `700 40px ${DISPLAY}`, `400 32px ${BODY}`, `600 32px ${BODY}`].map((f) =>
			document.fonts.load(f).catch(() => undefined)
		)
	);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
	return new Promise((resolve) => {
		const img = new Image();
		img.onload = () => resolve(img);
		img.onerror = () => resolve(null);
		img.src = src;
	});
}

/** Coupe un texte en lignes de largeur maximale ; tronque avec « … » au-delà de maxLines. */
export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = Infinity): string[] {
	const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
	const lines: string[] = [];
	let line = '';
	for (const word of words) {
		const test = line ? `${line} ${word}` : word;
		if (ctx.measureText(test).width <= maxWidth || !line) {
			line = test;
		} else {
			lines.push(line);
			line = word;
		}
	}
	if (line) lines.push(line);
	if (lines.length <= maxLines) return lines;
	const kept = lines.slice(0, maxLines);
	let last = kept[maxLines - 1];
	while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1).trimEnd();
	kept[maxLines - 1] = `${last}…`;
	return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
}

/** Dessine une image en la recadrant pour remplir le rectangle (comme object-fit: cover), coins arrondis */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
	const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
	const sw = w / scale;
	const sh = h / scale;
	ctx.save();
	roundRect(ctx, x, y, w, h, r);
	ctx.clip();
	ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
	ctx.restore();
}

/** Crédit (auteur, licence) écrit en petit en bas de l'image, sur un bandeau sombre */
function drawCredit(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, h: number, r: number) {
	const size = 18;
	ctx.save();
	roundRect(ctx, x, y, w, h, r);
	ctx.clip();
	ctx.font = `500 ${size}px ${BODY}`;
	const lines = wrapText(ctx, text, w - 24, 2);
	const lh = size + 4;
	const band = lines.length * lh + 12;
	ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
	ctx.fillRect(x, y + h - band, w, band);
	ctx.fillStyle = '#ffffff';
	ctx.textBaseline = 'top';
	lines.forEach((l, i) => ctx.fillText(l, x + 12, y + h - band + 6 + i * lh));
	ctx.restore();
}

/** Dessine le visuel et le renvoie sous forme d'image PNG. */
export async function renderShareCard(recipe: ShareRecipe, format: ShareFormat): Promise<Blob> {
	const [, photo] = await Promise.all([loadFonts(), recipe.image ? loadImage(recipe.image) : null]);
	const { width: W, height: H } = SHARE_FORMATS[format];
	const canvas = document.createElement('canvas');
	canvas.width = W;
	canvas.height = H;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Canvas indisponible');
	const story = format === 'story';
	const M = 64; // marge extérieure

	// Fond : turquoise pâle + deux pastilles décoratives
	ctx.fillStyle = C.primarySoft;
	ctx.fillRect(0, 0, W, H);
	ctx.fillStyle = 'rgba(8, 145, 178, 0.08)';
	ctx.beginPath();
	ctx.arc(W - 80, 120, 260, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = 'rgba(249, 115, 22, 0.08)';
	ctx.beginPath();
	ctx.arc(60, H - 140, 220, 0, Math.PI * 2);
	ctx.fill();

	// En-tête : bandeau turquoise avec le titre
	let y = story ? 140 : M;
	ctx.font = `800 ${story ? 76 : 64}px ${DISPLAY}`;
	const titleLines = wrapText(ctx, recipe.title, W - 2 * M - 96, story ? 4 : 2);
	const titleLH = story ? 90 : 76;
	const headerH = 120 + titleLines.length * titleLH;
	const grad = ctx.createLinearGradient(0, y, W, y + headerH);
	grad.addColorStop(0, C.primary);
	grad.addColorStop(1, C.primaryDark);
	ctx.fillStyle = grad;
	roundRect(ctx, M, y, W - 2 * M, headerH, 36);
	ctx.fill();

	ctx.fillStyle = C.accent;
	roundRect(ctx, M + 48, y + 40, 230, 48, 24);
	ctx.fill();
	ctx.fillStyle = '#ffffff';
	ctx.font = `700 24px ${DISPLAY}`;
	ctx.textBaseline = 'middle';
	ctx.fillText('RECETTE MALINE', M + 70, y + 65);

	ctx.textBaseline = 'alphabetic';
	ctx.font = `800 ${story ? 76 : 64}px ${DISPLAY}`;
	titleLines.forEach((l, i) => ctx.fillText(l, M + 48, y + 100 + titleLH * (i + 1) - 14));
	y += headerH + 32;

	// Story : grande image du plat sous le titre
	if (photo && story) {
		const ph = 560;
		drawCover(ctx, photo, M, y, W - 2 * M, ph, 36);
		if (recipe.imageCredit) drawCredit(ctx, recipe.imageCredit, M, y, W - 2 * M, ph, 36);
		y += ph + 32;
	}

	// Carte blanche du contenu
	const footerH = 150;
	const cardBottom = H - (story ? 140 : M) - footerH;
	const cardH = cardBottom - y;
	ctx.save();
	ctx.shadowColor = 'rgba(31, 41, 55, 0.08)';
	ctx.shadowBlur = 24;
	ctx.shadowOffsetY = 6;
	ctx.fillStyle = C.card;
	roundRect(ctx, M, y, W - 2 * M, cardH, 36);
	ctx.fill();
	ctx.restore();

	const pad = 48;
	const left = M + pad;
	// Carré : l'image du plat occupe la droite de la carte
	const side = photo && !story ? Math.min(cardH - 2 * pad, 400) : 0;
	if (side > 0) {
		drawCover(ctx, photo!, W - M - pad - side, y + pad, side, side, 28);
		if (recipe.imageCredit) drawCredit(ctx, recipe.imageCredit, W - M - pad - side, y + pad, side, side, 28);
	}
	const innerW = W - 2 * M - 2 * pad - (side ? side + 40 : 0);
	let cy = y + pad + 40;

	ctx.fillStyle = C.primaryText;
	ctx.font = `700 40px ${DISPLAY}`;
	ctx.fillText('Ingrédients', left, cy);
	const head = 'Ingrédients';
	const hw = ctx.measureText(head).width;
	ctx.fillStyle = C.accent;
	ctx.font = `600 30px ${BODY}`;
	ctx.fillText(`· ${recipe.servings} pers.`, left + hw + 16, cy);
	cy += 28;

	// Les étapes ne tiennent que dans le format story
	const stepsReserve = story && recipe.steps.length ? Math.round(cardH * 0.45) : 0;
	const ingBottom = y + cardH - pad - stepsReserve;
	const twoCols = !side && recipe.ingredients.length > (story ? 7 : 6);
	const colW = twoCols ? (innerW - 32) / 2 : innerW;
	const lineH = 50;
	ctx.font = `400 32px ${BODY}`;
	const perCol = Math.max(1, Math.floor((ingBottom - cy) / lineH));
	const capacity = perCol * (twoCols ? 2 : 1);
	const shown = recipe.ingredients.length > capacity ? recipe.ingredients.slice(0, capacity - 1) : recipe.ingredients;
	const hidden = recipe.ingredients.length - shown.length;
	const items = hidden ? [...shown.map((i) => i.label), `+ ${hidden} autre${hidden > 1 ? 's' : ''}…`] : shown.map((i) => i.label);
	const rows = twoCols ? Math.min(perCol, Math.ceil(items.length / 2)) : items.length;
	items.forEach((label, i) => {
		const col = twoCols ? Math.floor(i / rows) : 0;
		const row = twoCols ? i % rows : i;
		const x = left + col * (colW + 32);
		const ly = cy + row * lineH + 36;
		const more = hidden && i === items.length - 1;
		if (!more) {
			ctx.fillStyle = C.primary;
			ctx.beginPath();
			ctx.arc(x + 8, ly - 11, 7, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.fillStyle = more ? C.muted : C.text;
		ctx.fillText(wrapText(ctx, label, colW - 32, 1)[0] ?? '', x + 30, ly);
	});

	if (stepsReserve) {
		// les étapes récupèrent la place laissée libre par les ingrédients
		let sy = cy + rows * lineH + 40;
		ctx.strokeStyle = C.border;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(left, sy);
		ctx.lineTo(left + innerW, sy);
		ctx.stroke();
		sy += 64;
		ctx.fillStyle = C.primaryText;
		ctx.font = `700 40px ${DISPLAY}`;
		ctx.fillText('Préparation', left, sy);
		sy += 24;
		const stepsBottom = y + cardH - pad;
		const sLH = 42;
		for (let i = 0; i < recipe.steps.length; i++) {
			ctx.font = `400 30px ${BODY}`;
			const room = Math.floor((stepsBottom - sy - 12) / sLH);
			if (room < 1) break;
			const last = i === recipe.steps.length - 1;
			const lines = wrapText(ctx, recipe.steps[i], innerW - 64, room);
			const truncated = !last && lines[lines.length - 1].endsWith('…') && lines.length === room;
			// pastille numérotée orange
			ctx.fillStyle = C.accent;
			ctx.beginPath();
			ctx.arc(left + 20, sy + 30, 20, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = '#ffffff';
			ctx.font = `700 22px ${DISPLAY}`;
			ctx.textAlign = 'center';
			ctx.fillText(String(i + 1), left + 20, sy + 38);
			ctx.textAlign = 'left';
			ctx.fillStyle = C.text;
			ctx.font = `400 30px ${BODY}`;
			lines.forEach((l, j) => ctx.fillText(l, left + 64, sy + 40 + j * sLH));
			sy += lines.length * sLH + 16;
			if (truncated) break;
		}
	}

	// Pied : icône et nom de l'appli
	const fy = cardBottom + 28;
	const icon = await loadImage('/icon-192.png');
	let tx = M;
	if (icon) {
		const size = 112;
		ctx.save();
		roundRect(ctx, M, fy + 4, size, size, 26);
		ctx.clip();
		ctx.drawImage(icon, M, fy + 4, size, size);
		ctx.restore();
		tx = M + size + 24;
	}
	ctx.fillStyle = C.primaryText;
	ctx.font = `800 40px ${DISPLAY}`;
	ctx.fillText('Frigo', tx, fy + 58);
	const fw = ctx.measureText('Frigo').width;
	ctx.fillStyle = C.accent;
	ctx.fillText('Malin', tx + fw, fy + 58);
	ctx.fillStyle = C.muted;
	ctx.font = `400 26px ${BODY}`;
	ctx.fillText('Cuisinez ce que vous avez, gaspillez moins.', tx, fy + 98);

	return new Promise((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image impossible à générer'))), 'image/png')
	);
}

/** Texte d'accompagnement de la publication. */
export function shareCaption(recipe: ShareRecipe): string {
	const ings = recipe.ingredients.map((i) => `• ${i.label}`).join('\n');
	return `${recipe.title} (${recipe.servings} pers.)\n\n${ings}\n\nRecette partagée avec FrigoMalin 🍽️, l'appli anti-gaspi de la famille\n#FrigoMalin #antigaspi #recette #faitmaison`;
}

export function shareFileName(title: string, format: ShareFormat): string {
	const slug = title
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 50);
	return `frigomalin-${slug || 'recette'}-${format}.png`;
}
