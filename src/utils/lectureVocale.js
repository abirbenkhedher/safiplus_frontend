// ✅ Lecture à voix haute par le navigateur (gratuite, sans serveur) : voir components/common/EcouterBouton.jsx
export const lectureDisponible = () =>
  typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** Langue de la voix d'après le texte écrit (pas d'après la langue de la page). */
export const langueDuTexte = (texte) => {
  const t = String(texte || "");
  const arabe = (t.match(/[\u0600-\u06FF]/g) || []).length;
  const latin = (t.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  return arabe > latin ? "ar" : "fr";
};

/** Petits morceaux (fin de phrase, sinon espace) : certains navigateurs coupent les longues lectures. */
export const decouper = (texte, max = 180) => {
  const morceaux = [];
  for (const phrase of String(texte || "").split(/(?<=[.!?؟;])\s+|\n+/)) {
    let reste = phrase.trim();
    while (reste.length > max) {
      const espace = reste.lastIndexOf(" ", max);
      const fin = espace > 0 ? espace : max;
      morceaux.push(reste.slice(0, fin).trim());
      reste = reste.slice(fin).trim();
    }
    if (reste) morceaux.push(reste);
  }
  return morceaux;
};

/** Meilleure voix du téléphone pour la langue (null : le navigateur choisit). */
export const choisirVoix = (voix, langue) => {
  const code = (v) => String(v.lang || "").replace("_", "-").toLowerCase();
  const bonnes = (voix || []).filter((v) => code(v).split("-")[0] === langue);
  return bonnes.find((v) => langue === "fr" && code(v) === "fr-fr") || bonnes[0] || null;
};
