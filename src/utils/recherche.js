// ============================================================
// ✅ RECHERCHE (§2.2) — même règle que le serveur (backend src/utils/rechercheArticle.js) :
//   - code-barres ou référence EXACT : en tête (douchette, « CH-045 », « ch045 »)
//   - sinon tous les mots, dans n'importe quel ordre, sans accents ni casse ;
//     espaces et tirets ignorés en second choix (« 45 W » = « 45W »)
// ============================================================
export const plier = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const compact = (s) => plier(s).replace(/[^a-z0-9]/g, "");
const mots = (terme) => plier(terme).split(/\s+/).filter(Boolean);

/** 3 = code / référence exact, 2 = tous les mots, 1 = sans espaces ni ponctuation, 0 = non trouvé. */
export const scoreRecherche = ({ code = "", reference = "", texte = "" }, terme) => {
  const t = plier(terme).trim();
  if (!t) return 1;
  const ct = compact(t);
  if ((code && plier(code) === t) || (reference && plier(reference) === t)
    || (ct && (compact(code) === ct || compact(reference) === ct))) return 3;
  const tout = plier(`${code} ${reference} ${texte}`);
  const ms = mots(t);
  if (ms.every((m) => tout.includes(m))) return 2;
  const c = compact(tout);
  if (ms.every((m) => !compact(m) || c.includes(compact(m)))) return 1;
  return 0;
};

/** Code-barres ou référence exactement égal au texte (scan, saisie complète). */
export const estExact = ({ code = "", reference = "" }, texte) => {
  const t = compact(texte);
  return !!t && (compact(code) === t || compact(reference) === t);
};
