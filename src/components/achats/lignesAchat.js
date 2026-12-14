// ============================================================
// ✅ Lignes des documents d'achat (facture, bon de commande, bon de livraison) :
// mêmes calculs que le serveur (modèle Depense) et même présentation que les ventes.
// Une ligne : { stock, libre, designation, quantite, prixUnitaire, prixSaisis (HT|TTC),
//   tauxTVA, remiseType, remise, remisePct, fraisImputables, stockEntre, receptionLigne }
// prixUnitaire est le prix TAPÉ, en HT ou en TTC selon prixSaisis.
// ============================================================
export const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

/** Ligne laissée vide (ni article ni désignation) : ignorée à l'enregistrement. */
export const ligneAchatVide = (l) => !l.stock && !String(l.designation || "").trim();

const taux = (l) => Number(l.tauxTVA) || 0;
export const puHT = (l) => {
  if (l.prixUnitaire === "" || l.prixUnitaire === null || l.prixUnitaire === undefined) return "";
  return l.prixSaisis === "TTC" ? r3(Number(l.prixUnitaire) / (1 + taux(l) / 100)) : Number(l.prixUnitaire);
};
export const puTTC = (l) => {
  if (l.prixUnitaire === "" || l.prixUnitaire === null || l.prixUnitaire === undefined) return "";
  return l.prixSaisis === "TTC" ? Number(l.prixUnitaire) : r3(Number(l.prixUnitaire) * (1 + taux(l) / 100));
};

/** HT net de la ligne (millimes) : HT brut − remise de ligne (% ou montant HT). */
export const netHTM = (l) => {
  const brut = Math.round(Number(l.prixUnitaire || 0) * 1000 * Number(l.quantite || 0));
  const brutHT = l.prixSaisis === "TTC" ? Math.round(brut / (1 + taux(l) / 100)) : brut;
  const rem = l.remiseType === "pct" ? Math.round((brutHT * (Number(l.remisePct) || 0)) / 100) : Math.round(Number(l.remise || 0) * 1000);
  return Math.max(0, brutHT - rem);
};

/** Une ligne (avant remise globale) : HT (+ frais), TVA, TTC. */
export const calcLigneAchat = (l) => {
  const ht = netHTM(l);
  const tva = Math.round((ht * taux(l)) / 100);
  const frais = Math.round(Number(l.fraisImputables || 0) * 1000);
  return { ht: (ht + frais) / 1000, tva: tva / 1000, ttc: (ht + tva + frais) / 1000 };
};

/** Totaux du document : remise globale répartie au prorata (comme le serveur), timbre au net. */
export const calcDocAchat = (lignes, remiseType, remiseValeur, timbre = 0) => {
  const nets = lignes.map(netHTM);
  const somme = nets.reduce((s, n) => s + n, 0);
  const v = Number(remiseValeur) || 0;
  const G = remiseType === "montant" ? Math.min(Math.round(v * 1000), somme) : Math.round((somme * Math.min(100, v)) / 100);
  const parts = nets.map((n) => (somme > 0 ? Math.floor((G * n) / somme) : 0));
  let reste = G - parts.reduce((s, p) => s + p, 0);
  const ordre = nets.map((n, i) => i).sort((a, b) => nets[b] - nets[a]);
  for (let k = 0; reste > 0 && ordre.length; k = (k + 1) % ordre.length) { parts[ordre[k]] += 1; reste -= 1; }
  let ht = 0; let tva = 0; let frais = 0;
  lignes.forEach((l, i) => {
    const h = nets[i] - parts[i];
    ht += h; tva += Math.round((h * taux(l)) / 100); frais += Math.round(Number(l.fraisImputables || 0) * 1000);
  });
  const ttc = ht + tva + frais;
  const t = Math.round((Number(timbre) || 0) * 1000);
  return { avantRemise: somme / 1000, remise: G / 1000, ht: (ht + frais) / 1000, tva: tva / 1000, ttc: ttc / 1000, timbre: t / 1000, net: (ttc + t) / 1000 };
};

/** « Prix saisis » changé (TTC ↔ HT) : chaque prix est converti dans la nouvelle base. */
export const changerBase = (lignes, base) => lignes.map((l) => {
  if (l.prixSaisis === base || l.prixUnitaire === "" || l.prixUnitaire === null || l.prixUnitaire === undefined) return { ...l, prixSaisis: base };
  return { ...l, prixUnitaire: base === "TTC" ? puTTC(l) : puHT(l), prixSaisis: base };
});

/** Nouvelle ligne : article du stock (défaut) ou ligne libre. */
export const ligneAchatNeuve = (base, tvaDefaut, type = "article") => ({
  stock: "", libre: type === "libre", designation: "", quantite: 1, prixUnitaire: "", prixSaisis: base, tauxTVA: tvaDefaut,
  remiseType: "montant", remise: 0, remisePct: 0, fraisImputables: 0,
});

/** Modes de paiement d'un document d'achat ; « À crédit » = payé plus tard (dette fournisseur). */
export const MODES_ACHAT = [["ESPECES", "Espèces"], ["CHEQUE", "Chèque"], ["TRAITE", "Traite"], ["VIREMENT", "Virement"], ["CARTE", "Carte"], ["CREDIT", "À crédit (payer plus tard)"]];
export const STATUTS_ACHAT = { brouillon: ["gray", "Brouillon"], validee: ["success", "Finalisée"], annulee: ["danger", "Annulée"] };

/** Dû / payé / reste d'une facture d'achat finalisée (mêmes règles que le serveur). */
export const paiementAchat = (d) => {
  if (d?.statut !== "validee") return null;
  const du = r3(Number(d.montant) - Number(d.montantAvoirs || 0));
  const regle = d.paiementDiffere ? r3(Number(d.montantRegle || 0)) : r3(Number(d.montant));
  const reste = r3(du - regle);
  return { du, regle, reste, aCredit: !!d.paiementDiffere, etat: reste <= 0 ? "paye" : regle > 0 ? "partiel" : "non_paye" };
};
