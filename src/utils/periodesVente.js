import { isoDay } from "./atelier";

// ✅ Cahier V1.9 §1 : périodes de la colonne « Quantité vendue » (liste des articles).
//    Les périodes nommées sont recalculées à chaque affichage : « Année en cours » va
//    toujours du 1er janvier à aujourd'hui inclus et change seule au 1er janvier.

export const PERIODES_VENTE = [
  { v: "annee", l: "Année en cours" },
  { v: "annee_prec", l: "Année précédente" },
  { v: "s1", l: "1er semestre" },
  { v: "s2", l: "2e semestre" },
  { v: "t1", l: "1er trimestre" },
  { v: "t2", l: "2e trimestre" },
  { v: "t3", l: "3e trimestre" },
  { v: "t4", l: "4e trimestre" },
  { v: "mois", l: "Mois en cours" },
  { v: "mois_prec", l: "Mois précédent" },
  { v: "libre", l: "Dates libres" },
];

/** { from, to } (AAAA-MM-JJ) d'une période nommée ; semestres / trimestres de l'année en cours. */
export const bornesPeriodeVente = (mode, libre = {}, now = new Date()) => {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = (a, mo, j) => isoDay(new Date(a, mo, j));
  const fin = (a, mo) => d(a, mo + 1, 0); // dernier jour du mois mo
  switch (mode) {
    case "annee_prec": return { from: d(y - 1, 0, 1), to: d(y - 1, 11, 31) };
    case "s1": return { from: d(y, 0, 1), to: fin(y, 5) };
    case "s2": return { from: d(y, 6, 1), to: fin(y, 11) };
    case "t1": case "t2": case "t3": case "t4": {
      const t = Number(mode[1]) - 1;
      return { from: d(y, t * 3, 1), to: fin(y, t * 3 + 2) };
    }
    case "mois": return { from: d(y, m, 1), to: isoDay(now) };
    case "mois_prec": return { from: d(y, m - 1, 1), to: fin(y, m - 1) };
    case "libre": return { from: libre.from || d(y, 0, 1), to: libre.to || isoDay(now) };
    default: return { from: d(y, 0, 1), to: isoDay(now) }; // année en cours, jusqu'à aujourd'hui inclus
  }
};

/** Libellé de la période, avec l'année pour les semestres / trimestres. */
export const libellePeriodeVente = (mode, now = new Date()) => {
  const p = PERIODES_VENTE.find((x) => x.v === mode) || PERIODES_VENTE[0];
  return /^[st]\d$/.test(mode) ? `${p.l} ${now.getFullYear()}` : p.l;
};

export const dateCourte = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
