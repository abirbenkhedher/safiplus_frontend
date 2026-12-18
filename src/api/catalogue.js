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
export const classerArticles = async (ids, noeud, toutesBoutiques = false) => {
  try {
    return await apiClient.post("/catalogue/classer", { ids, noeud, toutesBoutiques });
  } catch (e) {
    // ✅ §2.8 Le reclassement change le taux de TVA d'articles qui suivent leur catégorie : on confirme
    if (e?.response?.data?.code !== "TVA_CONFIRMATION") throw e;
    const { confirmer } = await import("../utils/dialog");
    if (!(await confirmer({ title: "TVA des articles", message: e.response.data.message, confirmText: "Confirmer" }))) throw e;
    return apiClient.post("/catalogue/classer", { ids, noeud, toutesBoutiques, confirmerTva: true });
  }
};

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

