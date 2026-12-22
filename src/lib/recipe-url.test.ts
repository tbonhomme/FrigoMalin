import { describe, expect, it } from 'vitest';
import {
	checkRecipeUrl,
	findUrl,
	pageText,
	pageTitle,
	parseIngredientLine,
	parseInstructions,
	parseYield,
	recipeFromHtml,
	siteName
} from './recipe-url';

const page = (ld: unknown) =>
	`<html><head><title>Ma page</title><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body>…</body></html>`;

describe('parseIngredientLine', () => {
	it('lit quantité, unité et nom', () => {
		expect(parseIngredientLine('200 g de farine')).toEqual({ name: 'Farine', quantity: 200, unit: 'g' });
		expect(parseIngredientLine('1,5 kg de pommes de terre')).toEqual({ name: 'Pommes de terre', quantity: 1.5, unit: 'kg' });
		expect(parseIngredientLine("20 cl d'eau")).toEqual({ name: 'Eau', quantity: 20, unit: 'cl' });
		expect(parseIngredientLine('3 œufs')).toEqual({ name: 'Œufs', quantity: 3, unit: 'piece' });
		expect(parseIngredientLine("2 cuillères à soupe d'huile d'olive")).toEqual({ name: "Huile d'olive", quantity: 2, unit: 'c.s.' });
		expect(parseIngredientLine('1 c. à café de sel')).toEqual({ name: 'Sel', quantity: 1, unit: 'c.c.' });
		expect(parseIngredientLine('1 cs de moutarde')).toEqual({ name: 'Moutarde', quantity: 1, unit: 'c.s.' });
		expect(parseIngredientLine('2 dl de lait')).toEqual({ name: 'Lait', quantity: 20, unit: 'cl' });
	});
	it('gère fractions, fourchettes et quantité après le nom', () => {
		expect(parseIngredientLine('1/2 citron')).toEqual({ name: 'Citron', quantity: 0.5, unit: 'piece' });
		expect(parseIngredientLine('½ botte de persil')).toEqual({ name: 'Botte de persil', quantity: 0.5, unit: 'piece' });
		expect(parseIngredientLine('2 à 3 gousses d&#39;ail')).toEqual({ name: "Gousses d'ail", quantity: 2, unit: 'piece' });
		expect(parseIngredientLine('Beurre : 50 g')).toEqual({ name: 'Beurre', quantity: 50, unit: 'g' });
	});
	it('garde un ingrédient sans quantité', () => {
		expect(parseIngredientLine('sel, poivre')).toEqual({ name: 'Sel, poivre', quantity: null, unit: 'piece' });
		expect(parseIngredientLine('   ')).toBeNull();
	});
});

describe('parseYield et parseInstructions', () => {
	it('nombre de personnes', () => {
		expect(parseYield('6 personnes')).toBe(6);
		expect(parseYield(['4', '4 parts'])).toBe(4);
		expect(parseYield(undefined)).toBe(4);
		expect(parseYield(100)).toBe(30);
	});
	it('étapes simples, HowToStep et sections', () => {
		expect(parseInstructions('Mélanger.\nCuire 20 min.')).toEqual(['Mélanger.', 'Cuire 20 min.']);
		expect(parseInstructions('<p>Étape 1. Éplucher</p><p>2) Cuire</p>')).toEqual(['Éplucher', 'Cuire']);
		expect(
			parseInstructions([
				{ '@type': 'HowToSection', name: 'Pâte', itemListElement: [{ '@type': 'HowToStep', text: 'Pétrir' }] },
				{ '@type': 'HowToStep', text: 'Enfourner &amp; servir' }
			])
		).toEqual(['Pétrir', 'Enfourner & servir']);
	});
});

describe('recipeFromHtml', () => {
	it('lit une recette schema.org dans un @graph', () => {
		const html = page({
			'@context': 'https://schema.org',
			'@graph': [
				{ '@type': 'WebPage', name: 'x' },
				{
					'@type': ['Recipe'],
					name: 'Gratin dauphinois',
					recipeYield: '6 personnes',
					recipeCategory: 'Accompagnement',
					recipeIngredient: ['1 kg de pommes de terre', '50 cl de crème', 'sel'],
					recipeInstructions: [{ '@type': 'HowToStep', text: 'Éplucher.' }, { '@type': 'HowToStep', text: 'Cuire 1 h.' }]
				}
			]
		});
		expect(recipeFromHtml(html)).toEqual({
			title: 'Gratin dauphinois',
			servings: 6,
			ingredients: [
				{ name: 'Pommes de terre', quantity: 1, unit: 'kg' },
				{ name: 'Crème', quantity: 50, unit: 'cl' },
				{ name: 'Sel', quantity: null, unit: 'piece' }
			],
			steps: ['Éplucher.', 'Cuire 1 h.'],
			tags: ['sale', 'accompagnement']
		});
	});
	it('devine dessert et sucré', () => {
		const r = recipeFromHtml(page([{ '@type': 'Recipe', name: 'Tarte', keywords: 'dessert, pommes', recipeIngredient: ['3 pommes'] }]));
		expect(r?.tags).toEqual(['sucre', 'dessert']);
	});
	it('null sans recette lisible', () => {
		expect(recipeFromHtml('<html><body>Rien</body></html>')).toBeNull();
		expect(recipeFromHtml(page({ '@type': 'Article', name: 'Blog' }))).toBeNull();
		expect(recipeFromHtml('<script type="application/ld+json">{abîmé</script>')).toBeNull();
	});
});

describe('adresses', () => {
	it('trouve une adresse dans un texte partagé', () => {
		expect(findUrl('Regarde ça https://www.marmiton.org/recettes/x.aspx.')).toBe('https://www.marmiton.org/recettes/x.aspx');
		expect(findUrl('pas de lien')).toBeNull();
	});
	it('refuse les adresses locales ou non web', () => {
		expect(checkRecipeUrl('https://www.750g.com/a.htm')).toBeInstanceOf(URL);
		for (const bad of ['ftp://a.fr/x', 'http://localhost/x', 'http://127.0.0.1/', 'http://[::1]/', 'http://intranet/', 'http://a.fr:8080/', 'pas une url'])
			expect(typeof checkRecipeUrl(bad)).toBe('string');
	});
	it('nom du site', () => {
		expect(siteName('https://www.marmiton.org/recettes/x')).toBe('marmiton.org');
		expect(siteName(null)).toBe('');
	});
});

describe('texte de page pour l’IA', () => {
	it('retire scripts et menus', () => {
		const html = '<title>Quiche &amp; co</title><nav>Menu</nav><script>x=1</script><h1>Quiche</h1><p>3 œufs</p>';
		expect(pageTitle(html)).toBe('Quiche & co');
		expect(pageText(html)).toBe('Quiche\n3 œufs');
	});
});
