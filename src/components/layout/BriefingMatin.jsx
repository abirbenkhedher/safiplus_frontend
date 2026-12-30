import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaSun, FaTimes, FaCashRegister, FaTools, FaTrophy, FaUserShield, FaHourglassHalf,
  FaHandHoldingUsd, FaBoxOpen, FaMoneyBillWave, FaCheckCircle, FaChevronRight,
} from "react-icons/fa";
import { getBriefing } from "../../api/briefing";
import { useAuth } from "../../context/AuthContext";
import { isoDay } from "../../utils/atelier";

// ============================================================
// ✅ BRIEFING DU MATIN (administrateurs)
// S'ouvre tout seul à la première connexion de la journée (une fois par jour et par
// utilisateur, sur ce navigateur) ; bouton ☀ de l'en-tête pour le rouvrir à tout moment
// (événement « briefing-ouvrir »). Les phrases viennent du serveur (règles, sans IA externe).
// localStorage « briefing.sansAuto » = '1' : jamais d'ouverture automatique (enregistrement des vidéos).
// ============================================================
const ICONES = {
  ventes: <FaCashRegister />, reparations: <FaTools />, top: <FaTrophy />, gardien: <FaUserShield />,
  retard: <FaHourglassHalf />, rendre: <FaHandHoldingUsd />, stock: <FaBoxOpen />, argent: <FaMoneyBillWave />, ok: <FaCheckCircle />,
};
const TONS = {
  bon: { color: "var(--success)", bg: "var(--success-light, rgba(16,185,129,0.12))" },
  attention: { color: "#b45309", bg: "var(--warning-light)" },
  info: { color: "var(--info)", bg: "var(--info-light, rgba(59,130,246,0.1))" },
};
const cleVu = (userId) => `briefing.vu.${userId}`;

