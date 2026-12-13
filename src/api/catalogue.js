import apiClient from "./client";

// ============================================================
// ✅ §2.3 Catalogue d'articles (arbre facultatif, 4 niveaux)
// ============================================================
export const getCatalogueParametres = () => apiClient.get("/catalogue/parametres");
export const setCatalogueParametres = (data) => apiClient.put("/catalogue/parametres", data);
export const getCatalogueArbre = (params) => apiClient.get("/catalogue/arbre", { params });
export const createNoeudCatalogue = (data) => apiClient.post("/catalogue", data);
export const updateNoeudCatalogue = (id, data) => apiClient.put(`/catalogue/${id}`, data);
export const deleteNoeudCatalogue = (id) => apiClient.delete(`/catalogue/${id}`);
export const classerArticles = (ids, noeud, toutesBoutiques = false) => apiClient.post("/catalogue/classer", { ids, noeud, toutesBoutiques });

// ✅ Lot 2 : statistiques par catalogue
export const getStatsCatalogue = (params) => apiClient.get("/catalogue/statistiques", { params });
export const telechargerStatsCatalogue = async (params) => {
  const r = await apiClient.get("/catalogue/statistiques", { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = `ventes-par-catalogue-${params.from || ""}-${params.to || ""}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
};

// ✅ Rattacher plusieurs niveaux (familles…) sous un rayon (parent null = premier niveau)
export const rattacherNoeuds = (ids, parent) => apiClient.post("/catalogue/rattacher", { ids, parent: parent || null });
