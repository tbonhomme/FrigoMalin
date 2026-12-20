import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit()],
	optimizeDeps: {
		// zxing-wasm charge son propre fichier .wasm : on évite le pré-bundling
		exclude: ['zxing-wasm']
	},
	test: {
		include: ['src/**/*.test.ts']
	}
});
