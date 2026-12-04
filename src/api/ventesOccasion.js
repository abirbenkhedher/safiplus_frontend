import apiClient from "./client";

// ✅ Vente occasion (espace atelier)
const newKey = () =>
  (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const idem = () => ({ headers: { "Idempotency-Key": newKey() } });

export const MODES_OCCASION = [
  ["ESPECES", "Espèces"],
  ["CARTE", "Carte"],
  ["CHEQUE", "Chèque"],
  ["VIREMENT", "Virement"],
];
export const STATUTS_OCCASION = {
  reserve: { label: "Réservé", color: "warning" },
  vendu: { label: "Vendu", color: "success" },
  annule: { label: "Annulé", color: "gray" },
};

export const getIdentiteOccasion = () => apiClient.get("/ventes-occasion/identite");
export const getReferentielOccasion = () => apiClient.get("/ventes-occasion/referentiel");
export const ajouterEtatOccasion = (data) => apiClient.post("/ventes-occasion/etats", data);
export const getVentesOccasion = (params) => apiClient.get("/ventes-occasion", { params });
export const getVenteOccasion = (id) => apiClient.get(`/ventes-occasion/${id}`);
export const createVenteOccasion = (data) => apiClient.post("/ventes-occasion", data, idem());
export const updateVenteOccasion = (id, data) => apiClient.put(`/ventes-occasion/${id}`, data);
export const encaisserVenteOccasion = (id, data) => apiClient.post(`/ventes-occasion/${id}/encaisser`, data, idem());
export const annulerVenteOccasion = (id, data) => apiClient.post(`/ventes-occasion/${id}/annuler`, data, idem());
export const supprimerVenteOccasion = (id) => apiClient.delete(`/ventes-occasion/${id}`);
export const getAlertesOccasion = () => apiClient.get("/ventes-occasion/alertes");
export const marquerAlertesOccasionVues = (items) => apiClient.post("/ventes-occasion/alertes/vu", { items });

// ✅ Export Excel : ventes cochées, ou toute la liste affichée (ids) + résumé des filtres
export const exportVentesOccasion = async (ids, filtres = "") => {
  const r = await apiClient.post("/ventes-occasion/export", { ids, filtres }, { responseType: "blob" });
  const url = window.URL.createObjectURL(new Blob([r.data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `ventes_occasion_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
