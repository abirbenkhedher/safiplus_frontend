import apiClient from "./client";

// ============================================================
// ✅ SMS de la boutique (option SMS de la société)
// ============================================================
export const getEtatSms = () => apiClient.get("/sms/etat");
export const lierTelephoneSms = (nom) => apiClient.post("/sms/telephones", { nom });
export const delierTelephoneSms = (id) => apiClient.delete(`/sms/telephones/${id}`);
export const getMessagesSms = (params) => apiClient.get("/sms/messages", { params });
export const renvoyerSms = (id) => apiClient.post(`/sms/messages/${id}/renvoyer`);
export const getModelesSms = () => apiClient.get("/sms/modeles");
export const enregistrerModeleSms = (statusId, data) => apiClient.put(`/sms/modeles/${statusId}`, data);
export const essaiSms = (texte, telephone) => apiClient.post("/sms/test", { texte, telephone });
export const getSmsReparation = (id) => apiClient.get(`/sms/reparations/${id}`);
export const envoyerSmsReparation = (id, message) => apiClient.post(`/sms/reparations/${id}`, { message });
