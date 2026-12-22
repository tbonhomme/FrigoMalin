import { describe, expect, it } from 'vitest';
import { AiError, callUsage, extractJson, friendlyAiError, aiResponseText, extractRecipeFromText, hasImage } from './ai';

describe('friendlyAiError', () => {
	it('traduit le refus de l’offre gratuite', () => {
		const e = friendlyAiError(
			new Error('5035: Model @cf/x is not available on the Workers Free plan. Upgrade to access this model: https://dash.cloudflare.com')
		);
		expect(e.message).toBe("Le modèle d'IA n'est pas inclus dans l'offre gratuite");
		expect(e.message).not.toMatch(/http|5035/);
	});
	it('traduit la saturation et le quota', () => {
		expect(friendlyAiError(new Error('3040: Out of capacity')).message).toMatch(/sollicitée/);
		expect(friendlyAiError(new Error('4006: you have used up your daily free allocation of 10,000 neurons')).message).toMatch(/quota/);
	});
	it('ne divulgue jamais une erreur brute inconnue', () => {
		expect(friendlyAiError(new Error('InferenceUpstreamError: boom')).message).toBe("L'IA n'a pas pu traiter la demande");
	});
	it('garde les messages déjà rédigés', () => {
		expect(friendlyAiError(new AiError('Aucune recette')).message).toBe('Aucune recette');
	});
});

describe('extractJson', () => {
	it('lit un JSON entouré de texte et de balises de réflexion', () => {
		expect(extractJson<{ a: number }>('<think>hmm {x}</think>Voici :\n```json\n{"a": 1}\n```')).toEqual({ a: 1 });
	});
	it('lève une erreur lisible sur un JSON cassé', () => {
		expect(() => extractJson('{"a": ')).toThrow(AiError);
	});
});

describe('callUsage', () => {
	it("utilise l'usage renvoyé par l'IA", () => {
		const c = callUsage('@cf/google/gemma-4-26b-a4b-it', [], 'x', { prompt_tokens: 1000, completion_tokens: 500 });
		expect(c.measured).toBe(true);
		expect(c.neurons).toBeCloseTo(9.091 + 13.6365, 3);
	});
	it('estime sans usage, image comprise', () => {
		const messages = [{ role: 'user', content: [{ type: 'text', text: 'abcd' }, { type: 'image_url' }] }];
		const c = callUsage('@cf/google/gemma-4-26b-a4b-it', messages, 'abcdefgh', undefined);
		expect(c.measured).toBe(false);
		expect(c.inputTokens).toBe(1 + 1500);
		expect(c.outputTokens).toBe(2);
	});
});

describe('aiResponseText', () => {
	it('lit les différents formats de réponse', () => {
		expect(aiResponseText({ response: '{"a":1}' })).toBe('{"a":1}');
		expect(aiResponseText({ choices: [{ message: { content: 'ok' } }] })).toBe('ok');
		expect(aiResponseText({ response: { title: 'x' } })).toBe('{"title":"x"}');
	});
	it('se rabat sur la réflexion quand la réponse finale est vide', () => {
		const res = { choices: [{ message: { content: null, reasoning_content: 'Voici : {"title":"Gratin"}' } }] };
		expect(aiResponseText(res)).toBe('Voici : {"title":"Gratin"}');
	});
	it('null si rien d’exploitable', () => {
		expect(aiResponseText({ choices: [{ message: { content: '  ', reasoning_content: 'je réfléchis…' } }] })).toBeNull();
		expect(aiResponseText(null)).toBeNull();
	});
});

describe('IA de secours Groq', () => {
	const recipeJson = '{"title":"Quiche","servings":4,"ingredients":[{"name":"Œufs","quantity":3,"unit":"piece"}],"steps":["Cuire"],"tags":[]}';
	const quotaError = { run: async () => { throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); } };

	it('prend le relais quand Workers AI n’a plus de neurones', async () => {
		const calls: { url: string; body: { model: string } }[] = [];
		const realFetch = globalThis.fetch;
		globalThis.fetch = (async (url: string, init: RequestInit) => {
			calls.push({ url, body: JSON.parse(String(init.body)) });
			return new Response(JSON.stringify({ choices: [{ message: { content: recipeJson } }], usage: { prompt_tokens: 100, completion_tokens: 50 } }));
		}) as typeof fetch;
		const logged: string[] = [];
		try {
			const env = { AI: quotaError, GROQ_API_KEY: 'k' } as unknown as App.Platform['env'];
			const r = await extractRecipeFromText(env, 'Quiche', 'texte de la page', (c) => logged.push(c.model));
			expect(r.title).toBe('Quiche');
			expect(calls[0].url).toContain('api.groq.com');
			expect(calls[0].body.model).toBe('qwen/qwen3.8-27b');
			expect(logged).toEqual(['groq:qwen/qwen3.8-27b']);
		} finally {
			globalThis.fetch = realFetch;
		}
	});

	it('sans clé Groq : message de quota épuisé', async () => {
		const env = { AI: quotaError } as unknown as App.Platform['env'];
		await expect(extractRecipeFromText(env, 'Quiche', 'texte')).rejects.toThrow(/quota gratuit/);
	});

	it('repère les messages avec image', () => {
		expect(hasImage([{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:' } }] }])).toBe(true);
		expect(hasImage([{ role: 'user', content: 'texte' }])).toBe(false);
	});
});
