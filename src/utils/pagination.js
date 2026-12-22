import { useState } from "react";
import { useFiltreMemoire } from "./filtresMemoire";

// ============================================================
// ✅ Découpage en pages commun à tous les tableaux (voir components/common/Pagination.jsx)
// usePagination(lignes) : la page revient à 1 quand la liste change de taille (filtre, recherche).
// ============================================================
export const TAILLES_PAGE = [20, 50, 100];
export const TOUS = "all";

// cle (facultatif, V1.9 §19) : page et lignes par page gardées au retour sur la page (comme les filtres)
export const usePagination = (lignes, parPageInitial = 20, cle = null) => {
  const liste = Array.isArray(lignes) ? lignes : [];
  const [page, setPage] = useFiltreMemoire(cle ? `page:${cle}` : null, 1);
  const [parPage, setParPage] = useFiltreMemoire(cle ? `parpage:${cle}` : null, parPageInitial);
  // Filtre / recherche : la liste change de taille → retour à la première page
  // (sauf au 1er chargement : liste vide → lignes, pour retrouver la page gardée)
  const [tailleVue, setTailleVue] = useState(liste.length);
  if (tailleVue !== liste.length) { const avant = tailleVue; setTailleVue(liste.length); if (avant > 0) setPage(1); }
  const total = liste.length;
  const nbPages = parPage === TOUS ? 1 : Math.max(1, Math.ceil(total / parPage));
  const courante = Math.min(page, nbPages);
  const visibles = parPage === TOUS ? liste : liste.slice((courante - 1) * parPage, courante * parPage);
  return {
    visibles, total, page: courante, nbPages, parPage,
    setPage, setParPage: (n) => { setParPage(n); setPage(1); },
  };
};
