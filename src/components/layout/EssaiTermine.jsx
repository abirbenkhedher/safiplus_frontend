import { FaWhatsapp, FaPhoneAlt, FaSignOutAlt, FaCheck, FaRocket } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { lienWhatsApp, CONTACT_TELEPHONE, APP_NAME } from "../../utils/contact";
import logo from "../../assets/logo.png";

// ============================================================
// ✅ Essai gratuit terminé : écran unique « Passer à un abonnement ».
// L'application est entièrement bloquée (le serveur refuse tout, code ESSAI_TERMINE) ;
// les données sont conservées et tout revient dès que l'abonnement est enregistré au backoffice.
// Prix affichés : VITE_PRIX_ATELIER / VITE_PRIX_ATELIER_COMMERCE (TND / mois).
// ============================================================
const PRIX_ATELIER = import.meta.env.VITE_PRIX_ATELIER || "49";
const PRIX_COMPLET = import.meta.env.VITE_PRIX_ATELIER_COMMERCE || "79";
const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");

const OFFRES = [
  { nom: "Atelier", prix: PRIX_ATELIER, points: ["Réparations et suivi client", "Stock des pièces", "Caisse et clôture du jour", "Rémunération des réparateurs"] },
  { nom: "Atelier + Commerce", prix: PRIX_COMPLET, conseil: true, points: ["Tout l'atelier", "Vente comptoir et tickets", "Factures, devis, retours", "Achats et fournisseurs"] },
  { nom: "Sur mesure", prix: null, points: ["Plusieurs boutiques", "Utilisateurs supplémentaires", "Accompagnement dédié"] },
];

const EssaiTermine = () => {
  const { user, logout } = useAuth();
  const org = user?.organisation;
  const a = org?.abonnement || {};
  const msg = (offre) => `Bonjour, mon essai ${APP_NAME} est terminé. Je souhaite passer à l'abonnement « ${offre} » pour ma boutique « ${org?.nom || ""} ».`;

  return (
    <div className="essai-fin">
      <div className="essai-fin-boite">
        <img src={logo} alt={APP_NAME} className="essai-fin-logo" />
        <div className="essai-fin-badge"><FaRocket /> Passer à un abonnement</div>
        <h1>Votre essai gratuit est terminé</h1>
        <p className="essai-fin-texte">
          L'essai de <b>{org?.nom || "votre boutique"}</b> a pris fin le <b>{dateFr(a.dateFin)}</b>.
          Choisissez un abonnement pour continuer : <b>toutes vos données sont conservées</b> et tout revient dès l'activation.
        </p>

        <div className="essai-fin-offres">
          {OFFRES.map((o) => {
            const lien = lienWhatsApp(msg(o.nom));
            return (
              <div key={o.nom} className={`essai-fin-offre ${o.conseil ? "conseil" : ""}`}>
                {o.conseil && <span className="essai-fin-conseil">Le plus choisi</span>}
                <h2>{o.nom}</h2>
                <div className="essai-fin-prix">{o.prix ? <><b>{o.prix}</b> TND / mois</> : <b>Sur devis</b>}</div>
                <ul>{o.points.map((p) => <li key={p}><FaCheck /> {p}</li>)}</ul>
                {lien
                  ? <a className="btn-modern btn-modern-primary w-100" href={lien} target="_blank" rel="noreferrer"><FaWhatsapp /> Choisir</a>
                  : CONTACT_TELEPHONE && <a className="btn-modern btn-modern-primary w-100" href={`tel:${CONTACT_TELEPHONE.replace(/\s/g, "")}`}><FaPhoneAlt /> Appeler</a>}
              </div>
            );
          })}
        </div>

        <div className="essai-fin-bas">
          {CONTACT_TELEPHONE && <span><FaPhoneAlt /> {CONTACT_TELEPHONE}</span>}
          <button type="button" className="btn-modern btn-modern-outline" onClick={logout}><FaSignOutAlt /> Se déconnecter</button>
        </div>
      </div>

      <style>{`
        .essai-fin { min-height: 100vh; display: grid; place-items: center; padding: 24px 16px;
          background: radial-gradient(900px 500px at 85% -10%, rgba(21,101,192,.18), transparent 60%),
                      radial-gradient(700px 450px at -10% 110%, rgba(15,157,122,.18), transparent 60%), var(--body-bg, #f5f7fb); }
        .essai-fin-boite { width: 100%; max-width: 980px; text-align: center; }
        .essai-fin-logo { display: block; width: 120px; height: auto; margin: 0 auto 16px; }
        .essai-fin-badge { display: inline-flex; gap: 8px; align-items: center; padding: 6px 14px; border-radius: 999px;
          background: linear-gradient(90deg, #1565c0, #0f9d7a); color: #fff; font-weight: 700; font-size: 13px; }
        .essai-fin h1 { font-size: clamp(24px, 4vw, 36px); font-weight: 800; margin: 14px 0 8px; color: var(--gray-900, #0f172a); }
        .essai-fin-texte { max-width: 640px; margin: 0 auto 26px; color: var(--gray-600, #475569); font-size: 15px; line-height: 1.6; }
        .essai-fin-offres { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; text-align: left; }
        .essai-fin-offre { position: relative; background: var(--surface, #fff); border: 1px solid var(--border, #e2e8f0); border-radius: 18px; padding: 22px; display: flex; flex-direction: column; gap: 10px; }
        .essai-fin-offre.conseil { border: 2px solid #0f9d7a; box-shadow: 0 14px 34px rgba(15,157,122,.18); }
        .essai-fin-conseil { position: absolute; top: -12px; left: 22px; background: #0f9d7a; color: #fff; font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 999px; }
        .essai-fin-offre h2 { font-size: 18px; font-weight: 800; margin: 0; color: var(--gray-900, #0f172a); }
        .essai-fin-prix { font-size: 14px; color: var(--gray-600, #475569); } .essai-fin-prix b { font-size: 28px; color: #1565c0; }
        .essai-fin-offre ul { list-style: none; padding: 0; margin: 0 0 6px; display: grid; gap: 6px; font-size: 14px; flex: 1; color: var(--gray-700, #334155); }
        .essai-fin-offre li svg { color: #0f9d7a; margin-right: 6px; }
        .essai-fin-bas { margin-top: 22px; display: flex; justify-content: center; align-items: center; gap: 18px; flex-wrap: wrap; color: var(--gray-600, #475569); }
      `}</style>
    </div>
  );
};

export default EssaiTermine;
