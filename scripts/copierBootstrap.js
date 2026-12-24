// ✅ Langues : la feuille Bootstrap est choisie AVANT l'affichage (index.html) —
//    normale (français, anglais) ou miroir de droite à gauche (arabe).
//    Copiée de node_modules vers public/vendor/ avant « dev » et « build ».
import { copyFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(racine, "node_modules", "bootstrap", "dist", "css");
const dest = join(racine, "public", "vendor");
mkdirSync(dest, { recursive: true });
for (const nom of ["bootstrap.min.css", "bootstrap.rtl.min.css"]) {
  const f = join(src, nom);
  if (!existsSync(f)) { console.warn(`[bootstrap] manquant : ${f} (npm install)`); continue; }
  copyFileSync(f, join(dest, nom));
}
console.log("[bootstrap] feuilles copiées dans public/vendor/");
