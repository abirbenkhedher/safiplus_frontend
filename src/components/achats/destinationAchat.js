// ============================================================
// ✅ DESTINATION DES ACHATS (2026-12-28) : à quoi sert ce qu'on achète.
//   Article : usage du stock — vente (produit vendu tel quel), reparation (pièce de
//   l'atelier), mixte (les deux), occasion (appareil d'occasion : acheté un par un,
//   jamais dans une facture d'achat).
//   Document d'achat : destination facultative ('' = non précisée) qui filtre la saisie.
// ============================================================
export const DESTINATIONS = [
  ["", "Non précisée"],
  ["vente", "Produits de vente"],
  ["reparation", "Pièces atelier"],
  ["mixte", "Vente et atelier"],
];
export const libelleDestination = (d) => (DESTINATIONS.find(([k]) => k === (d || ""))?.[1]) || "Non précisée";

/** Badge court d'un article selon son usage. */
export const BADGES_USAGE = {
  vente: { court: "Vente", couleur: "#2563eb", fond: "rgba(37,99,235,.1)" },
  reparation: { court: "Atelier", couleur: "#b45309", fond: "rgba(180,83,9,.1)" },
  mixte: { court: "Mixte", couleur: "#7c3aed", fond: "rgba(124,58,237,.1)" },
};
export const usageDe = (a) => a?.usage || "reparation";

/** L'article correspond-il au filtre ? (tout / vente / reparation ; mixte passe partout) */
export const correspondFiltre = (usage, filtre) => {
  const u = usage || "reparation";
  if (u === "occasion") return false;
  if (!filtre || filtre === "tout" || filtre === "mixte") return true;
  return u === filtre || u === "mixte";
};

/** Usage proposé à la création rapide d'un article. */
export const usageCreation = (filtre, espaceActif) => {
  if (filtre === "vente" || filtre === "reparation" || filtre === "mixte") return filtre;
  return espaceActif === "commerce" ? "vente" : "reparation";
};

/**
 * Totaux d'achat HT par usage des articles (lignes libres : « autres »).
 * @param {Array} factures documents avec lignes { stock, coutHT | montantHT }
 * @param {Map} usages id article → usage
 */
export const totauxParUsage = (factures, usages) => {
  const t = { vente: 0, reparation: 0, mixte: 0, autres: 0 };
  for (const f of factures || []) {
    for (const l of f.lignes || []) {
      const id = l.stock?._id || l.stock;
      const u = id ? (usages.get(String(id)) || "reparation") : "autres";
      const k = t[u] === undefined ? "autres" : u;
      t[k] += Number(l.coutHT ?? l.montantHT ?? 0) || 0;
    }
  }
  Object.keys(t).forEach((k) => { t[k] = Math.round(t[k] * 1000) / 1000; });
  return t;
};

/** Destination effective d'un document : celle choisie, sinon déduite de ses lignes. */
export const destinationEffective = (doc, usages) => {
  if (doc?.destination) return doc.destination;
  const us = new Set((doc?.lignes || []).filter((l) => l.stock).map((l) => usages.get(String(l.stock?._id || l.stock)) || "reparation"));
  if (us.size === 1) return [...us][0] === "occasion" ? "" : [...us][0];
  return us.size ? "mixte" : "";
};
