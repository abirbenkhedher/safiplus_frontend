import apiClient from "./client";

// ============================================================
// ✅ CRUD Stock
// ============================================================
export const getStock = (params) => apiClient.get("/stock", { params });
export const getStockAlertes = () => apiClient.get("/stock/alertes"); // nombres + 50 premiers articles en alerte
export const getStockStats = (params) => apiClient.get("/stock/stats", { params }); // ✅ 2026-12-28 : { usage } → cartes de l'onglet affiché + valeur du stock
export const changerUsageMasse = (ids, usage) => apiClient.post("/stock/usage-masse", { ids, usage }); // ✅ 2026-12-28
export const getStockReferentiels = () => apiClient.get("/stock/referentiels");
export const createStock = (data) => apiClient.post("/stock", data);
export const updateStock = (id, data) => apiClient.put(`/stock/${id}`, data);

// ✅ Articles défectueux (hors stock vendable) : garantie fournisseur, remise en vente, pertes
export const getDefectueux = (params) => apiClient.get("/stock/defectueux", { params });
export const getDefectueuxResume = (params) => apiClient.get("/stock/defectueux/resume", { params });
export const declarerDefectueux = (data) => apiClient.post("/stock/defectueux", data);
export const actionDefectueux = (id, action, data) => apiClient.post(`/stock/defectueux/${id}/${action}`, data);

// ============================================================
// ✅ Ajustements rapides
// ============================================================
export const setStockQuantite = (id, quantite, motif) =>
  apiClient.patch(`/stock/${id}/quantite`, { quantite, motif });

export const incrementStock = (id, delta) =>
  apiClient.post(`/stock/${id}/increment`, { delta });

// ============================================================
// ✅ Cycle de vie des pièces (réparations)
// ============================================================
export const consommerStock = (data) =>
  apiClient.post("/stock/consommer", data);

export const annulerConsommation = (reparationId, pieceId, motif) =>
  apiClient.patch(
    `/stock/pieces/${reparationId}/${pieceId}/annuler`,
    { motif }
  );

export const getPiecesReparation = (reparationId) =>
  apiClient.get(`/stock/pieces/${reparationId}`);

// ============================================================
// ✅ Historique
// ============================================================
export const getMouvements = (id) =>
  apiClient.get(`/stock/${id}/mouvements`);

// ============================================================
// ✅ Suppression
// ============================================================
export const deleteStock = (id) => apiClient.delete(`/stock/${id}`);
// ✅ Entrée en stock d'un produit existant : { quantite, coutUnitaireHT, motif } → CMUP recalculé
export const entreeStock = (id, data) => apiClient.post(`/stock/${id}/entree`, data);

// ============================================================
// ✅ §2.2 Code-barres généré (EAN-13 interne 200…) et étiquettes
// ============================================================
export const genererCodeBarre = () => apiClient.post("/stock/code-barres/generer");
export const completerCodesBarres = (ids) => apiClient.post("/stock/code-barres/completer", { ids });

// ✅ Stock des autres boutiques (consultation : quantités et prix de vente, jamais de coût)
export const getDisponibiliteBoutiques = (search) => apiClient.get("/stock/boutiques/disponibilite", { params: { search } });
export const getAutresBoutiques = (id) => apiClient.get(`/stock/${id}/autres-boutiques`);
