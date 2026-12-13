import apiClient from "./client";

// ============================================================
// ✅ Analyses commerciales : palmarès, santé des articles, évolution, comparaison
// ============================================================
export const getPalmares = (params) => apiClient.get("/analyses/palmares", { params });
export const getSante = (params) => apiClient.get("/analyses/sante", { params });
export const getEvolution = (params) => apiClient.get("/analyses/evolution", { params });
export const getComparaison = (params) => apiClient.get("/analyses/comparaison", { params });

/** Export Excel : mêmes paramètres que l'écran (donc mêmes lignes). */
export const telechargerAnalyse = async (vue, params, nom) => {
  const r = await apiClient.get(`/analyses/${vue}`, { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = `${nom}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
};
