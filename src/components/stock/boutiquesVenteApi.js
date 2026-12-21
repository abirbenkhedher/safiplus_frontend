import apiClient from "../../api/client";
import { informer } from "../../utils/dialog";
import { errMsg } from "../../utils/atelier";

/** ✅ Applique le choix « Vendu dans les boutiques » après l'enregistrement de l'article (null = rien à changer). */
export const enregistrerBoutiquesVente = async (stockId, selection) => {
  if (!stockId || !selection) return null;
  try {
    const corps = Array.isArray(selection) ? { boutiques: selection } : selection; // création : { boutiques, quantites }
    const r = await apiClient.put(`/stock/${stockId}/boutiques`, corps);
    if (r?.data?.message) informer({ title: "Boutiques", message: r.data.message, variant: r.data.data?.erreurs?.length ? "warning" : "success" });
    return r?.data?.data || null;
  } catch (e) {
    informer({ title: "Boutiques", message: errMsg(e), variant: "warning" }); // l'article est enregistré ; seul le choix des boutiques a échoué
    return null;
  }
};
