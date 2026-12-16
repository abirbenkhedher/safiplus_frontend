import { useEffect, useLayoutEffect, useRef } from "react";

// ============================================================
// ✅ Raccourcis clavier (réglés par boutique : Paramètres > Raccourcis clavier)
// Même liste côté serveur : safiplus_backend/src/utils/raccourcis.js
// Touche = modificateurs + touche : "F2", "Ctrl+Delete", "Alt+L", "+", "Escape" ("" = désactivé)
// ============================================================

export const SCOPES = {
  document: {
    titre: "Documents de vente (devis, bons, factures)",
    actif: true,
    actions: [
      ["enregistrer", "F1", "Enregistrer (brouillon)"],
      ["valider", "F2", "Valider / créer le document"],
      ["article", "F3", "Aller à la saisie d'article"],
      ["client", "F4", "Choisir le client"],
      ["ligneLibre", "F6", "Ajouter une ligne libre (service…)"],
      ["supprimerLigne", "Ctrl+Delete", "Supprimer la ligne en cours"],
    ],
  },
  achat: {
    titre: "Documents d'achat (factures, bons de commande, bons de livraison)",
    actif: true,
    actions: [
      ["enregistrer", "F1", "Enregistrer (brouillon)"],
      ["valider", "F2", "Valider / créer le document"],
      ["article", "F3", "Aller à la saisie d'article"],
      ["fournisseur", "F4", "Choisir le fournisseur"],
      ["ligneLibre", "F6", "Ajouter une ligne libre (service…)"],
      ["supprimerLigne", "Ctrl+Delete", "Supprimer la ligne en cours"],
    ],
  },
  piece: {
    titre: "Nouvelle pièce / ligne de stock (Atelier)",
    actif: true,
    actions: [
      ["enregistrer", "F1", "Enregistrer"],
      ["enregistrerNouveau", "F2", "Enregistrer et ajouter une autre"],
    ],
  },
  comptoir: {
    titre: "Vente comptoir (caisse)",
    actif: true,
    actions: [
      ["encaisser", "F2", "Encaisser"],
      ["article", "F3", "Recherche d'article / code-barres"],
      ["client", "F4", "Choisir le client"],
      ["modePaiement", "F6", "Changer de mode de paiement"],
      ["retour", "F7", "Retour / Échange"],
      ["supprimerLigne", "F8", "Supprimer la dernière ligne"],
      ["reimprimer", "F9", "Réimprimer le dernier ticket"],
      ["quantitePlus", "+", "Quantité +1 (dernière ligne)"],
      ["quantiteMoins", "-", "Quantité −1 (dernière ligne)"],
      ["annuler", "Escape", "Annuler / fermer"],
    ],
  },
  retour: {
    titre: "Fenêtre Retour / Échange (comptoir, ticket, facture)",
    actif: true,
    actions: [
      ["bon", "Alt+B", "Article rapporté : bon (remis en stock)"],
      ["defectueux", "Alt+D", "Article rapporté : défectueux (hors stock)"],
      ["articleRapporte", "F3", "Aller à l'article rapporté"],
      ["articleDonne", "F4", "Aller à l'article donné (échange)"],
      ["reglement", "F6", "Aller au règlement (mode de paiement / remboursement)"],
      ["valider", "F2", "Valider le retour / l'échange"],
    ],
  },
};

export const INTERDITES = new Set(["F5", "F11", "F12", "Ctrl+R", "Ctrl+W", "Ctrl+T", "Ctrl+N", "Ctrl+Tab", "Alt+F4", "Tab", "Shift+Tab", "Enter", "Backspace", "Space"]);

/** Raccourcis d'un écran : valeurs de la boutique, sinon valeurs par défaut. */
export const raccourcisDe = (params, scope) => ({
  ...Object.fromEntries(SCOPES[scope].actions.map(([id, def]) => [id, def])),
  ...(params?.raccourcis?.[scope] || {}),
});

const NOMS = {
  " ": "Space", Del: "Delete", Esc: "Escape", Left: "ArrowLeft", Right: "ArrowRight", Up: "ArrowUp", Down: "ArrowDown",
};

/** Touche normalisée d'un événement clavier ("" pour une touche de modification seule). */
export const toucheDe = (e) => {
  let k = NOMS[e.key] || e.key;
  if (["Control", "Alt", "Shift", "Meta", "AltGraph", "CapsLock", "Dead", "Unidentified"].includes(k)) return "";
  if (k.length === 1) k = k.toUpperCase();
  // Pavé numérique : « + » / « - » quel que soit le clavier
  if (e.code === "NumpadAdd") k = "+";
  if (e.code === "NumpadSubtract") k = "-";
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push("Ctrl");
  if (e.altKey) mods.push("Alt");
  // Maj : ignorée pour un caractère (« + » demande Maj sur certains claviers)
  if (e.shiftKey && k.length > 1) mods.push("Shift");
  return [...mods, k].join("+");
};

const LIBELLES = {
  Delete: "Suppr", Insert: "Inser", Escape: "Échap", Enter: "Entrée", Backspace: "Retour arr.", Space: "Espace",
  Home: "Début", End: "Fin", PageUp: "Page ↑", PageDown: "Page ↓",
  ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Ctrl: "Ctrl", Alt: "Alt", Shift: "Maj",
};
/** Libellé affiché : "Ctrl+Delete" → "Ctrl + Suppr". */
export const libelleTouche = (t) => (t ? String(t).split("+").filter(Boolean).map((p) => LIBELLES[p] || p).join(" + ") || "+" : "—");

/** true si une fenêtre (modale, pavé numérique…) est ouverte par-dessus l'écran. */
export const fenetreOuverte = () => !!document.querySelector('.modal.show, [role="dialog"][aria-modal="true"]');

/** Erreur de saisie d'une touche (même règles que le serveur), sinon null. */
export const erreurTouche = (t) => {
  if (!t) return null;
  if (INTERDITES.has(t)) return `« ${libelleTouche(t)} » est réservée (navigateur ou saisie)`;
  if (/^(Shift\+)?[A-Z0-9]$/.test(t)) return `« ${t} » seule gênerait la saisie : ajoutez Ctrl ou Alt`;
  return null;
};

const estChampTexte = (el) => {
  if (!el) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  return el.tagName === "INPUT" && !["checkbox", "radio", "button", "submit", "range", "color"].includes(el.type);
};

/**
 * Active des raccourcis tant que l'écran est affiché.
 * touches   : { action: "F2", ... } (raccourcisDe)
 * handlers  : { action: () => {} } (actions sans handler ignorées)
 * Les touches F, Ctrl et Alt marchent partout ; un caractère seul (+, -…) seulement
 * hors d'un champ de saisie ou dans un champ vide (sinon il s'écrit normalement).
 */
export const useRaccourcis = (touches, handlers, actif = true) => {
  const ref = useRef({ touches, handlers });
  // Toujours les touches et actions de l'affichage le plus récent
  useLayoutEffect(() => { ref.current = { touches, handlers }; });
  useEffect(() => {
    if (!actif) return undefined;
    const onKey = (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      const t = toucheDe(e);
      if (!t) return;
      const { touches: tc, handlers: h } = ref.current;
      const action = Object.keys(tc || {}).find((a) => tc[a] === t && h[a]);
      if (!action) return;
      const simple = t.length === 1;
      if (simple && estChampTexte(document.activeElement) && document.activeElement.value) return;
      // Une action peut renvoyer false : « pas pour moi » (ex. Échap laissé à une fenêtre ouverte)
      if (h[action](e) === false) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // Phase de capture : avant les champs (et avant l'aide F1 du navigateur)
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [actif]);
};
