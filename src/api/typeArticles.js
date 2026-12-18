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

// ✅ §2.8 Taux de TVA de la catégorie « type d'article » (null = non renseigné) ; confirmation si des articles changent
export const majTvaType = async (id, tauxTVA) => {
  try {
    return await apiClient.put(`/typearticles/${id}`, { tauxTVA });
  } catch (e) {
    if (e?.response?.data?.code !== 'TVA_CONFIRMATION') throw e;
    const { confirmer } = await import('../utils/dialog');
    if (!(await confirmer({ title: 'TVA des articles', message: e.response.data.message, confirmText: 'Confirmer' }))) return null;
    return apiClient.put(`/typearticles/${id}`, { tauxTVA, confirmerTva: true });
  }
};
