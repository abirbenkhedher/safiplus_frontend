import apiClient from './client';

export const getTypeArticles = (params) =>
  apiClient.get('/typearticles', { params });

export const createTypeArticle = (nom) =>
  apiClient.post('/typearticles', { nom });

export const deleteTypeArticle = (id) =>
  apiClient.delete(`/typearticles/${id}`);
// ✅ §2.2 Préfixe des références internes (les références existantes ne changent pas)
export const updateTypeArticle = (id, data) =>
  apiClient.put(`/typearticles/${id}`, data);
