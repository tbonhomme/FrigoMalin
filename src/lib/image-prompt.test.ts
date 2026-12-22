import { describe, expect, it } from 'vitest';
import { cleanDishDescription, recipeImagePrompt, translateIngredient } from './image-prompt';

describe('translateIngredient', () => {
	it('traduit les ingrédients courants', () => {
		expect(translateIngredient('Courgettes')).toBe('zucchini');
		expect(translateIngredient('Gruyère râpé')).toBe('grated gruyère cheese');
		expect(translateIngredient('Lardons fumés')).toBe('bacon lardons');
		expect(translateIngredient('Pommes de terre')).toBe('potatoes');
	});
	it('garde le nom inconnu', () => {
		expect(translateIngredient('Kumquat confit')).toBe('Kumquat confit');
	});
});

describe('recipeImagePrompt', () => {
	it('liste les ingrédients visibles, sans le sel ni le poivre', () => {
		const p = recipeImagePrompt('Gratin de courgettes', ['Courgettes', 'Crème fraîche', 'Sel', 'Poivre', 'Œufs']);
		expect(p).toContain('zucchini, crème fraîche, eggs');
		expect(p).not.toMatch(/\bSel\b|\bPoivre\b/);
		expect(p).toContain('Gratin de courgettes');
	});
});

describe('image du plat fini', () => {
	it('commence par la description du plat quand elle existe', () => {
		const dish = 'a golden mashed potato gratin baked over crumbled black pudding, in a white ceramic dish.';
		const p = recipeImagePrompt('Parmentier de boudin noir', ['Pommes de terre', 'Boudins noirs', 'Beurre'], dish);
		expect(p.startsWith(`Professional food photography of ${dish}`)).toBe(true);
		expect(p).toContain('Parmentier de boudin noir');
		expect(p).toContain('potatoes');
	});
	it('nettoie la description renvoyée par le modèle', () => {
		expect(cleanDishDescription('<think>hmm</think>\n"A creamy soup\nin a bowl."')).toBe('A creamy soup in a bowl.');
		expect(cleanDishDescription('ok')).toBeNull();
		expect(cleanDishDescription(undefined)).toBeNull();
	});
});
