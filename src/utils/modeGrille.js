import { useState } from "react";

// ============================================================
// ✅ §3.1 Mode des grilles de saisie, mémorisé dans le navigateur (par type de grille)
//   simple : référence, désignation, quantité, prix (base du document), total
//   avance : + TVA, l'autre prix (HT/TTC), remise, frais
// ============================================================
const cle = (nom) => `safiteckGrilleMode:${nom}`;
export const useModeGrille = (nom, defaut = "avance") => {
  const [mode, setModeRaw] = useState(() => {
    try { return localStorage.getItem(cle(nom)) || defaut; } catch { return defaut; }
  });
  const setMode = (m) => {
    setModeRaw(m);
    try { localStorage.setItem(cle(nom), m); } catch { /* navigateur sans stockage : mode non mémorisé */ }
  };
  return [mode, setMode];
};
