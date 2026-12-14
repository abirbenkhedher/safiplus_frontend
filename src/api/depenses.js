import apiClient from './client';

export const getDepenses = (params) =>
  apiClient.get('/depenses', { params });

export const getDepensesStats = (params) =>
  apiClient.get('/depenses/stats', { params });

export const createDepense = (data) =>
  apiClient.post('/depenses', data);

export const updateDepense = (id, data) =>
  apiClient.put(`/depenses/${id}`, data);

export const deleteDepense = (id) =>
  apiClient.delete(`/depenses/${id}`);

// ✅ Catégories de la vente occasion (vente GSM occasion, vente PC occasion…)
export const getCategoriesOccasion = () => apiClient.get("/depenses/categories-occasion");

// ✅ Réparation abandonnée : constater / annuler la perte des dépenses directes (responsable)
const cle = () => ({ headers: { "Idempotency-Key": window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}` } });
export const constaterPerteDossier = (reparationId, motif) =>
  apiClient.post(`/depenses/reparation/${reparationId}/perte`, { motif }, cle());
export const annulerPerteDossier = (reparationId, motif) =>
  apiClient.post(`/depenses/reparation/${reparationId}/perte/annuler`, { motif }, cle());

// ✅ Activité de la dépense (Atelier / Commerce / Charges communes), même après validation
export const changerAffectationDepense = (id, data) => apiClient.put(`/depenses/${id}/affectation`, data);

// ✅ Fiche d'une facture d'achat (comme la fiche d'un document de vente)
export const getDepense = (id) => apiClient.get(`/depenses/${id}`);
