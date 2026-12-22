import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	compilerOptions: {
		// use:enhance et class: restent la syntaxe documentée de SvelteKit 2
		warningFilter: (w) =>
			!['action_deprecated', 'class_directive_deprecated'].includes(w.code) &&
			// fichier généré par SvelteKit lui-même
			!(w.code === 'const_tag_deprecated' && w.filename?.includes('.svelte-kit/generated'))
	},
	kit: {
		adapter: adapter(),
		// vérifie chaque minute si une nouvelle version est en ligne (voir +layout.svelte)
		version: { pollInterval: 60_000 }
	}
};

export default config;
