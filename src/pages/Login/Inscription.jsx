import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaCheckCircle, FaEye, FaEyeSlash, FaExclamationCircle, FaStore, FaTools,
  FaCashRegister, FaBoxes, FaMobileAlt, FaShieldAlt, FaWhatsapp, FaHourglassHalf,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import ChoixLangue from '../../i18n/ChoixLangue';
import { getConfigInscription, verifierIdentifiant } from '../../api/auth';
import { CGU_URL, CONTACT_TELEPHONE, lienWhatsApp } from '../../utils/contact';
import logo from '../../assets/logo.png';

// ============================================================
// ✅ Inscription en libre-service : essai gratuit, boutique prête à l'emploi
// ============================================================
const VIDE = {
  boutique: '', ville: '', prenom: '', nom: '', telephone: '', email: '', username: '', password: '', cgu: false, siteWeb: '',
};

/** « GSM Express Sfax » → « gsm.express » (proposition d'identifiant) */
const identifiantPropose = (nom) => String(nom || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '')
  .split('.').slice(0, 2).join('.').slice(0, 30);

const FORMAT_IDENTIFIANT = /^[a-zA-Z0-9._-]{3,30}$/;

const AVANTAGES = [
  [FaTools, 'Réparations', 'fiche, ticket, QR code de suivi pour le client'],
  [FaBoxes, 'Stock', 'pièces et produits, coût moyen, alertes'],
  [FaCashRegister, 'Ventes et caisse', 'comptoir, factures, clôture du jour'],
  [FaMobileAlt, 'Partout', 'ordinateur, tablette et téléphone'],
];

