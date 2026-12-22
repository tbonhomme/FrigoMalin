import { describe, expect, it } from 'vitest';
import { recipeImagePrompt, translateIngredient } from './image-prompt';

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
