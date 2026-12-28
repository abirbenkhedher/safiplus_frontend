import apiClient from './client';

export const getReparations = async (params = {}) => {
  const response = await apiClient.get('/reparations', { params });
  return response.data;
};

// ✅ Alerte retards : liste légère filtrée par le serveur ({ data, total })
// sansObservation : uniquement les retards pas encore justifiés par une observation (popup de rappel)
export const getReparationsEnRetard = async (heures = 48, { sansObservation = false } = {}) => {
  const response = await apiClient.get('/reparations/en-retard', {
    params: { heures, ...(sansObservation ? { sansObservation: 1 } : {}) },
  });
  return response.data;
};

// ✅ Rappel des retards pour l'utilisateur connecté : { concerne, intervalleMinutes }
export const getRappelConfig = async () => {
  const response = await apiClient.get('/reparations/rappel-config');
  return response.data;
};

export const getReparation = async (id) => {
  const response = await apiClient.get(`/reparations/${id}`);
  return response.data;
};

export const createReparation = async (data) => {
  const response = await apiClient.post('/reparations', data);
  return response.data;
};

export const updateReparation = async (id, data) => {
  const response = await apiClient.put(`/reparations/${id}`, data);
  return response.data;
};

export const deleteReparation = async (id) => {
  const response = await apiClient.delete(`/reparations/${id}`);
  return response.data;
};

export const changeStatus = async (id, data) => {
  const response = await apiClient.patch(`/reparations/${id}/status`, data);
  return response.data;
};

export const assignReparateur = async (id, data) => {
  const response = await apiClient.patch(`/reparations/${id}/assign`, data);
  return response.data;
};

// Télécharger le PDF
export const downloadPDF = async (id) => {
  const response = await apiClient.get(`/reparations/${id}/pdf`, {
    responseType: 'blob'
  });
  return response.data;
};

// Obtenir le HTML du ticket
export const getTicketHTML = async (id) => {
  const response = await apiClient.get(`/reparations/${id}/ticket`, {
    responseType: 'text'
  });
  return response.data;
};

// ✅ Route PUBLIQUE (sans authentification)
export const getReparationPublic = async (numero) => {
  const response = await apiClient.get(`/reparations/public/${numero}`, {
    // ⚠️ Retirer le token si présent
    headers: { Authorization: undefined }
  });
  return response.data;
};

export const deleteManyReparations = async (ids) => {
  const response = await apiClient.delete('/reparations/many', {
    data: { ids },
  });
  return response.data;
};

// ✅ Diagnostic et prix proposés à la réception (historique des cas semblables, sans IA externe)
// { objet, marque, modele, pannes: [noms], exclure } → { data: null | { nbCas, prix, delaiJours, pieces… } }
export const getDiagnosticPropose = async ({ objet, marque, modele, pannes = [], exclure } = {}, { signal } = {}) => {
  const params = { objet, pannes: pannes.join('|') };
  if (marque) params.marque = marque;
  if (modele) params.modele = modele;
  if (exclure) params.exclure = exclure;
  const response = await apiClient.get('/reparations/diagnostic-propose', { params, signal });
  return response.data;
};

// ✅ 2026-12-28 : pièces commandées au fournisseur pour ce dossier
export const getPiecesCommandees = async (id) => (await apiClient.get(`/reparations/${id}/pieces-commandees`)).data;
