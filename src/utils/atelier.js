import { useFiltreMemoire } from "./filtresMemoire";
import { demander } from "./dialog";
// ✅ Helpers du module atelier (formatage, dates, période)

const pad = (n) => String(n).padStart(2, "0");
/** Montant en TND au millime. */
export const tnd = (v) =>
  v === null || v === undefined || v === ""
    ? "—"
    : `${Number(v).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} TND`;

export const dateFr = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

export const userName = (u) => (u ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.username : "—");

export const errMsg = (e) => e?.response?.data?.message || e?.message || "Erreur";

export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const isoMonth = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** Période (du 1er du mois à la fin du mois par défaut). */
// ✅ cle : la période choisie reste en mémoire (filtres conservés, cf. utils/filtresMemoire)
export const usePeriode = (cle) => {
  const now = new Date();
  const [range, setRange] = useFiltreMemoire(cle ? `periode:${cle}` : null, () => ({
    from: isoDay(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  }));
  return [range, setRange];
};

/** Demande un motif (annulation, réouverture) dans la boîte ConfirmDialog. Renvoie null si annulé. */
export const askMotif = async (question = "Motif (obligatoire) :") => {
  const m = await demander({ title: "Motif obligatoire", label: question.replace(/\s*:\s*$/, ""), required: true, variant: "warning" });
  return m && String(m).trim() ? String(m).trim() : null;
};

/** Libellé lisible d'une ligne de stock (article). */
export const articleLabel = (s) =>
  // Code-barres · référence · nom (la référence est ainsi visible et trouvable dans toutes les recherches d'articles)
  s ? [s.code, s.reference, ...(s.designation ? [s.designation] : [s.typeArticle?.nom, s.marque?.nom, s.modele?.nom, s.objet?.nom])].filter(Boolean).join(" · ") || s._id : "—";

/** Nom d'un article : désignation libre (produit de vente), sinon Type + Marque + Modèle. */
export const nomArticle = (s) =>
  s?.designation || [s?.typeArticle?.nom, s?.marque?.nom, s?.modele?.nom].filter(Boolean).join(" ") || s?.code || "Article";

