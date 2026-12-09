// src/utils/filtresMemoire.js
import { useCallback, useState } from "react";

// ============================================================
// ✅ FILTRES CONSERVÉS
// Les filtres / recherches d'une liste restent affichés après une opération
// (modifier, ajouter, encaisser…) et quand on revient sur la page.
// Ils ne s'effacent que :
//  - par le bouton « Effacer » de la page,
//  - en rechargeant la page (mémoire du navigateur vidée),
//  - à la déconnexion (viderFiltresMemoire, appelé par AuthContext).
// ============================================================
const memoire = new Map();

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
