import apiClient from './client';

// ✅ Relance des clients perdus (administrateurs)
export const getRelances = async ({ relances = false } = {}) => {
  const response = await apiClient.get('/relances', { params: relances ? { relances: 1 } : {} });
  return response.data;
};

// ✅ Enregistrer une relance : canal = sms (envoyé par Safiteck) | whatsapp | appel | ignore
export const relancerClient = async ({ client, motif, canal, message, boutique }) => {
  const response = await apiClient.post('/relances', { client, motif, canal, message, boutique });
  return response.data;
};
