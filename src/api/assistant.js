import apiClient from "./client";

// ✅ Assistant IA (aide à l'utilisation)
export const getEtatAssistant = () => apiClient.get("/assistant/etat");
export const poserQuestion = (data) => apiClient.post("/assistant/question", data);
export const donnerAvis = (data) => apiClient.post("/assistant/avis", data);
export const getRetoursAssistant = (params) => apiClient.get("/assistant/retours", { params });
export const marquerRetourTraite = (id, traite) => apiClient.patch(`/assistant/retours/${id}`, { traite });
