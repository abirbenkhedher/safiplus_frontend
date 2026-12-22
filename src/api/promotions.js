import apiClient from "./client";

// ============================================================
// ✅ Prix promotionnels programmés (le prix normal n'est jamais modifié)
// ============================================================
const cle = () => (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const getPromotions = (params) => apiClient.get("/promotions", { params });
export const creerPromotion = (data) => apiClient.post("/promotions", data, { headers: { "Idempotency-Key": cle() } });
export const arreterPromotion = (id) => apiClient.post(`/promotions/${id}/arreter`, {}, { headers: { "Idempotency-Key": cle() } });
