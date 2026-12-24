// ✅ Greffon Vite de traduction : prépare les textes JSX mélangés (texte + valeurs) en messages
//    complets, avant la compilation JSX. Les fichiers sources ne sont jamais modifiés.
import { transformer } from "./analyse.js";

const DANS_SRC = /[\\/]src[\\/].*\.(jsx|js)$/;
const EXCLUS = /[\\/](node_modules|src[\\/]i18n)[\\/]/;

export default function traductionVite() {
  return {
    name: "safiteck-traduction",
    enforce: "pre",
    transform(code, id) {
      const fichier = id.split("?")[0];
      if (!DANS_SRC.test(fichier) || EXCLUS.test(fichier)) return null;
      return transformer(code, fichier);
    },
  };
}
