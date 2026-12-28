import apiClient from './client';

// ✅ Briefing du matin (administrateurs) : { salutation, lignes: [{ cle, icone, ton, texte, lien? }] }
export const getBriefing = async () => {
  const response = await apiClient.get('/briefing');
  return response.data;
};
