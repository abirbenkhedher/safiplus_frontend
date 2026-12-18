// ✅ §3.3 Lecture de photos : fichiers de Tesseract (libre, gratuit) servis par notre propre serveur.
// Copiés de node_modules vers public/ocr/ avant « dev » et « build » : rien n'est chargé d'un site extérieur.
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const nm = (p) => join(racine, "node_modules", p);
const dest = join(racine, "public", "ocr");
mkdirSync(dest, { recursive: true });
const fichiers = [
  [nm("tesseract.js/dist/worker.min.js"), "worker.min.js"],
  [nm("tesseract.js-core/tesseract-core-simd-lstm.wasm.js"), "tesseract-core-simd-lstm.wasm.js"],
  [nm("tesseract.js-core/tesseract-core-lstm.wasm.js"), "tesseract-core-lstm.wasm.js"],
  [nm("@tesseract.js-data/fra/4.0.0_best_int/fra.traineddata.gz"), "fra.traineddata.gz"],
  [nm("@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz"), "eng.traineddata.gz"],
];
for (const [src, nom] of fichiers) {
  if (!existsSync(src)) { console.warn(`[ocr] manquant : ${src} (npm install)`); continue; }
  copyFileSync(src, join(dest, nom));
}
console.log("[ocr] fichiers de lecture copiés dans public/ocr/");
