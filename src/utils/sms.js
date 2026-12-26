// ============================================================
// ✅ SMS : aperçu et longueur, côté interface
//  Même logique que le serveur (safiplus_backend/src/utils/smsModeles.js) : garder les deux alignés.
// ============================================================

/** Remplace les variables connues ; une variable inconnue reste telle quelle. */
export const rendreSms = (texte, vars = {}) => String(texte || "")
  .replace(/\{([a-z_]+)\}/g, (m, k) => (Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k] ?? "") : m))
  .replace(/[ \t]*\([ \t]*\)/g, "") // ✅ Description du problème dans le SMS : « () » vide retiré, comme le serveur
  .replace(/[ \t]{2,}/g, " ")
  .trim();

// Alphabet GSM : 160 caractères par SMS ; sinon Unicode : 70.
// é è à ù ì ò sont GSM ; ê â î ô ç, l'arabe, les emojis… ne le sont pas.
const GSM_BASE = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXT = "^{}\\[~]|€\f";

export const infosSms = (texte) => {
  const car = [...String(texte || "")];
  const horsGsm = [...new Set(car.filter((c) => !GSM_BASE.includes(c) && !GSM_EXT.includes(c)))];
  const unicode = horsGsm.length > 0;
  const longueur = unicode ? car.length : car.reduce((n, c) => n + (GSM_EXT.includes(c) ? 2 : 1), 0);
  const [un, plusieurs] = unicode ? [70, 67] : [160, 153];
  const parties = longueur === 0 ? 0 : longueur <= un ? 1 : Math.ceil(longueur / plusieurs);
  return { longueur, unicode, parties, parSms: parties > 1 ? plusieurs : un, horsGsm };
};

// Caractères courants hors GSM → équivalent GSM (proposé à l'utilisateur, jamais appliqué sans lui)
const REMPLACEMENTS = { "ê": "e", "ë": "e", "â": "a", "î": "i", "ï": "i", "ô": "o", "û": "u", "ç": "c", "Ê": "E", "Â": "A", "Î": "I", "Ô": "O", "Û": "U", "È": "E", "À": "A", "’": "'", "‘": "'", "«": '"', "»": '"', "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", " ": " " };
/** Texte sans les caractères qui font passer en Unicode (quand c'est possible). */
export const versGsm = (texte) => [...String(texte || "")].map((c) => REMPLACEMENTS[c] ?? c).join("");

/** « 1 SMS · 98 / 160 » */
export const resumeSms = (i) => (i.parties === 0
  ? "Message vide"
  : `${i.parties} SMS · ${i.longueur} caractère${i.longueur > 1 ? "s" : ""}${i.parties === 1 ? ` / ${i.parSms}` : ` (${i.parSms} par SMS)`}`);
