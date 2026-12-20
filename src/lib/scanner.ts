/**
 * Lecture de codes-barres alimentaires dans le navigateur avec zxing-wasm.
 * Le fichier .wasm est servi par l'application (pas de CDN externe).
 */
import type { ReaderOptions } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

const OPTIONS: ReaderOptions = {
	formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
	tryHarder: true,
	maxNumberOfSymbols: 1
};

let modulePromise: Promise<typeof import('zxing-wasm/reader')> | null = null;

function loadReader() {
	if (!modulePromise) {
		modulePromise = import('zxing-wasm/reader').then((mod) => {
			mod.prepareZXingModule({
				overrides: {
					locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path)
				}
			});
			return mod;
		});
	}
	return modulePromise;
}

export async function decode(input: ImageData | Blob): Promise<string | null> {
	const { readBarcodes } = await loadReader();
	const results = await readBarcodes(input, OPTIONS);
	const hit = results.find((r) => r.isValid && r.text);
	return hit ? hit.text : null;
}

export function preloadScanner() {
	void loadReader();
}
