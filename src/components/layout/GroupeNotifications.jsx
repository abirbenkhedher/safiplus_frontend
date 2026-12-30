import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { FaBell } from "react-icons/fa";
import AlertesRetard from "./AlertesRetard";
import AlertesStock from "./AlertesStock";
import TeamMessages from "./TeamMessages";

// ============================================================
// ✅ Notifications de l'en-tête : retards, stock, messages d'équipe.
// - Ordinateur / tablette : les boutons côte à côte (le groupe est « transparent »).
// - Téléphone (≤ 576 px)  : UNE cloche avec le total ; elle ouvre la liste des trois.
// Les trois composants restent montés une seule fois : un seul chargement chacun.
// ============================================================
const GroupeNotifications = () => {
  const { pathname, search } = useLocation();
  const page = pathname + search;
  // Page où la liste a été ouverte : changer de page la referme
  const [pageOuverte, setPageOuverte] = useState(null);
  const ouvert = pageOuverte === page;
  const [retards, setRetards] = useState(0);
  const [stock, setStock] = useState(0);
  const [messages, setMessages] = useState(0);
  const ref = useRef(null);
  const total = retards + stock + messages;

  useEffect(() => {
    if (!ouvert) return undefined;
    const dehors = (e) => { if (ref.current && !ref.current.contains(e.target)) setPageOuverte(null); };
    const echap = (e) => { if (e.key === "Escape") setPageOuverte(null); };
    document.addEventListener("mousedown", dehors);
    window.addEventListener("keydown", echap);
    return () => { document.removeEventListener("mousedown", dehors); window.removeEventListener("keydown", echap); };
  }, [ouvert]);

  return (
    <div ref={ref} className="header-notifs">
      <button
        type="button"
        className={`header-icon-btn header-notifs-btn ${ouvert ? "active" : ""}`}
        onClick={() => setPageOuverte(ouvert ? null : page)}
        title="Notifications"
        aria-label="Notifications"
        aria-expanded={ouvert}
      >
        <FaBell />
        {total > 0 && (
          <span className={`header-notifs-total ${retards || messages ? "" : "stock"}`}>{total > 99 ? "99+" : total}</span>
        )}
      </button>

      <div className={`header-notifs-liste ${ouvert ? "ouvert" : ""}`}>
        <AlertesRetard onCount={setRetards} />
        <AlertesStock onCount={setStock} />
        <TeamMessages onCount={setMessages} />
      </div>

      <style>{`
        .header-notifs, .header-notifs-liste { display: contents; }
        .header-notifs .header-notifs-btn, .header-notif-libelle { display: none; }

        @media (max-width: 576px) {
          .header-notifs { display: block; }
          .header-notifs .header-notifs-btn { display: flex; }
          .header-notifs-total {
            position: absolute; top: -2px; inset-inline-end: -4px; min-width: 18px; height: 18px; padding: 0 4px;
            border-radius: 9px; border: 2px solid var(--surface); background: #dc2626; color: #fff;
            font-size: 10px; font-weight: 800; line-height: 1; display: flex; align-items: center; justify-content: center;
          }
          .header-notifs-total.stock { background: #b45309; }

          .header-notifs-liste { display: none; }
          .header-notifs-liste.ouvert {
            display: flex; flex-direction: column; gap: 6px; padding: 8px;
            position: fixed; top: calc(var(--header-height) + 8px); left: 8px; right: 8px; z-index: 1100;
            background: var(--surface); border: 1px solid var(--gray-200); border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
          }
          /* Chaque bouton devient une ligne : icône, nom, nombre */
          .header-notifs-liste .header-notif-btn {
            width: 100% !important; height: 48px !important; padding: 0 14px !important;
            justify-content: flex-start !important; gap: 12px; animation: none !important; box-shadow: none !important;
          }
          .header-notifs-liste .header-notif-libelle { display: block; flex: 1; text-align: start; font-size: 14px; font-weight: 600; }
          .header-notifs-liste .header-notif-badge { position: static !important; animation: none !important; }
        }
      `}</style>
    </div>
  );
};

export default GroupeNotifications;
