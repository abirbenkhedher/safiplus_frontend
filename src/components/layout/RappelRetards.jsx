import { useEffect, useState } from "react";
import { FaExclamationTriangle, FaTimes, FaEdit, FaVolumeUp } from "react-icons/fa";
import { getReparationsEnRetard, getReparation, getRappelConfig } from "../../api/reparations";
import { useAuth } from "../../context/AuthContext";
import { useReparationModal } from "../../context/ReparationModalContext";
import ClientImpatient from "./ClientImpatient";

// ============================================================
// ✅ Rappel des réparations en retard
// - employés et délai réglés par l'admin (Paramètres → Atelier ; par défaut : tous les
//   commerciaux et réparateurs, toutes les 5 minutes, jamais moins de 5 minutes)
// - s'affiche à la connexion puis à chaque délai tant qu'il y a des retards
// - son en boucle tant que la popup est ouverte (fermeture par la croix)
// - réparations en retard de la boutique SANS observation écrite depuis le retard, avec un
//   bouton « Modifier » ; dès que chacune a son observation, la popup ne s'affiche plus
//   (elle revient quand une nouvelle réparation passe en retard)
// ============================================================
const DELAI_HEURES = 48;
const INTERVALLE_DEFAUT_MIN = 5;
// Agacement du client animé selon le plus ancien retard : < 3 j, 3 à 5 j, ≥ 5 j
const niveauAgacement = (heuresMax) => (heuresMax >= 120 ? 3 : heuresMax >= 72 ? 2 : 1);

const nom = (v) => (v && typeof v === "object" ? v.nom : v) || "";

const versLigne = (rep) => {
  const depuis = rep.dateReception || rep.createdAt;
  const h = depuis ? Math.floor((Date.now() - new Date(depuis).getTime()) / 3600000) : DELAI_HEURES;
  return {
    _id: rep._id,
    numero: rep.numero,
    client: nom(rep.client) || "—",
    appareil: [nom(rep.marque), nom(rep.modele)].filter(Boolean).join(" ") || "—",
    heures: h,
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
  const userId = user?._id;

  const [liste, setListe] = useState([]);
  const [total, setTotal] = useState(0);
  const [demande, setDemande] = useState(false); // un rappel est dû
  const [ouverture, setOuverture] = useState(null); // id en cours d'ouverture

  // Vérification à la connexion puis selon le délai réglé par l'admin (Paramètres → Atelier),
  // uniquement pour les employés choisis. Le réglage est relu à chaque tour.
  useEffect(() => {
    if (!userId) return undefined;
    let vivant = true;
    let minuteur = null;
    const verifier = async () => {
      let delaiMin = INTERVALLE_DEFAUT_MIN;
      try {
        const cfg = (await getRappelConfig())?.data || {};
        delaiMin = Math.max(5, Number(cfg.intervalleMinutes) || INTERVALLE_DEFAUT_MIN);
        if (!vivant) return;
        if (cfg.concerne) {
          // Seulement les retards sans observation : une réparation justifiée ne relance plus la popup
          const res = await getReparationsEnRetard(DELAI_HEURES, { sansObservation: true });
          if (!vivant) return;
          const lignes = (res.data || []).map(versLigne);
          setListe(lignes);
          setTotal(res.total ?? lignes.length);
          setDemande(lignes.length > 0);
        } else {
          setListe([]);
          setDemande(false);
        }
      } catch {
        /* silencieux : la cloche du header reste disponible */
      }
      if (vivant) minuteur = setTimeout(verifier, delaiMin * 60 * 1000);
    };
    verifier();
    return () => { vivant = false; clearTimeout(minuteur); };
  }, [userId]);

  // Pas par-dessus le modal de réparation : le rappel attend sa fermeture
  const visible = demande && liste.length > 0 && !modalOuvert;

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
              {total} réparation{total > 1 ? "s" : ""} en retard sans observation
            </div>
            <div className="rr-sous">En cours depuis plus de {DELAI_HEURES} h <FaVolumeUp size={11} /></div>
          </div>
          <button type="button" className="rr-fermer" onClick={() => setDemande(false)} title="Fermer" aria-label="Fermer">
            <FaTimes />
          </button>
        </div>

        <div className="rr-scene">
          <ClientImpatient niveau={niveauAgacement(Math.max(0, ...liste.map((r) => r.heures || 0)))} />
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
        .rr-scene {
          padding: 12px 16px 0; flex-shrink: 0;
        }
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
