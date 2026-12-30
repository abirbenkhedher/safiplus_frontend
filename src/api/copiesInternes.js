import apiClient from "./client";

// ✅ Copies internes de factures (écran seulement : aucune impression, aucun PDF, aucun envoi)
const newKey = () =>
  (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const idem = () => ({ headers: { "Idempotency-Key": newKey() } });

export const getACopier = (params) => apiClient.get("/registre-factures/a-copier", { params });
export const getCopies = (params) => apiClient.get("/registre-factures", { params });
export const getCopie = (id) => apiClient.get(`/registre-factures/${id}`);
export const creerCopies = (data) => apiClient.post("/registre-factures", data, idem());
export const creerCopieManuelle = (data) => apiClient.post("/registre-factures/manuelle", data, idem());
export const modifierCopie = (id, data) => apiClient.patch(`/registre-factures/${id}`, data);
export const supprimerCopie = (id) => apiClient.delete(`/registre-factures/${id}`);
