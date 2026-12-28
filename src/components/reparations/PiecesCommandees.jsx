import { useEffect, useState } from "react";
import { FaTruck } from "react-icons/fa";
import { getPiecesCommandees } from "../../api/reparations";
import { dateFr } from "../../utils/atelier";

// ============================================================
// ✅ PIÈCES COMMANDÉES POUR CE DOSSIER (2026-12-28)
//   Lignes de bons de commande fournisseur marquées « pour la réparation n° … » :
//   en préparation, commandée, arrivée en partie, arrivée. Rien affiché s'il n'y en a pas.
// ============================================================
const STATUTS = {
  preparation: ["Bon de commande en préparation", "#6b7280", "rgba(107,114,128,.12)"],
  commandee: ["Commandée", "#b45309", "rgba(180,83,9,.12)"],
  partielle: ["Arrivée en partie", "#2563eb", "rgba(37,99,235,.12)"],
  arrivee: ["Arrivée", "#059669", "rgba(5,150,105,.12)"],
};

const PiecesCommandees = ({ reparationId }) => {
  const [pieces, setPieces] = useState([]);
  useEffect(() => {
    if (!reparationId) return undefined;
    let actif = true;
    getPiecesCommandees(reparationId).then((r) => { if (actif) setPieces(r.data || []); }).catch(() => {});
    return () => { actif = false; };
  }, [reparationId]);
  if (!pieces.length) return null;
  const arrivees = pieces.filter((p) => p.statut === "arrivee").length;
  return (
    <div className="card-modern mb-3" style={{ padding: "16px 18px" }}>
      <h6 style={{ margin: "0 0 10px", fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
        <FaTruck /> Pièces commandées au fournisseur
        <span className="at-muted" style={{ fontWeight: 500, fontSize: 12.5 }}>({arrivees}/{pieces.length} arrivée{arrivees > 1 ? "s" : ""})</span>
      </h6>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {pieces.map((p, i) => {
          const [libelle, couleur, fond] = STATUTS[p.statut] || STATUTS.commandee;
          return (
            <div key={i} style={{ display: "flex", flexWrap: "wrap", gap: "4px 12px", alignItems: "center", fontSize: 13 }}>
              <span style={{ fontWeight: 700, padding: "2px 8px", borderRadius: 6, color: couleur, background: fond, fontSize: 12 }}>{libelle}</span>
              <b>{p.quantite} × {p.designation}</b>
              <span className="at-muted">
                {p.fournisseur ? `${p.fournisseur} · ` : ""}bon {p.commande.numero} du {dateFr(p.commande.date)}
                {p.statut === "partielle" ? ` · ${p.quantiteRecue} reçue(s)` : ""}
                {p.arrivee ? ` · arrivée le ${dateFr(p.arrivee.date)} (${p.arrivee.numero})` : p.commande.dateLivraisonPrevue ? ` · livraison prévue le ${dateFr(p.commande.dateLivraisonPrevue)}` : ""}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PiecesCommandees;
