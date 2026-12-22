// src/utils/filtresMemoire.js
import { useCallback, useState } from "react";

// ============================================================
// ✅ FILTRES CONSERVÉS
// Les filtres / recherches d'une liste restent affichés après une opération
// (modifier, ajouter, encaisser…) et quand on revient sur la page.
// Ils ne s'effacent que :
//  - par le bouton « Effacer » de la page,
//  - en rechargeant la page soi-même (F5 : mémoire du navigateur vidée),
//  - à la déconnexion (viderFiltresMemoire, appelé par AuthContext).
// Rechargement AUTOMATIQUE (nouvelle version mise en ligne) : les filtres sont gardés
// (sauverAvantRechargementAuto, cf. main.jsx).
// ============================================================
const CLE_AUTO = "filtresMemoire:rechargementAuto";
const memoire = new Map();

// Retour d'un rechargement automatique : on reprend les filtres d'avant (une seule fois)
try {
  const brut = sessionStorage.getItem(CLE_AUTO);
  if (brut) {
    sessionStorage.removeItem(CLE_AUTO);
    Object.entries(JSON.parse(brut)).forEach(([k, v]) => memoire.set(k, v));
  }
} catch { /* stockage indisponible : filtres vides, comme après F5 */ }

/** À appeler juste avant un rechargement automatique de l'application. */
export const sauverAvantRechargementAuto = () => {
  try {
    sessionStorage.setItem(CLE_AUTO, JSON.stringify(Object.fromEntries(memoire)));
    sessionStorage.setItem("reparations_rechargement_auto", "1"); // filtres Réparations gardés aussi (filterStorage)
  } catch { /* ignoré */ }
};

/** Comme useState, mais la valeur survit à la sortie de la page (clé unique par filtre). */
export const useFiltreMemoire = (cle, initial) => {
  const [valeur, setValeur] = useState(() => {
    if (cle && memoire.has(cle)) return memoire.get(cle);
    return typeof initial === "function" ? initial() : initial;
  });
  const set = useCallback((v) => {
    setValeur((ancien) => {
      const nouveau = typeof v === "function" ? v(ancien) : v;
      if (cle) memoire.set(cle, nouveau); // cle vide : simple useState (non conservé)
      return nouveau;
    });
  }, [cle]);
  return [valeur, set];
};

export const viderFiltresMemoire = () => memoire.clear();

// ✅ V1.9 §19 : accès direct (position de défilement, tri, page des tableaux), mêmes règles d'effacement
export const lireMemoire = (cle) => memoire.get(cle);
export const ecrireMemoire = (cle, v) => { if (cle) memoire.set(cle, v); };
