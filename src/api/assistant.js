import apiClient from "./client";

// ✅ Assistant IA (aide à l'utilisation)
export const getEtatAssistant = () => apiClient.get("/assistant/etat");
export const poserQuestion = (data) => apiClient.post("/assistant/question", data);
export const donnerAvis = (data) => apiClient.post("/assistant/avis", data);
export const getRetoursAssistant = (params) => apiClient.get("/assistant/retours", { params });
export const marquerRetourTraite = (id, traite) => apiClient.patch(`/assistant/retours/${id}`, { traite });
// ✅ Journal de toutes les questions (super admin)
export const getJournalEmployes = (params) => apiClient.get("/assistant/journal/employes", { params });
export const getJournalQuestions = (params) => apiClient.get("/assistant/journal", { params });
export const getQuestionsFrequentes = (params) => apiClient.get("/assistant/journal/frequentes", { params });
// ✅ Nouveautés déjà lues (gardées sur le compte)
export const getNouveautesVues = () => apiClient.get("/auth/nouveautes");
export const marquerNouveautesVues = (ids) => apiClient.post("/auth/nouveautes/vues", { ids });
