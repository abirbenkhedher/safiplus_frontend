import { useEffect, useState } from "react";
import { FaExclamationTriangle, FaTimes, FaEdit, FaVolumeUp } from "react-icons/fa";
import { getReparationsEnRetard, getReparation } from "../../api/reparations";
import { useAuth } from "../../context/AuthContext";
import { useReparationModal } from "../../context/ReparationModalContext";

// ============================================================
// ✅ Rappel des réparations en retard (COMMERCIAL + RÉPARATEUR)
// - s'affiche à la connexion puis toutes les 5 minutes tant qu'il y a des retards
// - son en boucle tant que la popup est ouverte (fermeture par la croix)
// - toutes les réparations en retard de la boutique, avec un bouton « Modifier »
// ============================================================
const DELAI_HEURES = 48;
const INTERVALLE_MS = 5 * 60 * 1000;
const ROLES_CONCERNES = ["COMMERCIAL", "REPARATEUR"];

const nom = (v) => (v && typeof v === "object" ? v.nom : v) || "";

const versLigne = (rep) => {
  const depuis = rep.dateReception || rep.createdAt;
  const h = depuis ? Math.floor((Date.now() - new Date(depuis).getTime()) / 3600000) : DELAI_HEURES;
  return {
    _id: rep._id,
    numero: rep.numero,
    client: nom(rep.client) || "—",
    appareil: [nom(rep.marque), nom(rep.modele)].filter(Boolean).join(" ") || "—",
    duree: h >= 24 ? `${Math.floor(h / 24)}j ${h % 24}h` : `${h}h`,
  };
};

// Bip d'alarme (Web Audio, aucun fichier son) répété tant que la popup est ouverte
const demarrerAlarme = () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return () => {};
  const ctx = new AC();
  const bip = (freq, debut) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, debut);
    gain.gain.exponentialRampToValueAtTime(0.12, debut + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(debut);
    osc.stop(debut + 0.2);
  };
  const jouer = () => {
    if (ctx.state !== "running") return;
    const t = ctx.currentTime;
    bip(880, t);
    bip(660, t + 0.25);
    bip(880, t + 0.5);
  };
  // Le navigateur peut bloquer le son tant que l'utilisateur n'a pas cliqué dans la page
  const debloquer = () => ctx.resume().catch(() => {});
  ctx.resume().then(jouer).catch(() => {});
  window.addEventListener("pointerdown", debloquer);
  window.addEventListener("keydown", debloquer);
  const id = setInterval(jouer, 2000);
  return () => {
    clearInterval(id);
    window.removeEventListener("pointerdown", debloquer);
    window.removeEventListener("keydown", debloquer);
    ctx.close().catch(() => {});
  };
};

