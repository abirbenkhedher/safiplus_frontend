import { useState } from "react";

// ============================================================
// ✅ Découpage en pages commun à tous les tableaux (voir components/common/Pagination.jsx)
// usePagination(lignes) : la page revient à 1 quand la liste change de taille (filtre, recherche).
// ============================================================
export const TAILLES_PAGE = [20, 50, 100];
export const TOUS = "all";

export const usePagination = (lignes, parPageInitial = 20) => {
  const liste = Array.isArray(lignes) ? lignes : [];
  const [page, setPage] = useState(1);
  const [parPage, setParPage] = useState(parPageInitial);
  // Filtre / recherche : la liste change de taille → retour à la première page
  const [tailleVue, setTailleVue] = useState(liste.length);
  if (tailleVue !== liste.length) { setTailleVue(liste.length); setPage(1); }
  const total = liste.length;
  const nbPages = parPage === TOUS ? 1 : Math.max(1, Math.ceil(total / parPage));
  const courante = Math.min(page, nbPages);
  const visibles = parPage === TOUS ? liste : liste.slice((courante - 1) * parPage, courante * parPage);
  return {
    visibles, total, page: courante, nbPages, parPage,
    setPage, setParPage: (n) => { setParPage(n); setPage(1); },
  };
};
