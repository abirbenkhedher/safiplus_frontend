// ✅ Dictée vocale : outils (voir components/common/DicteeBouton.jsx)
export const Reconnaissance = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
export const dicteeDisponible = () => !!Reconnaissance;

export const LANGUES = [
  { code: "fr-FR", court: "FR", nom: "Français" },
  { code: "ar-TN", court: "ع", nom: "Arabe (Tunisie)" },
];
export const CLE_LANGUE = "dictee.langue";
export const langueInitiale = () => {
  try { return localStorage.getItem(CLE_LANGUE) || "fr-FR"; } catch { return "fr-FR"; }
};

/** Ponctuation dite à voix haute → signes (français seulement). */
export const ponctuer = (t) => String(t || "")
  .replace(/\s*\bpoint d'interrogation\b/gi, " ?")
  .replace(/\s*\bpoint d'exclamation\b/gi, " !")
  .replace(/\s*\bpoint final\b/gi, ".")
  .replace(/\s*\bvirgule\b/gi, ",")
  .replace(/\s*(?:à la ligne|nouvelle ligne)\b\s*/gi, "\n")
  .replace(/[ \t]{2,}/g, " ");

/** Ajoute le texte dicté après le texte déjà écrit (espace, majuscule en début de phrase). */
export const ajouterDicte = (avant, dicte) => {
  const d = String(dicte || "").trim();
  if (!d) return avant || "";
  const a = String(avant || "");
  const debutPhrase = !a.trim() || /[.!?\n]\s*$/.test(a);
  const texte = debutPhrase ? d.charAt(0).toUpperCase() + d.slice(1) : d;
  if (!a) return texte;
  return /[\s\n]$/.test(a) ? a + texte : `${a} ${texte}`;
};

