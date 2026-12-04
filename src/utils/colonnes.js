import { useCallback, useEffect, useState } from "react";
import apiClient from "../api/client";

// ============================================================
// ✅ Colonnes affichées des tableaux — réglage PAR UTILISATEUR
//  - enregistré sur son compte (retrouvé sur tous ses appareils) ;
//  - copie dans le navigateur pour un affichage immédiat (sans clignotement) ;
//  - stocké comme « colonnes MASQUÉES » : une colonne ajoutée plus tard s'affiche.
// ============================================================
let etat = { userId: null, map: {}, charge: null };
const abonnes = new Set();
const cleLocale = (uid) => `colonnesMasquees:${uid}`;
const notifier = () => abonnes.forEach((f) => f());
/** Même nettoyage que le serveur (clé de Map Mongo : pas de « . » ni « $ »). */
export const cleTableau = (id) => String(id || "").trim().slice(0, 100).replace(/[^a-zA-Z0-9_\-:/?=]/g, "_");

const lireLocal = (uid) => {
  try { return JSON.parse(localStorage.getItem(cleLocale(uid)) || "{}") || {}; } catch { return {}; }
};
const ecrireLocal = (uid, map) => {
  try { localStorage.setItem(cleLocale(uid), JSON.stringify(map)); } catch { /* stockage indisponible */ }
};

/** Charge le réglage de l'utilisateur (une seule fois par session). */
const charger = (uid) => {
  if (!uid) return;
  if (etat.userId !== uid) etat = { userId: uid, map: lireLocal(uid), charge: null };
  if (etat.charge) return;
  etat.charge = apiClient.get("/auth/colonnes")
    .then((r) => {
      if (etat.userId !== uid) return;
      etat.map = r.data?.data || {};
      ecrireLocal(uid, etat.map);
      notifier();
    })
    .catch(() => { /* hors ligne : la copie locale suffit */ });
};

/** Identifiant stable d'un tableau sans `tableId` : page + onglet + colonnes. */
export const idTableauAuto = (cles) => {
  const p = typeof window !== "undefined" ? window.location : { pathname: "", search: "" };
  const onglet = new URLSearchParams(p.search).get("onglet");
  const sig = cles.join("|");
  let h = 0;
  for (let i = 0; i < sig.length; i += 1) h = (h * 31 + sig.charCodeAt(i)) | 0;
  return `${p.pathname}${onglet ? `?onglet=${onglet}` : ""}_${(h >>> 0).toString(36)}`;
};

/**
 * Colonnes masquées d'un tableau pour l'utilisateur connecté.
 * @returns [masquees: string[], definir: (string[]) => void]
 */
export const useColonnesMasquees = (tableIdBrut, userId) => {
  const tableId = cleTableau(tableIdBrut);
  const [, forcer] = useState(0);
  useEffect(() => {
    const f = () => forcer((n) => n + 1);
    abonnes.add(f);
    charger(userId);
    return () => abonnes.delete(f);
  }, [userId]);

  const masquees = (userId && etat.userId === userId && etat.map[tableId]) || [];
  const definir = useCallback((liste) => {
    if (!userId || !tableId) return;
    const propre = [...new Set(liste)];
    const map = { ...etat.map };
    if (propre.length) map[tableId] = propre; else delete map[tableId];
    etat = { ...etat, userId, map };
    ecrireLocal(userId, map);
    notifier();
    apiClient.put("/auth/colonnes", { tableau: tableId, masquees: propre }).catch(() => { /* gardé localement */ });
  }, [tableId, userId]);

  return [masquees, definir];
};
