import { STATUTS_ACHAT, paiementAchat } from "./lignesAchat";

// ✅ Mêmes badges que les documents de vente : statut (Brouillon / Finalisée / Annulée) et paiement
export const StatutAchat = ({ statut }) => {
  const [c, l] = STATUTS_ACHAT[statut] || ["gray", statut];
  return <span className={`badge-modern badge-modern-${c}`}>{l}</span>;
};
const PAIEMENTS = { paye: ["success", "Payée"], partiel: ["warning", "Partiel"], non_paye: ["danger", "Non payée"] };
export const PaiementAchatBadge = ({ doc }) => {
  const p = paiementAchat(doc);
  if (!p) return null;
  const [c, l] = PAIEMENTS[p.etat];
  return <span className={`badge-modern badge-modern-${c}`}>{l}</span>;
};
