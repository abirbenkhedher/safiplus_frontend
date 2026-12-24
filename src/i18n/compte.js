// ============================================================
// ✅ Langue gardée sur le compte de l'utilisateur (retrouvée sur tous ses appareils).
// ============================================================
import apiClient from "../api/client";
import { LANGUE, langueValide, changerLangue } from "./langue.js";

const DRAPEAU_CHOIX = "safiteck.langue.choisie";
const DRAPEAU_APPLIQUEE = "safiteck.langue.appliquee";
const lire = (k) => { try { return sessionStorage.getItem(k); } catch { return null; } };
const ecrire = (k, v) => { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* stockage indisponible */ } };
const connecte = () => { try { return !!localStorage.getItem("accessToken"); } catch { return false; } };

/** Choix fait par l'utilisateur (menu du compte, page de connexion) : enregistré puis page rechargée. */
export async function choisirLangue(code) {
  if (!langueValide(code) || code === LANGUE) return;
  if (connecte()) {
    try { await apiClient.put("/auth/langue", { langue: code }); } catch { /* hors ligne : le choix reste sur ce navigateur */ }
  }
  ecrire(DRAPEAU_CHOIX, "1");
  changerLangue(code);
}

/** À la connexion : applique la langue du compte, ou enregistre celle choisie sur cet appareil. */
export function synchroniserLangue(u) {
  if (!u) return;
  const choisie = lire(DRAPEAU_CHOIX) === "1";
  if (choisie || !langueValide(u.langue)) {
    if (u.langue !== LANGUE && (choisie || LANGUE !== "fr")) apiClient.put("/auth/langue", { langue: LANGUE }).catch(() => {});
    ecrire(DRAPEAU_CHOIX, null);
    return;
  }
  if (u.langue !== LANGUE) {
    if (lire(DRAPEAU_APPLIQUEE) === u.langue) return; // évite une boucle si le stockage refuse
    ecrire(DRAPEAU_APPLIQUEE, u.langue);
    changerLangue(u.langue);
  }
}
