import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaCalendarTimes, FaTimes, FaHandHoldingUsd, FaVolumeUp, FaPhoneAlt } from "react-icons/fa";
import { getAlertesOccasion, marquerAlertesOccasionVues } from "../../api/ventesOccasion";
import { useAuth } from "../../context/AuthContext";
import { useReparationModal } from "../../context/ReparationModalContext";
import { demarrerAlarme } from "../../utils/alarme";
import { tnd, dateFr } from "../../utils/atelier";

// ============================================================
// ✅ Rappel des échéances de vente occasion
// - une tranche arrive à sa date (ou est dépassée) et n'est pas payée → popup + sonnerie
// - UNE SEULE FOIS PAR PERSONNE et par échéance : à la fermeture (ou « Encaisser »),
//   les échéances affichées sont marquées « vues » pour cet utilisateur (côté serveur,
//   donc aussi sur un autre poste). Elles restent visibles dans Vente occasion.
// - vérifié à la connexion puis toutes les 5 minutes
// ============================================================
const INTERVALLE_MIN = 5;

const RappelEcheancesOccasion = () => {
  const { user, hasModule, hasAnyPermission, activeBoutique } = useAuth();
  const { show: modalReparationOuvert } = useReparationModal();
  const navigate = useNavigate();
  const [liste, setListe] = useState([]);
  const listeRef = useRef([]);
  const userId = user?._id;
  const concerne = Boolean(userId) && hasModule("atelier") && hasAnyPermission(["ventes_occasion", "reparations"]);

  useEffect(() => {
    if (!concerne) return undefined;
    let vivant = true;
    let minuteur = null;
    const verifier = async () => {
      try {
        // Popup déjà ouverte : on ne la remplace pas (elle sera marquée vue à la fermeture)
        if (!listeRef.current.length) {
          const r = await getAlertesOccasion();
          if (!vivant) return;
          const l = r.data.data || [];
          listeRef.current = l;
          setListe(l);
        }
      } catch { /* silencieux : la liste Vente occasion reste disponible */ }
      if (vivant) minuteur = setTimeout(verifier, INTERVALLE_MIN * 60 * 1000);
    };
    verifier();
    return () => { vivant = false; clearTimeout(minuteur); };
  }, [concerne, userId, activeBoutique]);

  const visible = liste.length > 0 && !modalReparationOuvert;
  useEffect(() => (visible ? demarrerAlarme() : undefined), [visible]);

  const fermer = useCallback(() => {
    const vues = listeRef.current.map((x) => ({ vente: x.vente, echeance: x.echeance }));
    listeRef.current = [];
    setListe([]);
    if (vues.length) marquerAlertesOccasionVues(vues).catch(() => {});
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (e) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, fermer]);

  const encaisser = (id) => {
    fermer();
    navigate(`/ventes-occasion?encaisser=${id}`);
  };

  if (!visible) return null;
  const total = liste.reduce((t, x) => t + Math.round(Number(x.du) * 1000), 0) / 1000;

  return (
    <div className="reo-overlay" role="alertdialog" aria-modal="true" aria-labelledby="reo-titre">
      <div className="reo-card">
        <div className="reo-head">
          <div className="reo-icone"><FaCalendarTimes /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div id="reo-titre" className="reo-titre">
              {liste.length} échéance{liste.length > 1 ? "s" : ""} de vente occasion à encaisser
            </div>
            <div className="reo-sous">Total dû : {tnd(total)} <FaVolumeUp size={11} /></div>
          </div>
          <button type="button" className="reo-fermer" onClick={fermer} title="Fermer" aria-label="Fermer"><FaTimes /></button>
        </div>
        <div className="reo-consigne">
          Contactez le client pour le paiement de sa tranche. Ce rappel ne s'affiche qu'une fois pour vous :
          les échéances restent dans <strong>Vente occasion → Échéances dépassées</strong>.
        </div>
        <div className="reo-liste">
          {liste.map((x) => (
            <div key={x.echeance} className="reo-ligne">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="reo-num">
                  {x.numero} <span className="reo-badge">{dateFr(x.date)}</span>
                  <span className="reo-du">{tnd(x.du)}</span>
                </div>
                <div className="reo-info">
                  {x.appareil} — {x.client}
                  {x.telephone && <> · <a href={`tel:${x.telephone}`}><FaPhoneAlt size={9} /> {x.telephone}</a></>}
                </div>
              </div>
              <button type="button" className="btn-modern btn-modern-primary reo-btn" onClick={() => encaisser(x.vente)}>
                <FaHandHoldingUsd size={12} /> Encaisser
              </button>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        .reo-overlay {
          position: fixed; inset: 0; z-index: 10049; background: rgba(15, 23, 42, 0.55);
          display: flex; align-items: center; justify-content: center; padding: 16px;
        }
        .reo-card {
          width: 100%; max-width: 540px; max-height: calc(100dvh - 32px);
          background: var(--surface, #fff); color: var(--gray-800, #1f2937);
          border-radius: 16px; overflow: hidden; display: flex; flex-direction: column;
          border: 2px solid var(--warning, #d97706); box-shadow: 0 20px 50px rgba(0,0,0,0.3);
          animation: reoPulse 1.2s ease-in-out infinite;
        }
        @keyframes reoPulse {
          0%, 100% { box-shadow: 0 20px 50px rgba(0,0,0,0.3), 0 0 0 0 rgba(217,119,6,0.5); }
          50% { box-shadow: 0 20px 50px rgba(0,0,0,0.3), 0 0 0 8px rgba(217,119,6,0); }
        }
        .reo-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: var(--warning, #d97706); color: #fff; flex-shrink: 0; }
        .reo-icone { width: 38px; height: 38px; border-radius: 10px; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-size: 17px; flex-shrink: 0; }
        .reo-titre { font-size: 15px; font-weight: 800; }
        .reo-sous { font-size: 12px; opacity: 0.95; display: flex; align-items: center; gap: 6px; }
        .reo-fermer { width: 34px; height: 34px; border-radius: 8px; border: none; flex-shrink: 0; background: rgba(255,255,255,0.2); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .reo-fermer:hover { background: rgba(255,255,255,0.35); }
        .reo-consigne { margin: 12px 16px 4px; padding: 10px 12px; border-radius: 10px; flex-shrink: 0; background: var(--warning-light, #fef3c7); color: var(--gray-800, #1f2937); font-size: 12.5px; line-height: 1.45; }
        .reo-liste { overflow-y: auto; min-height: 0; padding: 4px 0 8px; }
        .reo-ligne { display: flex; align-items: center; gap: 10px; padding: 10px 16px; border-bottom: 1px solid var(--gray-100, #f1f5f9); }
        .reo-num { font-family: monospace; font-weight: 800; font-size: 13px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .reo-badge { font-family: inherit; font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 8px; background: var(--danger, #dc2626); color: #fff; }
        .reo-du { font-family: inherit; font-size: 12px; font-weight: 800; color: var(--gray-800, #1f2937); }
        .reo-info { font-size: 12px; color: var(--gray-600, #475569); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .reo-info a { color: inherit; }
        .reo-btn { font-size: 12px; padding: 7px 12px; white-space: nowrap; flex-shrink: 0; }
      `}</style>
    </div>
  );
};

export default RappelEcheancesOccasion;
