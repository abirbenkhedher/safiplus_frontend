import apiClient from './client';

// ✅ Notifications push (rappel des réparations en retard, même application fermée)
export const getClePublique = async () => (await apiClient.get('/push/cle-publique')).data?.data?.cle || null;

export const enregistrerAbonnement = async (abonnement) =>
  (await apiClient.post('/push/abonnement', abonnement)).data;

export const supprimerAbonnement = async (endpoint) =>
  (await apiClient.delete('/push/abonnement', { data: { endpoint } })).data;
