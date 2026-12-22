import { describe, expect, it } from 'vitest';
import { APP_ADDRESS, shareCaption, shareFileName } from './share-card';

const recipe = {
	title: 'Parmentier de boudin noir',
	servings: 4,
	ingredients: [{ label: '4 boudins noirs' }, { label: '1 kg de pommes de terre' }],
	steps: ['Cuire les pommes de terre.', '  ', 'Écraser en purée.']
};

describe('shareCaption', () => {
	it('liste les étapes numérotées et rappelle l’adresse de l’appli', () => {
		const text = shareCaption(recipe);
		expect(text).toContain('Préparation :\n1. Cuire les pommes de terre.\n2. Écraser en purée.');
		expect(text).toContain(`https://${APP_ADDRESS}`);
	});

	it('n’ajoute pas de rubrique Préparation sans étapes', () => {
		expect(shareCaption({ ...recipe, steps: [] })).not.toContain('Préparation');
	});
});

describe('shareFileName', () => {
	it('numérote les images de préparation', () => {
		expect(shareFileName(recipe.title, 'carre')).toBe('frigomalin-parmentier-de-boudin-noir-carre.png');
		expect(shareFileName(recipe.title, 'story', 2)).toBe('frigomalin-parmentier-de-boudin-noir-story-preparation-2.png');
	});
});
