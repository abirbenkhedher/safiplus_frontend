import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaExclamationTriangle, FaGift, FaLock, FaTimes, FaWhatsapp } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { lienWhatsApp, CONTACT_TELEPHONE } from "../../utils/contact";

// ============================================================
// ✅ Bandeau d'abonnement (organisation de l'utilisateur connecté)
//   essai    : jours restants de l'essai gratuit (+ contact pour s'abonner)
//   bientot  : fin dans 7 jours ou moins (masquable pour la session)
//   grace    : expiré, 7 jours de grâce (tout fonctionne)
//   suspendu : lecture seule
// ============================================================
const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
const CLE = "abonnementBandeauMasque";
const CLE_BIENVENUE = "bienvenueInscription";
const lireSession = (cle) => { try { return sessionStorage.getItem(cle); } catch { return null; } };
const ecrireSession = (cle, v) => { try { if (v === null) sessionStorage.removeItem(cle); else sessionStorage.setItem(cle, v); } catch { /* ignoré */ } };

const STYLES = {
  info: { background: "var(--primary-light, #eef2ff)", color: "var(--primary-dark, #3730a3)", border: "1px solid var(--border, #c7d2fe)" },
  attention: { background: "var(--warning-light, #fef3c7)", color: "#92400e", border: "1px solid #fcd34d" },
  grave: { background: "var(--danger-light, #fee2e2)", color: "var(--danger, #b91c1c)", border: "1px solid #fca5a5" },
};

const Bandeau = ({ ton, icone, children, actions, onMasquer }) => (
  <div role="alert" className="abo-bandeau" style={{
    display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px 12px", padding: "10px 14px", margin: "0 0 14px",
    borderRadius: 10, fontSize: 13, fontWeight: 500, ...STYLES[ton],
  }}>
    <span style={{ display: "flex", flexShrink: 0 }}>{icone}</span>
    <span style={{ flex: "1 1 240px", minWidth: 0 }}>{children}</span>
    {actions && <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{actions}</span>}
    {onMasquer && (
      <button type="button" aria-label="Masquer" title="Masquer jusqu'à la prochaine connexion"
        style={{ border: "none", background: "transparent", color: "inherit", cursor: "pointer", padding: 4 }}
        onClick={onMasquer}>
        <FaTimes />
      </button>
    )}
  </div>
);

const BoutonContact = ({ message, libelle = "Nous contacter" }) => {
  const lien = lienWhatsApp(message);
  if (lien) {
    return (
      <a className="btn-modern btn-modern-primary" href={lien} target="_blank" rel="noreferrer"
        style={{ padding: "5px 12px", fontSize: 12.5, textDecoration: "none" }}>
        <FaWhatsapp /> {libelle}
      </a>
    );
  }
  return CONTACT_TELEPHONE ? <strong style={{ whiteSpace: "nowrap" }}>☎ {CONTACT_TELEPHONE}</strong> : null;
};

const AbonnementBanner = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const org = user?.organisation;
  const a = org?.abonnement;
  const [masque, setMasque] = useState(() => lireSession(CLE) === String(a?.dateFin));
  const [bienvenue, setBienvenue] = useState(() => lireSession(CLE_BIENVENUE) === "1");

  if (!a) return null;
  const essai = a.offre === "essai";
  const jours = Math.abs(a.joursRestants || 0);
  const pluriel = jours > 1 ? "s" : "";
  const msgAbonnement = `Bonjour, je souhaite m'abonner pour ma boutique « ${org?.nom || ""} ».`;

  // ---------- Bienvenue après l'inscription (une fois) ----------
  const fermerBienvenue = () => { ecrireSession(CLE_BIENVENUE, null); setBienvenue(false); };
  const blocBienvenue = bienvenue && (
    <Bandeau ton="info" icone={<FaGift />} onMasquer={fermerBienvenue}
      actions={(
        <button type="button" className="btn-modern btn-modern-primary" style={{ padding: "5px 12px", fontSize: 12.5 }}
          onClick={() => { fermerBienvenue(); navigate("/reparations"); }}>
          Saisir ma première réparation
        </button>
      )}>
      <strong>Bienvenue, votre boutique est prête !</strong> Statuts, catalogue d'appareils et pannes courantes sont déjà
      installés. Pensez à renseigner l'en-tête de vos tickets dans les paramètres.
    </Bandeau>
  );

  // ---------- Essai gratuit en cours ----------
  if (essai && ["actif", "bientot"].includes(a.statut)) {
    return (
      <>
        {blocBienvenue}
        <Bandeau ton={a.statut === "bientot" ? "attention" : "info"} icone={<FaGift />}
          actions={<BoutonContact message={msgAbonnement} libelle="M'abonner" />}>
          <strong>Essai gratuit</strong> : {jours} jour{pluriel} restant{pluriel} (jusqu'au {dateFr(a.dateFin)}).
          Toutes les fonctions sont ouvertes.
        </Bandeau>
      </>
    );
  }

  if (!["bientot", "grace", "suspendu"].includes(a.statut)) return blocBienvenue || null;
  if (a.statut === "bientot" && masque) return null;

  const quoi = essai ? "Votre essai gratuit" : "Votre abonnement";
  const texte = {
    bientot: `Votre abonnement « ${a.offreLibelle} » se termine le ${dateFr(a.dateFin)} (dans ${jours} jour${pluriel}). Pensez à le renouveler.`,
    grace: `${quoi} a pris fin le ${dateFr(a.dateFin)}. L'application passera en lecture seule le ${dateFr(a.finGrace)} : ${essai ? "abonnez-vous" : "renouvelez-le"} dès maintenant pour continuer sans interruption.`,
    suspendu: `${quoi} a pris fin le ${dateFr(a.dateFin)} : l'application est en lecture seule (consultation et exports uniquement). Vos données sont conservées. ${essai ? "Abonnez-vous" : "Renouvelez votre abonnement"} pour reprendre.`,
  }[a.statut];

  return (
    <Bandeau ton={a.statut === "bientot" ? "attention" : "grave"}
      icone={a.statut === "suspendu" ? <FaLock /> : <FaExclamationTriangle />}
      actions={<BoutonContact message={msgAbonnement} libelle={essai ? "M'abonner" : "Renouveler"} />}
      onMasquer={a.statut === "bientot" ? () => { ecrireSession(CLE, String(a.dateFin)); setMasque(true); } : null}>
      {texte}
    </Bandeau>
  );
};

export default AbonnementBanner;