const BriefingMatin = () => {
  const { user, isAdmin, isSuperAdmin, activeBoutique } = useAuth();
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState(false);
  const admin = typeof isAdmin === "function" ? isAdmin() : !!isAdmin;
  const actif = admin && !isSuperAdmin?.() && !!activeBoutique && !!user?._id;
  const userId = user?._id;

  const ouvrir = useCallback(() => {
    setOuvert(true);
    setErreur(false);
    getBriefing().then((r) => setData(r.data)).catch(() => setErreur(true));
  }, []);

  // Ouverture automatique : une fois par jour
  useEffect(() => {
    if (!actif) return undefined;
    let sansAuto = false;
    let dejaVu = false;
    try {
      sansAuto = localStorage.getItem("briefing.sansAuto") === "1";
      dejaVu = localStorage.getItem(cleVu(userId)) === isoDay();
    } catch { /* stockage indisponible : on ouvre */ }
    if (sansAuto || dejaVu) return undefined;
    const t = setTimeout(() => {
      try { localStorage.setItem(cleVu(userId), isoDay()); } catch { /* ignoré */ }
      ouvrir();
    }, 1200); // laisse la page s'afficher d'abord
    return () => clearTimeout(t);
  }, [actif, userId, ouvrir]);

  // Bouton ☀ de l'en-tête
  useEffect(() => {
    if (!actif) return undefined;
    window.addEventListener("briefing-ouvrir", ouvrir);
    return () => window.removeEventListener("briefing-ouvrir", ouvrir);
  }, [actif, ouvrir]);

  useEffect(() => {
    if (!ouvert) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOuvert(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ouvert]);

  if (!actif || !ouvert) return null;
  const date = new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="bm-overlay" role="dialog" aria-modal="true" aria-labelledby="bm-titre" onClick={(e) => { if (e.target === e.currentTarget) setOuvert(false); }}>
      <div className="bm-card">
        <div className="bm-head">
          <div className="bm-icone"><FaSun /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div id="bm-titre" className="bm-titre">{data?.salutation || "Bonjour"} ☀️</div>
            <div className="bm-sous">Briefing du {date}</div>
          </div>
          <button type="button" className="bm-fermer" onClick={() => setOuvert(false)} title="Fermer" aria-label="Fermer"><FaTimes /></button>
        </div>
        <div className="bm-liste">
          {erreur && <div className="bm-vide">Le briefing n'a pas pu être préparé. Réessayez depuis le menu de votre nom, en haut de l'écran.</div>}
          {!erreur && !data && <div className="bm-vide">Préparation du briefing…</div>}
          {data?.lignes?.map((l) => {
            const ton = TONS[l.ton] || TONS.info;
            const contenu = (
              <>
                <span className="bm-pastille" style={{ color: ton.color, background: ton.bg }}>{ICONES[l.icone] || <FaSun />}</span>
                <span className="bm-texte">{l.texte}</span>
                {l.lien && <FaChevronRight className="bm-fleche" />}
              </>
            );
            return l.lien ? (
              <button key={l.cle} type="button" className="bm-ligne bm-ligne-lien" onClick={() => { setOuvert(false); navigate(l.lien); }}>{contenu}</button>
            ) : (
              <div key={l.cle} className="bm-ligne">{contenu}</div>
            );
          })}
        </div>
        <div className="bm-pied">
          <span>Calculé par SAFITECK à partir de vos chiffres. Rouvrir à tout moment : menu de votre nom, en haut.</span>
          <button type="button" className="btn-modern btn-modern-primary" onClick={() => setOuvert(false)}>Bonne journée</button>
        </div>
      </div>
      <style>{`
        .bm-overlay { position: fixed; inset: 0; z-index: 10040; background: rgba(15, 23, 42, 0.5); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .bm-card { width: 100%; max-width: 560px; max-height: calc(100dvh - 32px); background: var(--surface, #fff); color: var(--gray-800, #1f2937); border-radius: 16px; overflow: hidden; display: flex; flex-direction: column; box-shadow: 0 20px 50px rgba(0,0,0,0.3); }
        .bm-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: linear-gradient(135deg, #f59e0b, #f97316); color: #fff; flex-shrink: 0; }
        .bm-icone { width: 40px; height: 40px; border-radius: 10px; background: rgba(255,255,255,0.22); display: flex; align-items: center; justify-content: center; font-size: 19px; flex-shrink: 0; }
        .bm-titre { font-size: 16px; font-weight: 800; }
        .bm-sous { font-size: 12.5px; opacity: 0.95; text-transform: capitalize; }
        .bm-fermer { width: 34px; height: 34px; border-radius: 8px; border: none; flex-shrink: 0; background: rgba(255,255,255,0.22); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .bm-liste { overflow-y: auto; min-height: 0; padding: 6px 0; }
        .bm-ligne { display: flex; align-items: flex-start; gap: 10px; width: 100%; padding: 10px 16px; border: none; border-bottom: 1px solid var(--gray-100, #f1f5f9); background: none; text-align: left; color: inherit; font-size: 13.5px; line-height: 1.45; }
        .bm-ligne-lien { cursor: pointer; }
        .bm-ligne-lien:hover { background: var(--gray-50, #f8fafc); }
        .bm-pastille { width: 30px; height: 30px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 13px; flex-shrink: 0; }
        .bm-texte { flex: 1; min-width: 0; padding-top: 5px; }
        .bm-fleche { color: var(--gray-400); font-size: 11px; margin-top: 10px; flex-shrink: 0; }
        .bm-vide { padding: 18px 16px; color: var(--gray-500); font-size: 13px; }
        .bm-pied { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 12px 16px; border-top: 1px solid var(--gray-100, #f1f5f9); font-size: 11.5px; color: var(--gray-500); flex-shrink: 0; }
        [data-theme="dark"] .bm-ligne-lien:hover { background: rgba(255,255,255,0.05); }
      `}</style>
    </div>
  );
};

export default BriefingMatin;
