import apiClient from './client';

// ✅ Annuaire (nom, rôle) : accessible avec la permission Réparations
export const getAnnuaire = async () => {
  const response = await apiClient.get('/users/annuaire');
  return response.data;
};

export const getUsers = async (params = {}) => {
  const response = await apiClient.get('/users', { params });
  return response.data;
};

export const getUser = async (id) => {
  const response = await apiClient.get(`/users/${id}`);
  return response.data;
};

export const createUser = async (data) => {
  const response = await apiClient.post('/users', data);
  return response.data;
};

export const updateUser = async (id, data) => {
  const response = await apiClient.put(`/users/${id}`, data);
  return response.data;
};

export const deleteUser = async (id) => {
  const response = await apiClient.delete(`/users/${id}`);
  return response.data;
};

export const toggleUserStatus = async (id) => {
  const response = await apiClient.patch(`/users/${id}/status`);
  return response.data;
};

// ✅ NOUVEAU
export const getAvailableModules = async () => {
  const response = await apiClient.get('/users/meta/modules');
  return response.data;
};
// ✅ Limite de crédit client par employé (annuelle)
export const getCreditsEmployes = async () => (await apiClient.get('/users/credits')).data;
export const getMonCredit = async () => (await apiClient.get('/users/credits/me')).data;
export const getAlertesCredit = async () => (await apiClient.get('/users/credits/alertes')).data;
export const marquerAlertesCreditVues = async (ids) => (await apiClient.post('/users/credits/alertes/vu', { ids })).data;
