import { useState } from "react";
import { Link } from "react-router-dom";
import { FaCheckCircle, FaRegCircle, FaRocket } from "react-icons/fa";
import { getActiveBoutique } from "../../utils/boutiqueStorage";

// ============================================================
// ✅ « Bien démarrer » (écran Vendre) : 3 étapes, disparaît une fois
// terminé ou masqué (mémorisé par boutique dans ce navigateur).
// ============================================================
const cle = () => `bienDemarrer.masque.${getActiveBoutique() || "x"}`;
const estMasque = () => { try { return localStorage.getItem(cle()) === "1"; } catch { return false; } };

const BienDemarrer = ({ produits = 0, ventes = false, caisseFermee = false, avecCaisse = true, onProduit, onVente }) => {
  const [masque, setMasque] = useState(estMasque);
  const etapes = [
    { fait: produits >= 3, titre: "Ajoutez 3 produits", detail: produits ? `${Math.min(produits, 3)} / 3` : "Nom et prix suffisent",
      action: onProduit ? <button type="button" className="at-link" onClick={onProduit}>Ajouter un produit</button> : <Link to="/stock">Produits</Link> },
    { fait: ventes, titre: "Faites votre première vente", detail: "Touchez un produit puis « Encaisser »",
      action: <button type="button" className="at-link" onClick={onVente}>Vendre</button> },
    ...(avecCaisse ? [{ fait: caisseFermee, titre: "Fermez votre caisse le soir", detail: "Comptez les espèces : l'écart s'affiche tout seul",
      action: <Link to="/fin-de-journee?onglet=caisse">Fin de journée</Link> }] : []),
  ];
  const faites = etapes.filter((e) => e.fait).length;
  if (masque || faites === etapes.length) return null;

  const masquer = () => { setMasque(true); try { localStorage.setItem(cle(), "1"); } catch { /* ignoré */ } };

  return (
    <div className="card-modern mb-3" style={{ padding: "14px 16px" }} aria-label="Bien démarrer">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="at-card-title" style={{ margin: 0 }}><FaRocket /> Bien démarrer · {faites} / {etapes.length}</div>
        <button type="button" className="at-link" onClick={masquer}>Masquer</button>
      </div>
      <div className="row g-2">
        {etapes.map((e, i) => (
          <div key={i} className={`col-12 col-md-${12 / etapes.length}`}>
            <div className="d-flex gap-2 align-items-start" style={{ opacity: e.fait ? 0.6 : 1 }}>
              <span style={{ color: e.fait ? "#10b981" : "var(--gray-400, #94a3b8)", marginTop: 2 }}>{e.fait ? <FaCheckCircle /> : <FaRegCircle />}</span>
              <div>
                <div style={{ fontWeight: 600, textDecoration: e.fait ? "line-through" : "none" }}>{i + 1}. {e.titre}</div>
                <div className="at-muted" style={{ fontSize: 12.5 }}>{e.detail}</div>
                {!e.fait && <div style={{ fontSize: 13 }}>{e.action}</div>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default BienDemarrer;
