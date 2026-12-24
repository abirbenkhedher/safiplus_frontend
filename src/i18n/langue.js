// ============================================================
// ✅ Langue de l'interface : français (par défaut), arabe (de droite à gauche), anglais.
//    Choisie une fois au démarrage : le petit script de index.html a déjà posé
//    <html lang dir> et la bonne feuille Bootstrap avant l'affichage (pas de clignotement).
//    Changer de langue = enregistrer le choix puis recharger la page.
// ============================================================
export const LANGUES = [
  { code: "fr", nom: "Français", court: "FR", dir: "ltr" },
  { code: "ar", nom: "العربية", court: "ع", dir: "rtl" },
  { code: "en", nom: "English", court: "EN", dir: "ltr" },
];
export const CLE_LANGUE = "safiteck.langue";
const CODES = LANGUES.map((l) => l.code);
export const langueValide = (l) => CODES.includes(l);

/** Pages publiques (suivi par QR) : sans choix enregistré, on suit la langue du téléphone du client. */
const estPagePublique = (p) => /^\/(suivi|s)\//.test(p || "");

export function langueDemarrage() {
  try {
    const posee = typeof document !== "undefined" ? document.documentElement.getAttribute("data-langue") : null;
    if (langueValide(posee)) return posee;
    const l = localStorage.getItem(CLE_LANGUE);
    if (langueValide(l)) return l;
    if (typeof location !== "undefined" && estPagePublique(location.pathname)) {
      const n = String(navigator.language || "").slice(0, 2).toLowerCase();
      if (n === "ar" || n === "en") return n;
    }
  } catch { /* stockage indisponible */ }
  return "fr";
}

export const LANGUE = langueDemarrage();
export const RTL = LANGUE === "ar";
export const INFOS_LANGUE = LANGUES.find((l) => l.code === LANGUE);

// <html lang dir> (déjà posés par index.html ; utile en test et si le script a été bloqué)
try {
  if (typeof document !== "undefined") {
    const h = document.documentElement;
    if (h.getAttribute("lang") !== LANGUE) h.setAttribute("lang", LANGUE);
    if (h.getAttribute("dir") !== INFOS_LANGUE.dir) h.setAttribute("dir", INFOS_LANGUE.dir);
  }
} catch { /* pas de document */ }

/** Enregistre la langue choisie (sur ce navigateur) et recharge la page. */
export function changerLangue(code, { recharger = true } = {}) {
  if (!langueValide(code)) return;
  try { localStorage.setItem(CLE_LANGUE, code); } catch { /* stockage indisponible */ }
  if (recharger && code !== LANGUE && typeof window !== "undefined") window.location.reload();
}
