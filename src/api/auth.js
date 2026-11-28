import apiClient from './client';

export const login = async (username, password) => {
  const response = await apiClient.post('/auth/login', { username, password });
  return response.data;
};

export const logout = async () => {
  // ✅ Ferme uniquement la session de cet appareil
  const response = await apiClient.post('/auth/logout', { refreshToken: localStorage.getItem('refreshToken') || undefined });
  return response.data;
};

// ✅ Inscription en libre-service (essai gratuit)
export const getConfigInscription = async () => {
  const response = await apiClient.get('/auth/inscription/config');
  return response.data;
};

// Disponibilité d'un identifiant (+ propositions libres s'il est pris)
export const verifierIdentifiant = async (params) => {
  const response = await apiClient.get('/auth/inscription/identifiant', { params });
  return response.data;
};

export const inscription = async (form) => {
  const response = await apiClient.post('/auth/inscription', form);
  return response.data;
};

export const getMe = async () => {
  const response = await apiClient.get('/auth/me');
  return response.data;
};

export const refreshToken = async (refreshToken) => {
  const response = await apiClient.post('/auth/refresh', { refreshToken });
  return response.data;
};