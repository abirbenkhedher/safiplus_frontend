import { scoreRecherche, estExact } from "./recherche";

// ============================================================
// ✅ §3.2 / §3.4 IMPORT DE LIGNES (copier-coller Excel, fichier XLSX / CSV)
//   - lecture : lignes séparées par retour à la ligne, cellules par tabulation (Excel) ou « ; »
//   - nombres : « 3,000 », « 1.200 », « 1 200,50 », « 1.200,50 » → valeur numérique
//   - colonnes : référence, désignation, quantité, prix unitaire, montant de ligne, TVA, remise
//     (devinées depuis l'en-tête ou les valeurs, modifiables, mémorisées par fournisseur)
//   - calcul : prix unitaire = montant ÷ quantité si le prix manque (quantité > 0) ;
//     écart signalé si quantité × prix ≠ montant
//   - articles : référence / code-barres exact, sinon désignation (même règle que la recherche) ;
//     plusieurs candidats au même score = ambigu (jamais de choix arbitraire)
// ============================================================
export const ROLES = [
  ["ignorer", "Ignorer"], ["reference", "Référence / code"], ["designation", "Désignation"], ["quantite", "Quantité"],
  ["prix", "Prix unitaire"], ["montant", "Montant de ligne"], ["tva", "TVA %"], ["remise", "Remise %"],
];

/** Texte collé → tableau de lignes de cellules (lignes vides retirées). */
export const lireTableau = (texte) => {
  const lignes = String(texte || "").replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const sep = lignes.some((l) => l.includes("\t")) ? "\t" : lignes.some((l) => l.includes(";")) ? ";" : "\t";
  return lignes.map((l) => l.split(sep).map((c) => c.trim()));
};

/** « 3,000 » → 3 ; « 1.200,50 » → 1200.5 ; « 1 200 » → 1200 ; « 1.200 » → 1.2 (point = décimale si seul). null si pas un nombre. */
export const lireNombre = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = String(v ?? "").trim().replace(/[\s\u00a0]/g, "").replace(/(dt|tnd|%)$/i, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) {
    // le dernier séparateur est la décimale
    s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (s.includes(",")) s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
};

const NOMS = {
  reference: /^(ref|réf|reference|référence|code|code ?barre|ean|article)\b/i,
  designation: /(désignation|designation|libell|article|produit|description|nom)/i,
  quantite: /^(q|qt|qte|qté|quantit|nb|nombre)/i,
  prix: /(p\.?u|prix|tarif)/i,
  montant: /(montant|total|valeur)/i,
  tva: /tva/i,
  remise: /(remise|rem\.?|disc)/i,
};

/** En-tête probable : aucune cellule numérique et au moins un nom de colonne reconnu. */
export const aUnEntete = (rows) => !!rows[0]
  && rows[0].every((c) => lireNombre(c) === null)
  && rows[0].some((c) => Object.values(NOMS).some((re) => re.test(c)));

/** Rôles devinés pour chaque colonne (depuis l'en-tête, sinon depuis les valeurs). */
export const devinerColonnes = (rows) => {
  const n = Math.max(0, ...rows.map((r) => r.length));
  const entete = aUnEntete(rows);
  const donnees = entete ? rows.slice(1) : rows;
  const roles = new Array(n).fill("ignorer");
  const pris = new Set();
  const poser = (i, r) => { if (roles[i] === "ignorer" && !pris.has(r)) { roles[i] = r; pris.add(r); } };
  if (entete) {
    rows[0].forEach((c, i) => {
      for (const r of ["tva", "remise", "quantite", "montant", "prix", "reference", "designation"]) if (NOMS[r].test(c)) { poser(i, r); break; }
    });
  }
  // Valeurs : texte → désignation ; nombres → quantité (entiers), puis prix / montant
  const estNum = (i) => donnees.length && donnees.every((r) => r[i] === undefined || r[i] === "" || lireNombre(r[i]) !== null);
  for (let i = 0; i < n; i++) if (roles[i] === "ignorer" && !estNum(i)) { poser(i, "designation"); }
  const nums = [...Array(n).keys()].filter((i) => roles[i] === "ignorer" && estNum(i));
  const entiers = nums.filter((i) => donnees.every((r) => Number.isInteger(lireNombre(r[i]) ?? 0)));
  if (entiers.length) poser(entiers[0], "quantite"); else if (nums.length) poser(nums[0], "quantite");
  for (const i of nums) if (roles[i] === "ignorer") { if (!pris.has("prix")) poser(i, "prix"); else if (!pris.has("montant")) poser(i, "montant"); }
  return { entete, roles };
};

const m3 = (x) => Math.round(x * 1000) / 1000;

/** Meilleure(s) correspondance(s) d'une ligne dans les articles. */
export const correspondances = (reference, designation, articles) => {
  if (reference) {
    const exact = articles.filter((a) => estExact({ code: a.code || "", reference: a.reference || "" }, reference));
    if (exact.length) return { statut: exact.length === 1 ? "ok" : "ambigu", candidats: exact };
  }
  const terme = designation || reference;
  if (!terme) return { statut: "inconnu", candidats: [] };
  const notes = articles.map((a) => ({ a, s: scoreRecherche({ code: a.code || "", reference: a.reference || "", texte: a.designation || a.libelle || "" }, terme) }))
    .filter((x) => x.s >= 2).sort((x, y) => y.s - x.s);
  if (!notes.length) return { statut: "inconnu", candidats: [] };
  const top = notes.filter((x) => x.s === notes[0].s).map((x) => x.a);
  return { statut: top.length === 1 ? "ok" : "ambigu", candidats: top.slice(0, 8) };
};

/**
 * Lignes d'import : rows (sans en-tête) + rôles → lignes calculées.
 * { source, reference, designation, quantite, prix, montant, tva, remise, ecartLigne, erreur, statut, candidats }
 */
export const construireLignes = (rows, roles, articles = []) => rows.map((r, idx) => {
  const val = (role) => { const i = roles.indexOf(role); return i >= 0 ? r[i] : undefined; };
  const reference = String(val("reference") ?? "").trim();
  const designation = String(val("designation") ?? "").trim();
  const quantite = lireNombre(val("quantite"));
  let prix = lireNombre(val("prix"));
  const montant = lireNombre(val("montant"));
  let erreur = "";
  if (!(quantite > 0)) erreur = "Quantité manquante ou nulle";
  else if (prix === null && montant !== null) prix = montant / quantite; // ✅ PU = montant ÷ quantité (précision gardée)
  else if (prix === null) erreur = "Prix unitaire ou montant manquant";
  const ecartLigne = quantite > 0 && prix !== null && montant !== null ? m3(quantite * prix - montant) : 0;
  const c = correspondances(reference, designation, articles);
  return {
    id: idx, source: r.join(" | "), reference, designation, quantite: quantite ?? 0,
    prix: prix ?? 0, montant: montant ?? (quantite > 0 && prix !== null ? m3(quantite * prix) : 0),
    tva: lireNombre(val("tva")), remise: lireNombre(val("remise")),
    ecartLigne: Math.abs(ecartLigne) >= 0.001 ? ecartLigne : 0, erreur,
    statut: c.statut, candidats: c.candidats,
  };
});

/** Total des lignes (au millime). */
export const totalLignes = (lignes) => m3(lignes.reduce((s, l) => s + (l.exclue ? 0 : Number(l.quantite) * Number(l.prix)), 0));