const RappelRetards = () => {
  const { user } = useAuth();
  const { openEditReparation, show: modalOuvert } = useReparationModal();
  const actif = ROLES_CONCERNES.includes(user?.role);

  const [liste, setListe] = useState([]);
  const [total, setTotal] = useState(0);
  const [demande, setDemande] = useState(false); // un rappel est dû
  const [ouverture, setOuverture] = useState(null); // id en cours d'ouverture

  // Vérification à la connexion puis toutes les 5 minutes
  useEffect(() => {
    if (!actif) return undefined;
    let vivant = true;
    const verifier = async () => {
      try {
        const res = await getReparationsEnRetard(DELAI_HEURES);
        if (!vivant) return;
        const lignes = (res.data || []).map(versLigne);
        setListe(lignes);
        setTotal(res.total ?? lignes.length);
        setDemande(lignes.length > 0);
      } catch {
        /* silencieux : la cloche du header reste disponible */
      }
    };
    verifier();
    const id = setInterval(verifier, INTERVALLE_MS);
    return () => { vivant = false; clearInterval(id); };
  }, [actif]);

  // Pas par-dessus le modal de réparation : le rappel attend sa fermeture
  const visible = actif && demande && liste.length > 0 && !modalOuvert;

  useEffect(() => (visible ? demarrerAlarme() : undefined), [visible]);

  useEffect(() => {
    if (!visible) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setDemande(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  const modifier = async (id) => {
    setOuverture(id);
    try {
      const res = await getReparation(id);
      setDemande(false);
      openEditReparation(res.data);
    } catch {
      /* on laisse la popup ouverte */
    } finally {
      setOuverture(null);
    }
  };

  if (!visible) return null;

  return (
    <div className="rr-overlay" role="alertdialog" aria-modal="true" aria-labelledby="rr-titre">
      <div className="rr-card">
        <div className="rr-head">
          <div className="rr-icone"><FaExclamationTriangle /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div id="rr-titre" className="rr-titre">
              {total} réparation{total > 1 ? "s" : ""} en retard
            </div>
            <div className="rr-sous">En cours depuis plus de {DELAI_HEURES} h <FaVolumeUp size={11} /></div>
          </div>
          <button type="button" className="rr-fermer" onClick={() => setDemande(false)} title="Fermer" aria-label="Fermer">
            <FaTimes />
          </button>
        </div>

        <div className="rr-consigne">
          <strong>⚠️ Observation obligatoire :</strong> entrez dans chaque réparation (bouton
          « Modifier ») et écrivez une observation d'au moins 10 caractères : pourquoi ce retard et
          quel est le problème. Sans observation, la réparation ne peut pas être enregistrée si elle
          reste « en cours » ou « non réparé ».
        </div>

        <div className="rr-liste">
          {liste.map((r) => (
            <div key={r._id} className="rr-ligne">
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="rr-num">
                  {r.numero} <span className="rr-badge">{r.duree}</span>
                </div>
                <div className="rr-info">{r.appareil} — {r.client}</div>
              </div>
              <button
                type="button"
                className="btn-modern btn-modern-primary rr-btn"
                onClick={() => modifier(r._id)}
                disabled={ouverture !== null}
              >
                <FaEdit size={11} /> {ouverture === r._id ? "Ouverture…" : "Modifier"}
              </button>
            </div>
          ))}
        </div>
        {total > liste.length && (
          <div className="rr-plus">+ {total - liste.length} autre(s) dans la liste des réparations en retard</div>
        )}
      </div>

      <style>{`
        .rr-overlay {
          position: fixed; inset: 0; z-index: 10050;
          background: rgba(15, 23, 42, 0.55);
          display: flex; align-items: center; justify-content: center;
          padding: 16px;
        }
        .rr-card {
          width: 100%; max-width: 560px; max-height: calc(100dvh - 32px);
          background: var(--surface, #fff); color: var(--gray-800, #1f2937);
          border-radius: 16px; overflow: hidden;
          display: flex; flex-direction: column;
          box-shadow: 0 20px 50px rgba(0,0,0,0.3);
          border: 2px solid var(--danger, #dc2626);
          animation: rrPulse 1.2s ease-in-out infinite;
        }
        @keyframes rrPulse {
          0%, 100% { box-shadow: 0 20px 50px rgba(0,0,0,0.3), 0 0 0 0 rgba(220,38,38,0.5); }
          50% { box-shadow: 0 20px 50px rgba(0,0,0,0.3), 0 0 0 8px rgba(220,38,38,0); }
        }
        .rr-head {
          display: flex; align-items: center; gap: 12px; padding: 14px 16px;
          background: var(--danger, #dc2626); color: #fff; flex-shrink: 0;
        }
        .rr-icone {
          width: 38px; height: 38px; border-radius: 10px; background: rgba(255,255,255,0.2);
          display: flex; align-items: center; justify-content: center; font-size: 17px; flex-shrink: 0;
        }
        .rr-titre { font-size: 15px; font-weight: 800; }
        .rr-sous { font-size: 12px; opacity: 0.9; display: flex; align-items: center; gap: 6px; }
        .rr-fermer {
          width: 34px; height: 34px; border-radius: 8px; border: none; flex-shrink: 0;
          background: rgba(255,255,255,0.2); color: #fff; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
        }
        .rr-fermer:hover { background: rgba(255,255,255,0.35); }
        .rr-consigne {
          margin: 12px 16px 4px; padding: 10px 12px; border-radius: 10px; flex-shrink: 0;
          background: var(--danger-light, #fee2e2); color: var(--danger, #b91c1c);
          font-size: 12.5px; line-height: 1.45; border: 1px solid rgba(239,68,68,0.3);
        }
        .rr-liste { overflow-y: auto; min-height: 0; padding: 4px 0 8px; }
        .rr-ligne {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 16px; border-bottom: 1px solid var(--gray-100, #f1f5f9);
        }
        .rr-num { font-family: monospace; font-weight: 800; font-size: 13px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .rr-badge {
          font-family: inherit; font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 8px;
          background: var(--danger, #dc2626); color: #fff;
        }
        .rr-info { font-size: 12px; color: var(--gray-600, #475569); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .rr-btn { font-size: 12px; padding: 7px 12px; white-space: nowrap; flex-shrink: 0; }
        .rr-plus { padding: 8px 16px 12px; font-size: 11.5px; color: var(--gray-500, #64748b); text-align: center; }
      `}</style>
    </div>
  );
};

export default RappelRetards;
