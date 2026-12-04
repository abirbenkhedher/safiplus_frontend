import apiClient from './client';

// ✅ Qualités des pièces, propres à un type d'article (LCD : Original / OLED / TFT…)
export const getQualites = (params) => apiClient.get('/qualites', { params });
export const createQualite = (data) => apiClient.post('/qualites', data);
export const updateQualite = (id, data) => apiClient.put(`/qualites/${id}`, data);
export const deleteQualite = (id) => apiClient.delete(`/qualites/${id}`);