const Inscription = () => {
  const { inscrire, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(VIDE);
  const [erreurs, setErreurs] = useState({});
  const [erreurGlobale, setErreurGlobale] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [voirMdp, setVoirMdp] = useState(false);
  const [config, setConfig] = useState({ inscriptionOuverte: true, joursEssai: 14, validationManuelle: true });
  // Demande envoyée, en attente de validation : { boutique, identifiant, telephone }
  const [demande, setDemande] = useState(null);
  const identifiantModifie = useRef(false);
  // Disponibilité de l'identifiant, vérifiée pendant la saisie : { u, etat: 'libre' | 'pris', suggestions }
  const [dispo, setDispo] = useState({ u: '', etat: null, suggestions: [] });
  const fini = useRef(false);

  useEffect(() => {
    if (isAuthenticated && !fini.current) navigate('/');
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    getConfigInscription().then((r) => r?.data && setConfig(r.data)).catch(() => {});
  }, []);

  // ✅ Identifiant unique sur toute la plateforme : vérification 0,5 s après la frappe
  const u = form.username.trim();
  useEffect(() => {
    if (!FORMAT_IDENTIFIANT.test(u)) return undefined;
    let annule = false;
    const t = setTimeout(() => {
      verifierIdentifiant({ u, prenom: form.prenom, nom: form.nom, ville: form.ville, boutique: form.boutique })
        .then((r) => { if (!annule && r?.data?.valide) setDispo({ u, etat: r.data.disponible ? 'libre' : 'pris', suggestions: r.data.suggestions || [] }); })
        .catch(() => {});
    }, 500);
    return () => { annule = true; clearTimeout(t); };
  }, [u, form.prenom, form.nom, form.ville, form.boutique]);
  const etatIdentifiant = dispo.u === u ? dispo : { etat: null, suggestions: [] };

  const choisirIdentifiant = (s) => {
    identifiantModifie.current = true;
    setForm((f) => ({ ...f, username: s }));
    setDispo({ u: s, etat: 'libre', suggestions: [] });
    setErreurs((x) => ({ ...x, username: '' }));
    if (erreurGlobale) setErreurGlobale('');
  };

  const changer = (champ) => (e) => {
    const valeur = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => {
      const suivant = { ...f, [champ]: valeur };
      if (champ === 'boutique' && !identifiantModifie.current) suivant.username = identifiantPropose(valeur);
      return suivant;
    });
    if (champ === 'username') identifiantModifie.current = true;
    if (erreurs[champ]) setErreurs((x) => ({ ...x, [champ]: '' }));
    if (erreurGlobale) setErreurGlobale('');
  };

  const verifier = () => {
    const e = {};
    if (form.boutique.trim().length < 2) e.boutique = 'Nom de la boutique obligatoire';
    if (!form.prenom.trim()) e.prenom = 'Prénom obligatoire';
    if (!form.nom.trim()) e.nom = 'Nom obligatoire';
    if (!/^\+?\d{8,15}$/.test(form.telephone.replace(/[\s.-]/g, ''))) e.telephone = 'Téléphone invalide (8 chiffres minimum)';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(form.email.trim())) e.email = 'Email invalide';
    if (!FORMAT_IDENTIFIANT.test(form.username.trim())) e.username = '3 à 30 caractères : lettres, chiffres, . _ - (sans espace)';
    else if (etatIdentifiant.etat === 'pris') e.username = 'Cet identifiant est déjà pris : choisissez une proposition ci-dessous';
    if (form.password.length < 8) e.password = '8 caractères minimum';
    if (!form.cgu) e.cgu = 'Veuillez accepter les conditions générales';
    return e;
  };

  // Amène l'utilisateur sur le premier champ en erreur (formulaire long sur téléphone)
  const allerAuChamp = (errs) => {
    const ordre = ['boutique', 'prenom', 'nom', 'telephone', 'email', 'username', 'password'];
    const premier = ordre.find((k) => errs[k]);
    const el = premier && document.getElementById(`insc-${premier}`);
    if (el) setTimeout(() => { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); }, 0);
  };

  const envoyer = async (e) => {
    e.preventDefault();
    const e2 = verifier();
    setErreurs(e2);
    allerAuChamp(e2);
    if (Object.keys(e2).length) return;
    setEnvoi(true);
    fini.current = true;
    const r = await inscrire({ ...form, username: form.username.trim() });
    setEnvoi(false);
    if (r.success && r.enAttente) {
      setDemande(r.demande);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (r.success) {
      try { sessionStorage.setItem('bienvenueInscription', '1'); } catch { /* ignoré */ }
      navigate('/');
    } else {
      fini.current = false;
      setErreurs(r.erreurs || {});
      setErreurGlobale(r.message);
      if (r.suggestions?.length) setDispo({ u: form.username.trim(), etat: 'pris', suggestions: r.suggestions });
      allerAuChamp(r.erreurs || {});
    }
  };

  const champ = (nom, label, props = {}, apres = null) => (
    <div className="insc-champ">
      <label className="insc-label" htmlFor={`insc-${nom}`}>{label}</label>
      <input
        id={`insc-${nom}`}
        className={`insc-input ${erreurs[nom] ? 'insc-input-erreur' : ''}`}
        value={form[nom]}
        onChange={changer(nom)}
        aria-invalid={!!erreurs[nom]}
        {...props}
      />
      {erreurs[nom] && <div className="insc-erreur"><FaExclamationCircle size={11} /> {erreurs[nom]}</div>}
      {apres}
    </div>
  );

  // Sous le champ identifiant : disponible, ou déjà pris + propositions cliquables
  const infoIdentifiant = (
    <>
      {etatIdentifiant.etat === 'libre' && !erreurs.username && (
        <div className="insc-dispo"><FaCheckCircle size={11} /> Disponible</div>
      )}
      {etatIdentifiant.etat === 'pris' && !erreurs.username && (
        <div className="insc-erreur"><FaExclamationCircle size={11} /> Déjà utilisé par un autre compte</div>
      )}
      {etatIdentifiant.etat === 'pris' && etatIdentifiant.suggestions.length > 0 && (
        <div className="insc-suggestions">
          <span>Libres :</span>
          {etatIdentifiant.suggestions.map((s) => (
            <button type="button" key={s} className="insc-suggestion" onClick={() => choisirIdentifiant(s)}>{s}</button>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="insc-page">
      <ChoixLangue flottant />
      <div className="insc-grille">
        {/* Présentation */}
        <aside className="insc-presentation">
          <div className="insc-marque">
            <img src={logo} alt="" className="insc-logo" />
            <span>Gestion d'atelier et de boutique</span>
          </div>
          <h1 className="insc-titre">Essayez gratuitement pendant {config.joursEssai} jours</h1>
          <p className="insc-sous-titre">
            Sans carte bancaire, sans engagement.{' '}
            {config.validationManuelle ? 'Votre boutique est activée dans la journée, ' : 'Votre boutique est prête en une minute, '}
            avec statuts, catalogue d'appareils et pannes courantes déjà installés.
          </p>
          <ul className="insc-avantages">
            {AVANTAGES.map(([Icone, titre, texte]) => (
              <li key={titre}>
                <span className="insc-avantage-icone"><Icone /></span>
                <span><strong>{titre}</strong> — {texte}</span>
              </li>
            ))}
          </ul>
          <div className="insc-garantie">
            <FaShieldAlt /> Vos données restent à vous : export Excel à tout moment, même après l'essai.
          </div>
        </aside>

        {/* Formulaire */}
        <main className="insc-carte">
          {demande ? (
            <DemandeRecue demande={demande} joursEssai={config.joursEssai} />
          ) : (<>
          <h2 className="insc-carte-titre"><FaStore /> Créer mon compte</h2>
          {config.validationManuelle && (
            <p className="insc-note">Votre compte est activé par notre équipe, en général dans la journée. Nous vous prévenons par SMS.</p>
          )}

          {!config.inscriptionOuverte ? (
            <div className="insc-alerte">Les inscriptions sont fermées pour le moment. Contactez-nous pour ouvrir votre compte.</div>
          ) : (
            <form onSubmit={envoyer} noValidate>
              {erreurGlobale && (
                <div className="insc-alerte" role="alert"><FaExclamationCircle /> {erreurGlobale}</div>
              )}

              <div className="insc-section">Votre boutique</div>
              <div className="insc-ligne">
                {champ('boutique', 'Nom de la boutique *', { placeholder: 'Ex. : GSM Express', autoFocus: true, maxLength: 60 })}
                {champ('ville', 'Ville', { placeholder: 'Ex. : Sfax', maxLength: 60 })}
              </div>

              <div className="insc-section">Vous</div>
              <div className="insc-ligne">
                {champ('prenom', 'Prénom *', { autoComplete: 'given-name', maxLength: 40 })}
                {champ('nom', 'Nom *', { autoComplete: 'family-name', maxLength: 40 })}
              </div>
              <div className="insc-ligne">
                {champ('telephone', 'Téléphone *', { type: 'tel', inputMode: 'tel', autoComplete: 'tel', placeholder: '22 123 456', maxLength: 20 })}
                {champ('email', 'Email *', { type: 'email', autoComplete: 'email', placeholder: 'vous@exemple.com', maxLength: 100 })}
              </div>

              <div className="insc-section">Connexion</div>
              <div className="insc-ligne">
                {champ('username', 'Identifiant *', { autoComplete: 'username', autoCapitalize: 'none', spellCheck: false, maxLength: 30 }, infoIdentifiant)}
                <div className="insc-champ">
                  <label className="insc-label" htmlFor="insc-password">Mot de passe *</label>
                  <div className="insc-mdp">
                    <input
                      id="insc-password"
                      type={voirMdp ? 'text' : 'password'}
                      className={`insc-input ${erreurs.password ? 'insc-input-erreur' : ''}`}
                      value={form.password}
                      onChange={changer('password')}
                      autoComplete="new-password"
                      placeholder="8 caractères minimum"
                      maxLength={100}
                    />
                    <button type="button" className="insc-mdp-voir" onClick={() => setVoirMdp((v) => !v)}
                      aria-label={voirMdp ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                      {voirMdp ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                  {erreurs.password && <div className="insc-erreur"><FaExclamationCircle size={11} /> {erreurs.password}</div>}
                </div>
              </div>

              {/* Champ piège pour les robots : invisible pour les personnes */}
              <div className="insc-piege" aria-hidden="true">
                <label>Site web<input tabIndex={-1} autoComplete="off" value={form.siteWeb} onChange={changer('siteWeb')} /></label>
              </div>

              <label className="insc-cgu">
                <input type="checkbox" checked={form.cgu} onChange={changer('cgu')} />
                <span>
                  J'accepte les <a href={CGU_URL} target="_blank" rel="noreferrer">conditions générales d'utilisation</a> et
                  le traitement de mes données pour la gestion de mon compte.
                </span>
              </label>
              {erreurs.cgu && <div className="insc-erreur"><FaExclamationCircle size={11} /> {erreurs.cgu}</div>}

              <button type="submit" className="btn-modern btn-modern-primary insc-bouton" disabled={envoi}>
                {envoi
                  ? <><span className="spinner-border spinner-border-sm" role="status" /> {config.validationManuelle ? 'Envoi de votre demande…' : 'Préparation de votre boutique…'}</>
                  : <><FaCheckCircle /> {config.validationManuelle ? 'Demander mon essai gratuit' : 'Démarrer mon essai gratuit'}</>}
              </button>
            </form>
          )}
          </>)}

          <p className="insc-connexion">Déjà un compte ? <Link to="/login">Se connecter</Link></p>
        </main>
      </div>

      <style>{`
        .insc-page {
          min-height: 100vh; padding: 32px 16px;
          background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
          display: flex; align-items: center; justify-content: center;
        }
        .insc-grille {
          width: 100%; max-width: 1040px;
          display: grid; grid-template-columns: 1fr 1.15fr; gap: 32px; align-items: center;
        }
        .insc-presentation { color: #e2e8f0; }
        .insc-marque { display: flex; align-items: center; gap: 10px; font-size: 13px; color: #94a3b8; margin-bottom: 20px; }
        .insc-logo {
          width: 48px; height: 48px; border-radius: 12px; padding: 4px; object-fit: contain;
          background: #fff; box-shadow: 0 6px 16px rgba(0, 0, 0, .3);
        }
        .insc-titre { font-size: 32px; font-weight: 800; line-height: 1.15; color: #fff; margin: 0 0 12px; }
        .insc-sous-titre { font-size: 15px; color: #cbd5e1; line-height: 1.55; margin: 0 0 22px; }
        .insc-avantages { list-style: none; padding: 0; margin: 0 0 20px; display: grid; gap: 12px; }
        .insc-avantages li { display: flex; gap: 12px; align-items: flex-start; font-size: 14px; color: #cbd5e1; }
        .insc-avantages strong { color: #fff; }
        .insc-avantage-icone {
          flex-shrink: 0; width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center;
          background: rgba(67, 97, 238, 0.22); color: #a5b4fc;
        }
        .insc-garantie {
          display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: #a7f3d0;
          background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3);
          border-radius: 10px; padding: 10px 12px; margin-bottom: 18px;
        }
        .insc-garantie svg { flex-shrink: 0; margin-top: 2px; }

        .insc-carte {
          background: #fff; border-radius: 20px; padding: 28px 28px 22px;
          box-shadow: 0 25px 50px rgba(0, 0, 0, 0.3); color: #111827;
        }
        .insc-carte-titre { font-size: 20px; font-weight: 800; margin: 0 0 6px; display: flex; align-items: center; gap: 10px; }
        .insc-carte-titre svg { color: #4361ee; }
        .insc-section {
          font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .06em;
          color: #6b7280; margin: 16px 0 8px;
        }
        .insc-ligne { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .insc-champ { margin-bottom: 10px; min-width: 0; }
        .insc-label { display: block; font-size: 12.5px; font-weight: 600; color: #374151; margin-bottom: 5px; }
        .insc-input {
          width: 100%; height: 42px; padding: 0 12px; border: 1.5px solid #e5e7eb; border-radius: 10px;
          font-size: 14px; font-family: inherit; color: #111827; background: #fff; transition: all 150ms ease;
        }
        .insc-input:focus { outline: none; border-color: #4361ee; box-shadow: 0 0 0 3px rgba(67, 97, 238, 0.12); }
        .insc-input-erreur { border-color: #ef4444; background: #fef2f2; }
        .insc-erreur { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 12px; color: #dc2626; font-weight: 500; }
        .insc-dispo { display: flex; align-items: center; gap: 6px; margin-top: 5px; font-size: 12px; color: #059669; font-weight: 600; }
        .insc-suggestions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; font-size: 12px; color: #6b7280; }
        .insc-suggestion {
          border: 1.5px solid #c7d2fe; background: #eef2ff; color: #3730a3; font-weight: 600; font-size: 12.5px;
          border-radius: 999px; padding: 4px 11px; cursor: pointer; transition: all 150ms ease; max-width: 100%;
          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        }
        .insc-suggestion:hover { background: #4361ee; border-color: #4361ee; color: #fff; }
        .insc-mdp { position: relative; }
        .insc-mdp .insc-input { padding-right: 42px; }
        .insc-mdp-voir {
          position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
          border: none; background: transparent; color: #9ca3af; padding: 6px; cursor: pointer; display: flex;
        }
        .insc-mdp-voir:hover { color: #4361ee; }
        .insc-piege { position: absolute; left: -10000px; width: 1px; height: 1px; overflow: hidden; }
        .insc-cgu { display: flex; gap: 10px; align-items: flex-start; font-size: 13px; color: #374151; margin: 12px 0 4px; cursor: pointer; }
        .insc-cgu input { margin-top: 3px; width: 16px; height: 16px; flex-shrink: 0; accent-color: #4361ee; }
        .insc-cgu a { color: #4361ee; font-weight: 600; }
        .insc-bouton { width: 100%; height: 48px; justify-content: center; font-size: 15px; margin-top: 14px; }
        .insc-alerte {
          display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 10px; margin: 10px 0;
          background: #fee2e2; border-left: 4px solid #ef4444; color: #991b1b; font-size: 13px;
        }
        .insc-alerte svg { flex-shrink: 0; margin-top: 2px; }
        .insc-note { font-size: 13px; color: #4b5563; margin: 0 0 4px; }
        .insc-recue { text-align: center; padding: 8px 0 4px; }
        .insc-recue-icone {
          width: 64px; height: 64px; border-radius: 50%; margin: 0 auto 14px; display: grid; place-items: center;
          background: #ecfdf5; color: #059669; font-size: 30px;
        }
        .insc-recue h2 { font-size: 21px; font-weight: 800; margin: 0 0 8px; }
        .insc-recue p { font-size: 14px; color: #4b5563; line-height: 1.55; margin: 0 0 14px; }
        .insc-recue-etapes { text-align: left; background: #f8fafc; border: 1px solid #e5e7eb; border-radius: 12px; padding: 12px 14px; margin: 0 0 16px; display: grid; gap: 9px; }
        .insc-recue-etapes div { display: flex; gap: 10px; align-items: flex-start; font-size: 13.5px; color: #374151; }
        .insc-recue-etapes b { flex-shrink: 0; width: 22px; height: 22px; border-radius: 50%; background: #4361ee; color: #fff; font-size: 12px; display: grid; place-items: center; }
        .insc-recue-id { font-family: ui-monospace, monospace; background: #eef2ff; color: #3730a3; padding: 1px 7px; border-radius: 6px; font-weight: 700; }
        .insc-whatsapp { width: 100%; height: 46px; justify-content: center; text-decoration: none; background: #25d366 !important; border-color: #25d366 !important; }
        .insc-connexion { text-align: center; font-size: 13px; color: #6b7280; margin: 16px 0 0; }
        .insc-connexion a { color: #4361ee; font-weight: 600; }

        @media (max-width: 900px) {
          .insc-page { align-items: flex-start; padding: 20px 16px; }
          .insc-grille { grid-template-columns: 1fr; gap: 20px; }
          .insc-titre { font-size: 24px; }
          .insc-avantages { display: none; }
          .insc-garantie { margin-bottom: 12px; }
        }
        @media (max-width: 520px) {
          .insc-carte { padding: 22px 16px 18px; border-radius: 16px; }
          .insc-ligne { grid-template-columns: 1fr; gap: 0; }
          .insc-sous-titre { font-size: 14px; margin-bottom: 14px; }
        }
      `}</style>
    </div>
  );
};

// ✅ Demande envoyée : la boutique sera activée par le super admin
const DemandeRecue = ({ demande, joursEssai }) => {
  const lien = lienWhatsApp(`Bonjour, je viens de demander un essai gratuit pour « ${demande.boutique} » (identifiant : ${demande.identifiant}).`);
  return (
    <div className="insc-recue" role="status">
      <div className="insc-recue-icone"><FaCheckCircle /></div>
      <h2>Demande reçue !</h2>
      <p>Merci. Nous activons votre boutique <strong>{demande.boutique}</strong> très vite, en général dans la journée.</p>
      <div className="insc-recue-etapes">
        <div><b>1</b><span>Nous vous appelons au <strong>{demande.telephone}</strong> pour faire connaissance et vous aider à démarrer.</span></div>
        <div><b>2</b><span>Vous recevez un SMS dès que votre compte est activé.</span></div>
        <div><b>3</b><span>Vous vous connectez avec l'identifiant <span className="insc-recue-id">{demande.identifiant}</span> : votre essai gratuit de {joursEssai} jours commence.</span></div>
      </div>
      {lien ? (
        <a className="btn-modern btn-modern-primary insc-whatsapp" href={lien} target="_blank" rel="noreferrer"><FaWhatsapp /> Accélérer : nous écrire sur WhatsApp</a>
      ) : CONTACT_TELEPHONE ? (
        <p><FaHourglassHalf /> Pressé ? Appelez-nous au <strong>{CONTACT_TELEPHONE}</strong></p>
      ) : null}
    </div>
  );
};

export default Inscription;
