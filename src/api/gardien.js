import apiClient from './client';

// ✅ Gardien anti-fraude (administrateurs) : alertes de la période ({ du, au } : AAAA-MM-JJ)
export const getGardien = async ({ du, au } = {}) => {
  const response = await apiClient.get('/gardien', { params: { du, au } });
  return response.data;
};

// ✅ Nombre d'alertes à voir (30 derniers jours) : pastille du menu
export const getGardienResume = async () => {
  const response = await apiClient.get('/gardien/resume');
  return response.data;
};

// ✅ Alerte vérifiée (avec une note) ou remise « à voir »
export const marquerGardienVu = async ({ cle, vu = true, note = '' }) => {
  const response = await apiClient.post('/gardien/vu', { cle, vu, note });
  return response.data;
};
