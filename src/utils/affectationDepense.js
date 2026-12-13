// ✅ Affectation d'une dépense (miroir de safiplus_backend/src/utils/affectationDepense.js)
export const AFFECTATIONS = [
  { value: "ATELIER", label: "Atelier", icone: "🔧", aide: "Réparation : consommables, outillage, sous-traitance…" },
  { value: "COMMERCE", label: "Commerce", icone: "🛒", aide: "Vente d'articles : publicité, emballages, livraison, vitrine…" },
  { value: "COMMUNE", label: "Charges communes", icone: "🏠", aide: "Les deux activités : loyer, électricité, internet, salaires communs…" },
];
export const infoAffectation = (a) => AFFECTATIONS.find((x) => x.value === a) || null;

/** Affectation lue sur une dépense (anciennes dépenses = Atelier ; vente occasion = aucune). */
export const affectationDe = (d) => (d?.type === "OCCASION" ? null : infoAffectation(d?.affectation) ? d.affectation : "ATELIER");

/** La société a-t-elle les deux activités ? Sinon le choix est inutile (et masqué). */
export const choixAffectationUtile = (hasModule) => hasModule("atelier") && hasModule("commercial");

/** Affectation par défaut d'une nouvelle dépense. */
export const affectationParDefaut = (hasModule) => (hasModule("atelier") ? "ATELIER" : "COMMERCE");
