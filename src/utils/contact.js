// ============================================================
// ✅ Contact commercial (abonnement, aide) — réglé dans .env du frontend :
//   VITE_CONTACT_WHATSAPP=216XXXXXXXX   numéro au format international, chiffres seulement
//   VITE_CONTACT_TELEPHONE=XX XXX XXX   affiché tel quel
//   VITE_CGU_URL=https://...            conditions générales (sinon la page /conditions)
// ============================================================
const chiffres = (v) => String(v || '').replace(/\D/g, '');

export const CONTACT_WHATSAPP = chiffres(import.meta.env.VITE_CONTACT_WHATSAPP);
export const CONTACT_TELEPHONE = String(import.meta.env.VITE_CONTACT_TELEPHONE || '').trim();
export const CGU_URL = String(import.meta.env.VITE_CGU_URL || '').trim() || '/conditions';

/** Lien WhatsApp avec un message prérempli (null si aucun numéro configuré). */
export const lienWhatsApp = (message = '') =>
  CONTACT_WHATSAPP
    ? `https://wa.me/${CONTACT_WHATSAPP}${message ? `?text=${encodeURIComponent(message)}` : ''}`
    : null;

// ✅ Nom commercial affiché (menu, connexion, onglet du navigateur) : VITE_APP_NAME
export const APP_NAME = String(import.meta.env.VITE_APP_NAME || '').trim() || 'Safiteck';
