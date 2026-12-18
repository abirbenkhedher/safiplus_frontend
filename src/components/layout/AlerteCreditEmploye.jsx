import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaUserLock, FaTimes, FaChartBar } from "react-icons/fa";
import { getAlertesCredit, marquerAlertesCreditVues } from "../../api/users";
import { useAuth } from "../../context/AuthContext";
import { tnd } from "../../utils/atelier";

// ============================================================
// ✅ Limite de crédit client atteinte par un employé → popup pour l'ADMINISTRATEUR
// - une fois par administrateur et par atteinte (marquée vue à la fermeture) ; revient si la limite
//   s'est libérée (clients qui paient) puis est de nouveau atteinte
// - vérifiée à la connexion puis toutes les 5 minutes
// - l'employé est déjà bloqué : il ne peut plus accorder de crédit cette année
// ============================================================
const INTERVALLE_MIN = 5;

const AlerteCreditEmploye = () => {
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [liste, setListe] = useState([]);
  const listeRef = useRef([]);
  const admin = typeof isAdmin === "function" ? isAdmin() : !!isAdmin;
  const userId = user?._id;

  useEffect(() => {
    if (!admin || !userId) return undefined;
    let vivant = true;
    let minuteur = null;
    const verifier = async () => {
      try {
        if (!listeRef.current.length) {
          const r = await getAlertesCredit();
          if (!vivant) return;
          const l = r.data || [];
          listeRef.current = l;
          setListe(l);
        }
      } catch { /* silencieux : la page Utilisateurs montre aussi la situation */ }
      if (vivant) minuteur = setTimeout(verifier, INTERVALLE_MIN * 60 * 1000);
    };
    verifier();
    return () => { vivant = false; clearTimeout(minuteur); };
  }, [admin, userId]);

  const fermer = useCallback(() => {
    const ids = listeRef.current.map((x) => x._id);
    listeRef.current = [];
    setListe([]);
    if (ids.length) marquerAlertesCreditVues(ids).catch(() => {});
  }, []);

  useEffect(() => {
    if (!liste.length) return undefined;
    const onKey = (e) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [liste.length, fermer]);

  if (!liste.length) return null;

  return (
    <div className="ace-overlay" role="alertdialog" aria-modal="true" aria-labelledby="ace-titre">
      <div className="ace-card">
        <div className="ace-head">
          <div className="ace-icone"><FaUserLock /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div id="ace-titre" className="ace-titre">
              {liste.length === 1 ? `${liste[0].nom} a atteint sa limite de crédit` : `${liste.length} employés ont atteint leur limite de crédit`}
            </div>
            <div className="ace-sous">Crédits clients encore dus</div>
          </div>
          <button type="button" className="ace-fermer" onClick={fermer} title="Fermer" aria-label="Fermer"><FaTimes /></button>
        </div>
        <div className="ace-consigne">
          Ces employés ne peuvent plus laisser partir un client avec un reste à payer (réparation, vente comptoir, vente occasion)
          tant que leurs clients n'ont pas payé : chaque paiement libère leur limite d'autant. Pour leur en laisser plus,
          relevez leur limite dans <strong>Utilisateurs</strong>.
          Ce message revient s'ils atteignent de nouveau leur limite.
        </div>
        <div className="ace-liste">
          {liste.map((x) => (
            <div key={x._id} className="ace-ligne">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ace-nom">{x.nom}</div>
                <div className="ace-info">
                  Encore dû par ses clients <strong>{tnd(x.utilise)}</strong> · limite <strong>{x.plafond === null ? "—" : tnd(x.plafond)}</strong>
                </div>
              </div>
              <button type="button" className="btn-modern btn-modern-outline ace-btn"
                onClick={() => { fermer(); navigate(`/mon-tableau-de-bord?user=${x.user}`); }}>
                <FaChartBar size={12} /> Son tableau de bord
              </button>
            </div>
          ))}
        </div>
        <div className="ace-pied">
          <button type="button" className="btn-modern btn-modern-outline" onClick={() => { fermer(); navigate("/users"); }}>Utilisateurs</button>
          <button type="button" className="btn-modern btn-modern-primary" onClick={fermer}>Compris</button>
        </div>
      </div>

      <style>{`
        .ace-overlay { position: fixed; inset: 0; z-index: 10048; background: rgba(15, 23, 42, 0.55); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .ace-card { width: 100%; max-width: 520px; max-height: calc(100dvh - 32px); background: var(--surface, #fff); color: var(--gray-800, #1f2937); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; border: 2px solid var(--danger, #dc2626); box-shadow: 0 20px 50px rgba(0,0,0,0.3); }
        .ace-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--danger, #dc2626); color: #fff; flex-shrink: 0; }
        .ace-icone { width: 38px; height: 38px; border-radius: 10px; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-size: 17px; flex-shrink: 0; }
        .ace-titre { font-size: 15px; font-weight: 800; }
        .ace-sous { font-size: 12px; opacity: 0.95; }
        .ace-fermer { width: 34px; height: 34px; border-radius: 8px; border: none; flex-shrink: 0; background: rgba(255,255,255,0.2); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .ace-consigne { margin: 12px 16px 4px; padding: 10px 12px; border-radius: 10px; flex-shrink: 0; background: var(--danger-light, #fee2e2); font-size: 12.5px; line-height: 1.45; }
        .ace-liste { overflow-y: auto; min-height: 0; padding: 4px 0; }
        .ace-ligne { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--gray-100, #f1f5f9); flex-wrap: wrap; }
        .ace-nom { font-weight: 800; font-size: 13.5px; }
        .ace-info { font-size: 12.5px; color: var(--gray-600, #475569); }
        .ace-btn { font-size: 12px; padding: 6px 10px; white-space: nowrap; }
        .ace-pied { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 16px 14px; flex-shrink: 0; }
      `}</style>
    </div>
  );
};

export default AlerteCreditEmploye;
