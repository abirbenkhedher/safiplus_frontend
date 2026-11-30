import { useCallback, useEffect, useState } from "react";
import { FaBell, FaBellSlash, FaMobileAlt } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { getClePublique, enregistrerAbonnement } from "../../api/push";
import { getRappelConfig } from "../../api/reparations";

// ============================================================
// ✅ Notifications push des réparations en retard (employés choisis par l'admin dans
// Paramètres → Atelier ; par défaut tous les commerciaux et réparateurs)
// Reçues même application fermée, de 9 h à 18 h (envoyées par le serveur).
// - autorisées   → abonnement synchronisé en silence (rattaché à l'utilisateur connecté)
// - pas encore   → bandeau « Activer les notifications »
// - bloquées     → bandeau expliquant comment les débloquer
// - iPhone       → bandeau « Ajouter à l'écran d'accueil » (obligatoire chez Apple)
// ============================================================
const supportePush = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const estIphone = () => /iPhone|iPad|iPod/i.test(navigator.userAgent || "");
const estInstallee = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;

const versUint8 = (base64) => {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const brut = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...brut].map((c) => c.charCodeAt(0)));
};

/** Abonne ce navigateur et l'enregistre sur le serveur. */
const abonner = async (cle) => {
  const reg = await navigator.serviceWorker.register("/sw-push.js");
  await navigator.serviceWorker.ready;
  const options = { userVisibleOnly: true, applicationServerKey: versUint8(cle) };
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe(options);
  } else {
    // Clés du serveur changées : on refait l'abonnement
    const actuelle = sub.options?.applicationServerKey;
    const attendue = options.applicationServerKey;
    if (actuelle && new Uint8Array(actuelle).toString() !== attendue.toString()) {
      await sub.unsubscribe();
      sub = await reg.pushManager.subscribe(options);
    }
  }
  await enregistrerAbonnement(sub.toJSON());
};

const NotificationsPush = () => {
  const { user } = useAuth();
  const userId = user?._id;
  // ✅ Employés choisis par l'admin (Paramètres → Atelier → Rappel des réparations en retard)
  const [concerne, setConcerne] = useState(false);
  useEffect(() => {
    if (!userId) return undefined;
    let vivant = true;
    getRappelConfig()
      .then((r) => { if (vivant) setConcerne(!!r?.data?.concerne); })
      .catch(() => { if (vivant) setConcerne(false); });
    return () => { vivant = false; };
  }, [userId]);
  const [cle, setCle] = useState(null);
  const [etat, setEtat] = useState(() => (supportePush() ? Notification.permission : "non-supporte"));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  // Clé du serveur ; si déjà autorisé → (ré)abonnement silencieux à chaque connexion
  useEffect(() => {
    if (!concerne || !supportePush()) return undefined;
    let vivant = true;
    getClePublique()
      .then((k) => {
        if (!vivant || !k) return;
        setCle(k);
        if (Notification.permission === "granted") abonner(k).catch(() => {});
      })
      .catch(() => {});
    return () => { vivant = false; };
  }, [concerne, userId]);

  const activer = useCallback(async () => {
    if (!cle) return;
    setEnCours(true);
    setErreur("");
    try {
      const permission = await Notification.requestPermission();
      setEtat(permission);
      if (permission === "granted") await abonner(cle);
    } catch {
      setErreur("Activation impossible sur ce navigateur. Réessayez avec Chrome ou Edge.");
    } finally {
      setEnCours(false);
    }
  }, [cle]);

  if (!concerne) return null;

  // iPhone hors écran d'accueil : Apple n'autorise pas les notifications des sites
  if (!supportePush()) {
    if (!estIphone() || estInstallee()) return null;
    return (
      <div className="np-bandeau np-info">
        <FaMobileAlt className="np-ic" />
        <div className="np-txt">
          <strong>Rappels des retards sur iPhone :</strong> ouvrez Safiteck dans Safari, touchez
          <strong> Partager</strong> puis <strong>« Sur l'écran d'accueil »</strong>, ouvrez Safiteck depuis
          l'icône et activez les notifications.
        </div>
        <style>{STYLES}</style>
      </div>
    );
  }

  if (!cle || etat === "granted") return null;

  if (etat === "denied") {
    return (
      <div className="np-bandeau np-danger">
        <FaBellSlash className="np-ic" />
        <div className="np-txt">
          <strong>Notifications bloquées.</strong> Vous ne serez pas prévenu des réparations en retard quand
          Safiteck est fermé. Pour les débloquer : cliquez sur le <strong>cadenas 🔒</strong> à gauche de
          l'adresse → <strong>Notifications</strong> → <strong>Autoriser</strong>, puis rechargez la page.
        </div>
        <style>{STYLES}</style>
      </div>
    );
  }

  return (
    <div className="np-bandeau np-warning">
      <FaBell className="np-ic" />
      <div className="np-txt">
        <strong>Activez les notifications</strong> pour être prévenu des réparations en retard même quand
        Safiteck est fermé (de 9 h à 18 h).
        {erreur && <div className="np-err">{erreur}</div>}
      </div>
      <button type="button" className="btn-modern btn-modern-primary np-btn" onClick={activer} disabled={enCours}>
        <FaBell size={12} /> {enCours ? "Activation…" : "Activer"}
      </button>
      <style>{STYLES}</style>
    </div>
  );
};

const STYLES = `
  .np-bandeau {
    display: flex; align-items: center; gap: 12px; flex-wrap: wrap;
    padding: 12px 16px; margin-bottom: 16px; border-radius: 12px;
    font-size: 13px; line-height: 1.45; border: 1px solid;
  }
  .np-ic { font-size: 18px; flex-shrink: 0; }
  .np-txt { flex: 1; min-width: 200px; }
  .np-err { margin-top: 4px; font-weight: 600; }
  .np-btn { white-space: nowrap; font-size: 13px; padding: 8px 16px; }
  .np-warning { background: var(--warning-light, #fef3c7); color: #92400e; border-color: rgba(245,158,11,0.35); }
  .np-danger  { background: var(--danger-light, #fee2e2); color: var(--danger, #b91c1c); border-color: rgba(239,68,68,0.3); }
  .np-info    { background: var(--info-light, #e0f2fe); color: #075985; border-color: rgba(14,165,233,0.3); }
  [data-theme="dark"] .np-warning { color: #fcd34d; }
  [data-theme="dark"] .np-info { color: #7dd3fc; }
`;

export default NotificationsPush;
