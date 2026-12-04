import { useCallback, useEffect, useState } from "react";
import { getCatalogueParametres, getCatalogueArbre } from "../api/catalogue";

// ============================================================
// ✅ §2.3 Catalogue : réglage de la société (actif, noms des niveaux) + arbre
//    `actif = false` : aucun champ « Catalogue » n'est affiché.
// ============================================================
export const useCatalogue = ({ avecArbre = true } = {}) => {
  const [parametres, setParametres] = useState({ actif: false, niveaux: [] });
  const [noeuds, setNoeuds] = useState([]);
  const recharger = useCallback(() => {
    getCatalogueParametres().then((r) => setParametres(r.data.data)).catch(() => {});
    if (avecArbre) getCatalogueArbre().then((r) => setNoeuds(r.data.data || [])).catch(() => {});
  }, [avecArbre]);
  useEffect(() => { recharger(); }, [recharger]);
  return { ...parametres, noeuds, recharger };
};
