import { useEffect, useState, useCallback } from "react";
import { FaPlus, FaCalculator, FaCheck, FaBan, FaEdit, FaMoneyBillWave, FaCheckCircle, FaHourglassHalf, FaWallet, FaCoins, FaStop, FaGift, FaTrash, FaCalendarAlt } from "react-icons/fa";
import {
  getSoldes, getCommissions, calculerCommissions, validerCommissions,
  getHistoriqueRemuneration, modifierCommission, changerMoisCommission, supprimerCommission, annulerCommission, supprimerEcriture, getRegles, getChevauchementsRegles, createRegle, updateRegle, deleteRegle,
  getContrats, createContrat, terminerContrat, getEcritures, createEcriture, annulerEcriture,
  getPaiementsReparateurs, createPaiementReparateur, annulerPaiementReparateur,
} from "../../api/atelier";
import { getCategories } from "../../api/categories";
import { getFamilles } from "../../api/familles";
import { getTypeArticles } from "../../api/typeArticles";
import { getPannes } from "../../api/pannes";
import { useAuth } from "../../context/AuthContext";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { ArticleSelect, ReparateurSelect } from "../../components/atelier/pickers";
import { useArticles, useReparateurs } from "../../hooks/useAtelierRefs";
import { Page, PageHeader, Alert, Table, FormModal, Field, StatutBadge, PeriodeFilter, Kpi, Tabs, IconBtn } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, userName, errMsg, askMotif, isoDay, articleLabel } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";
import PrimeBeneficeModal from "../../components/atelier/PrimeBeneficeModal";
import MultiSelect from "../../components/common/MultiSelect";
import { getCatalogueArbre } from "../../api/catalogue";

const TABS = [
  ["soldes", "Soldes"], ["commissions", "Commissions"], ["regles", "Règles"],
  ["contrats", "Contrats"], ["ecritures", "Primes / ajustements"], ["paiements", "Avances & paiements"],
  ["historique", "Historique"],
];
// ✅ Historique : statuts (calculée, validée, payée, annulée) et mois
const STATUTS_HISTO = {
  calculee: ["warning", "Calculée"], validee: ["primary", "Validée"], payee: ["success", "Payée"],
  annulee: ["gray", "Annulée"], annulation: ["danger", "Annulation"],
};
const NOMS_MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const moisLisible = (m) => (m ? `${NOMS_MOIS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : "—");
const moisCourant = () => new Date().toISOString().slice(0, 7);
const bornesMois = (m) => {
  const [y, mo] = m.split("-").map(Number);
  const fin = new Date(Date.UTC(y, mo, 0)).toISOString().slice(0, 10);
  return { from: `${m}-01`, to: fin };
};
const CALC = {
  pourcentage: "Pourcentage", fixe_unite: "Montant fixe par article vendu / pièce posée", fixe_vente: "Montant fixe par vente",
  forfait_intervention: "Montant fixe par intervention", palier: "Barème (paliers)", prime_fixe: "Prime fixe par mois",
};
// ✅ Commun Atelier & Commerce : activité, bénéficiaires, bases générales
const ACTIVITES = { ATELIER: "Atelier uniquement", COMMERCE: "Commerce uniquement", MIXTE: "Atelier et Commerce" };
const activitesDe = (v) => (v === "MIXTE" ? ["ATELIER", "COMMERCE"] : [v || "ATELIER"]);
const choixActivite = (a) => (a?.length === 2 ? "MIXTE" : a?.[0] || "ATELIER");
const ATTRIBUTIONS = {
  auteur: "Chacun selon ses propres opérations (commercial : ses ventes ; technicien : ses interventions)",
  caissier: "Chaque caissier selon les ventes enregistrées à son nom",
  designes: "Les personnes choisies, chacune sur tout le périmètre",
  equipe: "Une équipe : une seule commission partagée",
};
const BASES_GENERALES = ["ca", "ca_cloture", "marge_brute", "marge_brute_cloture"];
const BASES_COMMERCE = ["ca", "ca_cloture", "marge_brute", "marge_brute_cloture", "benefice_net_periode", "benefice_net"];
/** Règle calculée par le moteur historique de l'Atelier (par réparation) ? */
const estClassique = (f) => choixActivite(f.activites) === "ATELIER" && (f.attribution || "auteur") === "auteur"
  && !["fixe_vente", "prime_fixe"].includes(f.typeCalcul) && !BASES_GENERALES.includes(f.base) && (f.operations || "reglees") === "reglees";
// ✅ Deux bases « bénéfice » : net (réparations réalisées = sorties réparées dans le mois) et net clôturé
//    (réparations clôturées dans le mois : réalisées, livrées, entièrement payées).
//    « benefice_net » garde son nom historique : il a toujours été calculé sur le clôturé.
const BASES = {
  prix_vente: "Prix du dossier (TTC)", main_oeuvre: "Main-d'œuvre", marge: "Marge", cout_achat: "Coût d'achat",
  benefice_net_periode: "Bénéfice net du mois", benefice_net: "Bénéfice net clôturé du mois",
  ca: "Chiffre d'affaires réalisé", ca_cloture: "Chiffre d'affaires clôturé (intégralement réglé)",
  marge_brute: "Marge brute (CA HT − coût des articles / pièces)", marge_brute_cloture: "Marge brute clôturée",
};
const BASES_BENEFICE = ["benefice_net", "benefice_net_periode"];
const estBenef = (b) => BASES_BENEFICE.includes(b);
// ✅ Cibles possibles d'une règle « bénéfice net » : générale ou familles / catégories
const CIBLES_BENEFICE = ["", "liste"];
// ✅ Bénéfice : sur quel bénéfice et comment le répartir
const REPARTITIONS = {
  propre: "Chacun sur son propre bénéfice",
  chacun: "Bénéfice de toutes les familles / catégories choisies — le taux pour chaque réparateur",
  partage: "Bénéfice de toutes les familles / catégories choisies — le taux partagé entre les réparateurs",
};
const CLES = { prorata_marge: "Au prorata de la marge apportée", prorata_nb: "Au prorata du nombre de réparations", egal: "À parts égales" };
const MODES = { salaire: "Salaire fixe", commission: "Commission", mixte: "Mixte (salaire + commission)" };

// ✅ Aide de la cible d'une règle (du plus large au plus précis)
const CIBLE_AIDE = {
  "": "S'applique à toutes les pièces consommées, sauf si une règle plus précise existe. Avec la base « Main-d'œuvre » : une fois par réparation.",
  typeArticle: "Toute une famille de pièces, toutes marques et tous modèles confondus (ex. tous les afficheurs).",
  article: "Une seule référence du stock (ex. l'afficheur Samsung A12) : plus précis que le type d'article.",
  liste: "Une ou plusieurs familles / catégories (ex. GSM + Tablette). Bénéfice et interventions : famille / catégorie de la réparation ; pièces : catégorie de la pièce.",
  panne: "Commission sur l'intervention elle-même (main-d'œuvre), pas sur les pièces.",
};

// ✅ EXEMPLE DE CALCUL dans le formulaire de règle : l'admin voit tout de suite
//    combien touche le réparateur sur un dossier type (valeurs d'exemple modifiables).
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const lirePaliers = (txt) => (txt || "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
  const [plage, val = ""] = s.split(":").map((x) => x.trim());
  const [de, a] = (plage || "").split("-").map((x) => x.trim());
  const pc = val.endsWith("%");
  return { de: Number(de), a: a ? Number(a) : null, taux: pc ? Number(val.slice(0, -1)) : null, montant: pc ? null : Number(val) };
});
const ExempleCalcul = ({ f }) => {
  const [ex, setEx] = useState({ prix: 250, cout: 120, rang: 12, benef: 10000, nb: 3, base: 20000, qte: 40 });
  const n = (k) => Number(ex[k]) || 0;
  const champ = (k, label, step = "0.001") => (
    <label className="d-inline-flex align-items-center gap-1 me-3 mb-1" style={{ fontSize: 13 }}>
      {label}
      <input type="number" step={step} min="0" className="form-control-modern" style={{ width: 100, padding: "2px 6px" }}
        value={ex[k]} onChange={(e) => setEx({ ...ex, [k]: e.target.value })} />
    </label>
  );
  const taux = Number(f.taux) || 0;
  const fixe = Number(f.montantFixe) || 0;
  const bases = { prix_vente: n("prix"), cout_achat: n("cout"), marge: n("prix") - n("cout"), main_oeuvre: Math.max(0, n("prix") - n("cout")) };
  const nomBase = { prix_vente: "du prix du dossier", cout_achat: "du coût des pièces", marge: "de la marge", main_oeuvre: "de la main-d'œuvre" };
  let entrees = null; let lignes = [];
  const generale = !estClassique({ ...f, activites: activitesDe(f.activite || choixActivite(f.activites)) });
  const nbBenef = Math.max(1, (f.beneficiaires || []).length);
  const pour = f.attribution === "equipe" ? ` à partager entre les ${nbBenef} membres de l'équipe` : f.attribution === "designes" ? ` pour chacune des ${nbBenef} personnes choisies` : f.attribution === "caissier" ? " pour chaque caissier, sur ses ventes" : " pour chacun, sur ses propres opérations";

  if (generale && f.typeCalcul === "pourcentage") {
    // ✅ Exemples du cahier : 1 % de 20 000 DT = 200 DT ; 5 % de 4 000 DT de marge = 200 DT…
    entrees = <>{champ("base", `${BASES[f.base] || "Base"} éligible du mois (DT)`)}</>;
    const b = Math.max(0, n("base"));
    lignes = [`${taux} % × ${tnd(b)} = ${tnd(r3((b * taux) / 100))}${pour}`];
    if (estBenef(f.base)) lignes.push(`Bénéfice final = ${tnd(b)} − ${tnd(r3((b * taux) / 100))} = ${tnd(r3(b - (b * taux) / 100))}`);
  } else if (generale && ["fixe_unite", "fixe_vente", "forfait_intervention"].includes(f.typeCalcul)) {
    const quoi = { fixe_unite: "articles vendus", fixe_vente: "ventes", forfait_intervention: "interventions" }[f.typeCalcul];
    entrees = <>{champ("qte", `Nombre d'${quoi} éligibles`, "1")}</>;
    lignes = [`${Math.round(n("qte"))} × ${tnd(fixe)} = ${tnd(r3(Math.round(n("qte")) * fixe))}${pour}`];
  } else if (f.typeCalcul === "prime_fixe") {
    lignes = [`${tnd(fixe)} chaque mois${f.attribution === "equipe" ? `, partagés entre les ${nbBenef} membres` : ` pour chacun des ${nbBenef} bénéficiaire(s)`}`];
  } else if (estBenef(f.base) && f.typeCalcul === "pourcentage") {
    const mode = f.repartitionBenefice || "propre";
    entrees = <>{champ("benef", mode === "propre" ? "Son bénéfice du mois (DT)" : "Bénéfice de la famille (DT)")}{mode !== "propre" && champ("nb", "Réparateurs", "1")}</>;
    const b = Math.max(0, n("benef"));
    const nb = Math.max(1, Math.round(n("nb")));
    if (mode === "propre") lignes = [`${taux} % × ${tnd(b)} = ${tnd(r3((b * taux) / 100))} pour ce réparateur`];
    else if (mode === "chacun") lignes = [`${taux} % × ${tnd(b)} = ${tnd(r3((b * taux) / 100))} pour CHACUN des ${nb} réparateurs`, `Total payé : ${tnd(r3((b * taux * nb) / 100))}`];
    else {
      const pot = r3((b * taux) / 100);
      lignes = [`${taux} % × ${tnd(b)} = ${tnd(pot)} à partager entre ${nb} réparateurs`,
        (f.cleRepartition || "prorata_marge") === "egal" ? `À parts égales : ${tnd(r3(pot / nb))} chacun`
          : `${CLES[f.cleRepartition || "prorata_marge"]} : celui qui a fait plus touche plus (à parts égales ce serait ${tnd(r3(pot / nb))})`];
    }
  } else if (f.typeCalcul === "pourcentage") {
    entrees = <>{champ("prix", "Prix du dossier TTC")}{champ("cout", "Coût des pièces TTC")}</>;
    const base = bases[f.base] ?? 0;
    lignes = [`${taux} % ${nomBase[f.base] || ""} (${tnd(base)}) = ${tnd(r3((base * taux) / 100))}`];
  } else if (f.typeCalcul === "fixe_unite") {
    lignes = [`${tnd(fixe)} par pièce posée : 1 pièce = ${tnd(fixe)} · 3 pièces = ${tnd(r3(fixe * 3))}`];
  } else if (f.typeCalcul === "forfait_intervention") {
    lignes = [`${tnd(fixe)} par réparation${f.panne ? ` « ${f.panne} »` : ""}, quel que soit le prix du dossier`];
  } else if (f.typeCalcul === "palier") {
    entrees = <>{champ("rang", "N-ième du mois", "1")}{f.paliersTxt?.includes("%") && <>{champ("prix", "Prix du dossier TTC")}{champ("cout", "Coût des pièces TTC")}</>}</>;
    const rang = Math.round(n("rang"));
    const p = lirePaliers(f.paliersTxt).find((x) => rang >= x.de && (x.a === null || rang <= x.a));
    if (!p) lignes = [`La ${rang}e unité du mois n'est dans aucun palier : 0 DT`];
    else if (p.montant !== null && !Number.isNaN(p.montant)) lignes = [`La ${rang}e unité du mois (palier ${p.de}–${p.a ?? "∞"}) rapporte ${tnd(p.montant)}`];
    else {
      const base = bases[f.base] ?? 0;
      lignes = [`La ${rang}e unité du mois (palier ${p.de}–${p.a ?? "∞"}) : ${p.taux} % de ${tnd(base)} = ${tnd(r3((base * p.taux) / 100))}`];
    }
  }
  if (!lignes.length) return null;
  return (
    <div className="col-12">
      <div className="at-alert at-alert-success mb-0">
        <div style={{ width: "100%" }}>
          <div className="mb-1"><b>Exemple de calcul</b></div>
          {entrees && <div className="d-flex flex-wrap align-items-center">{entrees}</div>}
          {lignes.map((l) => <div key={l} style={{ fontWeight: 600 }}>➜ {l}</div>)}
          {!estBenef(f.base) && !generale && <div className="at-muted" style={{ fontSize: 12 }}>Réparation partagée entre deux réparateurs : chacun touche ce montant × sa part (%).</div>}
        </div>
      </div>
    </div>
  );
};

const Remuneration = () => {
  const { hasPermission, hasModule, orgBoutiques, boutiques: mesBoutiques, currentBoutique } = useAuth();
  // ✅ Activités proposées dans les règles : celles des modules actifs de la société
  const modAtelier = hasModule("atelier");
  const modCommerce = hasModule("commercial");
  // ✅ Boutiques de la société (rattachement du salaire, exception de règle)
  const societeBoutiques = (orgBoutiques && orgBoutiques.length ? orgBoutiques : mesBoutiques) || [];
  const nomBoutique = (b) => (b ? b.nom || societeBoutiques.find((x) => x._id === (b._id || b))?.nom || "—" : null);
  const can = {
    regles: hasPermission("remuneration_regles"),
    valider: hasPermission("commissions_valider"),
    payer: hasPermission("paiements_reparateurs"),
    annuler: hasPermission("operations_annuler"),
  };
  const reparateurs = useReparateurs();
  const articles = useArticles();
  const [refs, setRefs] = useState({ categories: [], types: [], pannes: [], familles: [] });
  const [tab, setTab] = useState("soldes");
  const [range, setRange] = usePeriode("remuneration");
  const [rep, setRep] = useState("");
  // ✅ Mois de référence du calcul (indépendant de la date du calcul)
  const [moisRef, setMoisRef] = useState(moisCourant());
  // ✅ Historique : année, mois (vide = toute l'année), statut
  const [histo, setHisto] = useState({ annee: String(new Date().getFullYear()), mois: "", statut: "", activite: "" });
  // ✅ Lignes chargées + onglet d'origine : en changeant d'onglet, on n'affiche jamais
  //    les lignes de l'onglet précédent avec les colonnes / totaux du nouveau (plantage gainsBruts)
  const [loaded, setLoaded] = useState({ tab: null, rows: [] });
  const data = loaded.tab === tab ? loaded.rows : [];
  const [extra, setExtra] = useState(null);
  const [modal, setModalRaw] = useState(null);
  // ✅ Vue globale = consultation : pas de formulaire d'ajout / modification
  const setModal = (v) => { if (v && !modal && blockInGlobalView()) return; setModalRaw(v); };
  const [msg, setMsg] = useState(null);
  const [primeBenefice, setPrimeBenefice] = useState(false);
  // ✅ Rayons / familles d'articles du Commerce (périmètre des règles) et chevauchements des règles
  const [noeudsCommerce, setNoeudsCommerce] = useState([]);
  const [chevauchements, setChevauchements] = useState([]);
  useEffect(() => {
    if (!modCommerce) return;
    getCatalogueArbre().then((r) => setNoeudsCommerce((r.data.data || []).filter((n) => n.isActive !== false))).catch(() => {});
  }, [modCommerce]);

  useEffect(() => {
    Promise.all([getCategories().catch(() => null), getTypeArticles().catch(() => null), getPannes().catch(() => null), getFamilles().catch(() => null)]).then(([c, t, p, fa]) => {
      const pick = (r) => r?.data?.data || r?.data || r || [];
      const arr = (r) => (Array.isArray(pick(r)) ? pick(r) : []);
      // ✅ Pannes : noms uniques (une même panne peut exister dans plusieurs catégories)
      const noms = [...new Set(arr(p).map((x) => (x.nom || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
      setRefs({ categories: arr(c), types: arr(t), pannes: noms, familles: arr(fa) });
    });
  }, []);

  const params = { ...range, reparateur: rep || undefined };
  const load = useCallback(async () => {
    try {
      const loaders = {
        soldes: () => getSoldes(params), commissions: () => getCommissions(params), regles: () => getRegles({ reparateur: rep || undefined }),
        contrats: () => getContrats({ reparateur: rep || undefined }), ecritures: () => getEcritures(params), paiements: () => getPaiementsReparateurs(params),
        historique: () => getHistoriqueRemuneration({
          ...(histo.mois ? { mois: `${histo.annee}-${histo.mois}` } : { annee: histo.annee }),
          reparateur: rep || undefined, statut: histo.statut || undefined, activite: histo.activite || undefined,
        }),
      };
      const r = await loaders[tab]();
      setLoaded({ tab, rows: Array.isArray(r.data.data) ? r.data.data : [] });
      if (tab === "regles") getChevauchementsRegles().then((c) => setChevauchements(c.data.data || [])).catch(() => setChevauchements([]));
      setExtra(r.data.totaux || null);
    } catch (e) { setMsg({ text: errMsg(e) }); setLoaded({ tab, rows: [] }); }
  }, [tab, range, rep, histo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  const run = async (fn) => {
    try {
      const r = await fn();
      // ✅ Règles : chevauchements signalés (concurrence / cumul / complément) après l'enregistrement
      const av = (r.data.avertissements || []).filter((a) => a.niveau !== "complement");
      setMsg(av.length
        ? { type: "warning", text: `${r.data.message || "Enregistré"}. Attention : ${av.map((a) => `« ${a.nom || "règle sans nom"} » — ${a.message}`).join(" ")}` }
        : { type: "success", text: r.data.message || "Enregistré" });
      setModal(null); load(); return r;
    }
    catch (e) { setMsg({ text: errMsg(e) }); return null; }
  };

  const reglesCible = (r) => {
    if (r.article) return `Article ${[r.article.code, r.article.typeArticle?.nom, r.article.marque?.nom, r.article.modele?.nom, r.article.qualite?.nom].filter(Boolean).join(" ")}`;
    // ✅ Familles / catégories (plusieurs possibles ; anciens champs uniques compris)
    const fams = [r.famille, ...(r.familles || [])].filter((x) => x?.nom).map((x) => x.nom);
    const cats = [r.categorie, ...(r.categories || [])].filter((x) => x?.nom).map((x) => x.nom);
    if (fams.length || cats.length) {
      return [fams.length && `Famille${fams.length > 1 ? "s" : ""} ${fams.join(", ")}`, cats.length && `Catégorie${cats.length > 1 ? "s" : ""} ${cats.join(", ")}`].filter(Boolean).join(" · ");
    }
    if (r.typeArticle) return `Type ${r.typeArticle.nom}`;
    if (r.panne) return `Intervention « ${r.panne} »`;
    return "Générale";
  };
  const regleValeur = (r) => {
    const quel = r.base === "benefice_net" ? "bénéfice net clôturé" : "bénéfice net";
    if (r.typeCalcul === "pourcentage" && estBenef(r.base) && r.repartitionBenefice === "chacun") return `${r.taux} % du ${quel} de la cible, pour chaque réparateur`;
    if (r.typeCalcul === "pourcentage" && estBenef(r.base) && r.repartitionBenefice === "partage") return `${r.taux} % du ${quel} de la cible, partagé (${(CLES[r.cleRepartition] || CLES.prorata_marge).toLowerCase()})`;
    if (r.typeCalcul === "pourcentage") return `${r.taux} % ${BASES[r.base] || r.base}${["ca", "ca_cloture"].includes(r.base) ? ` (${r.baseTaxe || "TTC"})` : ""}`;
    const ops = r.operations === "realisees" ? " · opérations réalisées" : r.typeCalcul === "prime_fixe" ? "" : " · opérations réglées";
    if (["fixe_unite", "fixe_vente", "forfait_intervention"].includes(r.typeCalcul)) return `${tnd(r.montantFixe)} ${{ fixe_unite: "par article / pièce", fixe_vente: "par vente", forfait_intervention: "par intervention" }[r.typeCalcul]}${ops}`;
    if (r.typeCalcul === "prime_fixe") return `${tnd(r.montantFixe)} par mois`;
    if (r.typeCalcul === "palier") return (r.paliers || []).map((p) => `${p.de}–${p.a ?? "∞"} : ${p.montant != null ? tnd(p.montant) : `${p.taux} %`}`).join(" ; ");
    return tnd(r.montantFixe);
  };

  // ---------------- Formulaires ----------------
  const saveRegle = () => {
    const f = { ...modal.data };
    // ✅ Activité, bénéficiaires, périmètre Commerce
    f.activites = activitesDe(f.activite || choixActivite(f.activites));
    const atelier = f.activites.includes("ATELIER");
    const commerce = f.activites.includes("COMMERCE");
    if (!atelier) { f.cible = ""; }
    if (!commerce) { f.noeuds = []; f.articles = []; }
    f.attribution = f.attribution || "auteur";
    if (["designes", "equipe"].includes(f.attribution) && !(f.beneficiaires || []).length) return setMsg({ text: "Choisissez au moins un bénéficiaire" });
    f.partsEquipe = f.attribution === "equipe" && f.partsPerso
      ? (f.beneficiaires || []).map((u) => ({ user: u, pct: Number(f.partsPct?.[u]) || 0 })) : [];
    delete f.activite; delete f.partsPerso; delete f.partsPct;
    const cible = f.cible;
    for (const k of ["article", "typeArticle", "panne"]) if (k !== cible) f[k] = null;
    // ✅ Familles / catégories : listes (les anciens champs uniques sont repris dedans)
    f.famille = null; f.categorie = null;
    if (cible !== "liste") { f.familles = []; f.categories = []; }
    else if (!(f.familles || []).length && !(f.categories || []).length) return setMsg({ text: "Choisissez au moins une famille ou une catégorie" });
    if (estBenef(f.base)) f.typeCalcul = "pourcentage";
    if (f.typeCalcul === "palier") f.paliers = (f.paliersTxt || "").split(";").map((s) => s.trim()).filter(Boolean).map((s) => {
      const [plage, val] = s.split(":").map((x) => x.trim());
      const [de, a] = plage.split("-").map((x) => x.trim());
      const pctg = val?.endsWith("%");
      return { de: Number(de), a: a ? Number(a) : null, taux: pctg ? Number(val.slice(0, -1)) : null, montant: pctg ? null : Number(val) };
    });
    delete f.cible; delete f.paliersTxt;
    f.reparateur = null; // remplacé par la liste des bénéficiaires
    return run(() => (f._id ? updateRegle(f._id, f) : createRegle(f)));
  };

  const RegleForm = () => {
    const f = modal.data;
    const set = (k, v) => setModal({ ...modal, data: { ...f, [k]: v } });
    const activite = f.activite || choixActivite(f.activites) || (modAtelier ? "ATELIER" : "COMMERCE");
    const atelier = activite !== "COMMERCE";
    const commerce = activite !== "ATELIER";
    const classique = estClassique({ ...f, activites: activitesDe(activite) });
    return (
      <div className="row g-3">
        <Field label="Nom" col="col-12"><input className="form-control-modern" value={f.nom || ""} onChange={(e) => set("nom", e.target.value)} /></Field>
        {modAtelier && modCommerce && (
          <Field label="Activité" col="col-12 col-md-6" hint="Une règle « Atelier et Commerce » additionne les deux activités (ex. réparation informatique + vente de PC d'occasion)">
            <select className="form-control-modern" value={activite} disabled={!!f._id} onChange={(e) => {
              const v = e.target.value;
              const com = v !== "ATELIER";
              const data = { ...f, activite: v };
              if (com && !BASES_COMMERCE.includes(f.base) && f.typeCalcul === "pourcentage") data.base = "ca";
              if (com && f.typeCalcul === "palier") data.typeCalcul = "pourcentage";
              if (v === "COMMERCE" && f.typeCalcul === "forfait_intervention") data.typeCalcul = "fixe_vente";
              if (v === "ATELIER" && f.typeCalcul === "fixe_vente") data.typeCalcul = "forfait_intervention";
              if (v === "ATELIER" && f.attribution === "caissier") data.attribution = "auteur";
              if (v === "COMMERCE") data.cible = "";
              setModal({ ...modal, data });
            }}>
              {Object.entries(ACTIVITES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        <Field label="Qui touche la commission ?" col="col-12 col-md-6">
          <select className="form-control-modern" value={f.attribution || "auteur"} onChange={(e) => set("attribution", e.target.value)}>
            {Object.entries(ATTRIBUTIONS).filter(([k]) => k !== "caissier" || commerce).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label={["designes", "equipe"].includes(f.attribution) ? "Bénéficiaires" : "Limiter à (vide = tout le monde)"} col="col-12 col-md-6"
          hint={f.attribution === "designes" ? "Chaque personne choisie touche la commission calculée sur tout le périmètre" : f.attribution === "equipe" ? "Une seule commission, partagée entre ces personnes" : null}>
          <MultiSelect options={reparateurs.map((u) => ({ value: u._id, label: userName(u) }))} value={f.beneficiaires || []}
            onChange={(v) => set("beneficiaires", v)} placeholder={["designes", "equipe"].includes(f.attribution) ? "Choisir…" : "Tout le monde"} />
        </Field>
        {f.attribution === "equipe" && (f.beneficiaires || []).length > 1 && (
          <Field label="Partage dans l'équipe" col="col-12 col-md-6">
            <select className="form-control-modern" value={f.partsPerso ? "perso" : "egal"} onChange={(e) => set("partsPerso", e.target.value === "perso")}>
              <option value="egal">À parts égales</option>
              <option value="perso">Pourcentages choisis (total 100 %)</option>
            </select>
          </Field>
        )}
        {f.attribution === "equipe" && f.partsPerso && (
          <div className="col-12 d-flex flex-wrap gap-3">
            {(f.beneficiaires || []).map((u) => (
              <label key={u} className="d-inline-flex align-items-center gap-1" style={{ fontSize: 13 }}>
                {userName(reparateurs.find((x) => x._id === u))}
                <input type="number" min="0" max="100" step="0.01" className="form-control-modern" style={{ width: 90 }}
                  value={f.partsPct?.[u] ?? ""} onChange={(e) => set("partsPct", { ...(f.partsPct || {}), [u]: e.target.value })} /> %
              </label>
            ))}
            <span className="at-muted" style={{ fontSize: 13 }}>Total : {r3((f.beneficiaires || []).reduce((t, u) => t + (Number(f.partsPct?.[u]) || 0), 0))} %</span>
          </div>
        )}
        {commerce && (
          <>
            <Field label="Rayons / familles / catégories vendus (Commerce)" col="col-12 col-md-6" hint="Vide = toutes les ventes. Un rayon comprend ses familles, catégories et sous-catégories.">
              <MultiSelect options={noeudsCommerce.map((n) => ({ value: n._id, label: n.chemin || n.nom }))} value={f.noeuds || []}
                onChange={(v) => set("noeuds", v)} placeholder="Toutes les ventes" />
            </Field>
            <Field label="Articles précis vendus (Commerce)" col="col-12 col-md-6">
              <MultiSelect options={articles.filter((a) => a.isActive !== false).map((a) => ({ value: a._id, label: articleLabel(a) }))} value={f.articles || []}
                onChange={(v) => set("articles", v)} placeholder="Aucun" />
            </Field>
          </>
        )}
        <Field label="Boutique" col="col-12 col-md-6" hint="Par défaut la règle vaut pour toutes les boutiques de la société">
          <select className="form-control-modern" value={f.boutiqueCible || ""} onChange={(e) => set("boutiqueCible", e.target.value || null)}>
            <option value="">Toutes les boutiques</option>
            {societeBoutiques.map((b) => <option key={b._id} value={b._id}>Seulement {b.nom}</option>)}
          </select>
        </Field>
        {atelier && <Field label={commerce ? "Périmètre Atelier" : "Cible"} col="col-12 col-md-6" hint={CIBLE_AIDE[f.cible || ""]}>
          <select className="form-control-modern" value={f.cible} disabled={!!f._id} onChange={(e) => {
            const c = e.target.value;
            let base = ["", "panne", "liste"].includes(c) || f.base !== "main_oeuvre" ? f.base : "prix_vente";
            if (estBenef(base) && !CIBLES_BENEFICE.includes(c)) base = "prix_vente";
            setModal({ ...modal, data: { ...f, cible: c, base, typeCalcul: estBenef(base) ? "pourcentage" : f.typeCalcul } });
          }}>
            <option value="">{classique ? "Règle générale (toutes les pièces)" : "Toutes les réparations"}</option>
            <option value="liste">Familles / catégories (plusieurs possibles)</option>
            {classique && <option value="typeArticle">Type d'article (ex. tous les afficheurs)</option>}
            {classique && <option value="article">Article précis du stock (ex. afficheur Samsung A12)</option>}
            <option value="panne">Intervention / panne (ex. écran cassé)</option>
          </select>
        </Field>}
        {f.cible === "article" && <Field label="Article"><ArticleSelect articles={articles} value={f.article} onChange={(v) => set("article", v)} /></Field>}
        {f.cible === "liste" && (
          <>
            <Field label="Familles" col="col-12 col-md-6">
              <MultiSelect options={refs.familles.map((c) => ({ value: c._id, label: c.nom }))} value={f.familles || []}
                onChange={(v) => set("familles", v)} placeholder="Aucune" />
            </Field>
            <Field label="Catégories" col="col-12 col-md-6">
              <MultiSelect options={refs.categories.map((c) => ({ value: c._id, label: c.nom, group: c.famille?.nom || "Sans famille" }))} value={f.categories || []}
                onChange={(v) => set("categories", v)} placeholder="Aucune" />
            </Field>
          </>
        )}
        {f.cible === "typeArticle" && (
          <Field label="Type d'article"><select required className="form-control-modern" value={f.typeArticle || ""} onChange={(e) => set("typeArticle", e.target.value)}>
            <option value="">—</option>{refs.types.map((c) => <option key={c._id} value={c._id}>{c.nom}</option>)}
          </select></Field>
        )}
        {f.cible === "panne" && (
          <Field label="Panne / intervention">
            {/* ✅ Liste des pannes du référentiel (une ancienne valeur hors liste reste sélectionnée) */}
            <select required className="form-control-modern" value={f.panne || ""} onChange={(e) => set("panne", e.target.value)}>
              <option value="">— Choisir une panne —</option>
              {f.panne && !refs.pannes.includes(f.panne) && <option value={f.panne}>{f.panne}</option>}
              {refs.pannes.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </Field>
        )}
        <Field label="Calcul" col="col-12 col-md-6">
          <select className="form-control-modern" value={f.typeCalcul} disabled={estBenef(f.base)} onChange={(e) => set("typeCalcul", e.target.value)}>
            {Object.entries(CALC)
              .filter(([k]) => (k !== "palier" || !commerce) && (k !== "forfait_intervention" || atelier) && (k !== "fixe_vente" || commerce))
              .map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        {["pourcentage", "palier"].includes(f.typeCalcul) && (
          <Field label="Base de calcul" col="col-12 col-md-6">
            <select className="form-control-modern" value={f.base} onChange={(e) => setModal({ ...modal, data: { ...f, base: e.target.value, typeCalcul: estBenef(e.target.value) ? "pourcentage" : f.typeCalcul } })}>
              {Object.entries(BASES)
                // ✅ Commerce (ou mixte) : CA, marge brute, bénéfice net ; palier : bases historiques
                .filter(([k]) => !commerce || BASES_COMMERCE.includes(k))
                .filter(([k]) => f.typeCalcul !== "palier" || !BASES_GENERALES.includes(k))
                // ✅ La main-d'œuvre se calcule sur la réparation : générale, intervention ou familles / catégories
                .filter(([k]) => k !== "main_oeuvre" || ["", "panne", "liste"].includes(f.cible || ""))
                // ✅ Bénéfice net (clôturé ou non) : générale ou familles / catégories
                .filter(([k]) => !estBenef(k) || CIBLES_BENEFICE.includes(f.cible || ""))
                .map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        {["pourcentage", "palier"].includes(f.typeCalcul) && f.base === "main_oeuvre" && (
          <div className="col-12"><div className="at-alert at-alert-info mb-0"><div>
            Main-d'œuvre = prix du dossier de réparation TTC − coût d'achat TTC des pièces consommées (le prix de réparation des articles est indicatif). Calculée une fois par réparation{f.cible === "panne" ? " ayant cette panne" : ""}.
          </div></div></div>
        )}
        {f.typeCalcul === "pourcentage" && ["ca", "ca_cloture"].includes(f.base) && (
          <Field label="Chiffre d'affaires" col="col-12 col-md-6">
            <select className="form-control-modern" value={f.baseTaxe || "TTC"} onChange={(e) => set("baseTaxe", e.target.value)}>
              <option value="HT">Hors taxes (HT)</option><option value="TTC">Toutes taxes comprises (TTC)</option>
            </select>
          </Field>
        )}
        {["fixe_unite", "fixe_vente", "forfait_intervention"].includes(f.typeCalcul) && (
          <Field label="Opérations comptées" col="col-12 col-md-6" hint="Réalisées : dès la vente / la sortie réparée. Réglées : seulement une fois entièrement payées (mois du règlement complet).">
            <select className="form-control-modern" value={f.operations || "reglees"} onChange={(e) => set("operations", e.target.value)}>
              <option value="reglees">Intégralement réglées</option><option value="realisees">Réalisées (payées ou non)</option>
            </select>
          </Field>
        )}
        {commerce && estBenef(f.base) && (
          <Field label="Charges du Commerce" col="col-12 col-md-6" hint="Sans répartition, la base est la marge après charges directes : ce n'est pas un bénéfice net complet.">
            <select className="form-control-modern" value={f.chargesCommerce || "aucune"} onChange={(e) => set("chargesCommerce", e.target.value)}>
              <option value="aucune">Aucune répartition (marge après charges directes)</option>
              <option value="prorata_ca">Au prorata du chiffre d'affaires du périmètre</option>
              <option value="prorata_marge">Au prorata de la marge du périmètre</option>
            </select>
          </Field>
        )}
        {!classique && BASES_GENERALES.concat(BASES_BENEFICE).includes(f.base) && f.typeCalcul === "pourcentage" && (
          <div className="col-12"><div className="at-alert at-alert-info mb-0"><div>
            {{
              ca: "Chiffre d'affaires des opérations réalisées dans le mois (ventes validées − avoirs ; réparations sorties réparées).",
              ca_cloture: "Chiffre d'affaires des opérations entièrement réglées dans le mois (mois du règlement complet).",
              marge_brute: "Marge brute = CA HT − coût des articles vendus (coût figé à la vente) ou des pièces, opérations réalisées dans le mois.",
              marge_brute_cloture: "Marge brute des opérations entièrement réglées dans le mois.",
              benefice_net_periode: "Bénéfice net avant commissions du périmètre (marge − charges imputées), opérations réalisées dans le mois.",
              benefice_net: "Bénéfice net clôturé avant commissions : opérations entièrement réglées ; les opérations non soldées, leurs coûts et dépenses directes sont exclus.",
            }[f.base]}
            {commerce && atelier ? " Atelier et Commerce sont additionnés ; la commission garde la part de chaque activité." : ""}
            {" "}Calculée chaque mois avec « Calculer ». Retours et avoirs diminuent la base.
          </div></div></div>
        )}
        {classique && estBenef(f.base) && (
          <Field label="Sur quel bénéfice ?" col={f.repartitionBenefice === "partage" ? "col-12 col-md-6" : "col-12"}>
            <select className="form-control-modern" value={f.repartitionBenefice || "propre"} onChange={(e) => set("repartitionBenefice", e.target.value)}>
              {Object.entries(REPARTITIONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        {classique && estBenef(f.base) && f.repartitionBenefice === "partage" && (
          <Field label="Comment partager ?" col="col-12 col-md-6">
            <select className="form-control-modern" value={f.cleRepartition || "prorata_marge"} onChange={(e) => set("cleRepartition", e.target.value)}>
              {Object.entries(CLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
        )}
        {classique && estBenef(f.base) && (
          <div className="col-12"><div className="at-alert at-alert-info mb-0"><div>
            {(f.repartitionBenefice || "propre") === "propre" ? (
              <>
                <b>{f.base === "benefice_net" ? "Bénéfice net clôturé du mois (TTC)" : "Bénéfice net du mois (TTC)"}</b> = Σ (prix du dossier − coût d'achat des pièces) des réparations
                {f.base === "benefice_net" ? " clôturées dans le mois (réalisées, livrées, payées)" : " sorties réparées dans le mois (payées ou non)"} du réparateur
                {f.cible === "liste" ? " dans les familles / catégories choisies" : ""}
                {" "}− sa part des dépenses imputées à la famille (au prorata de sa marge ; hors factures d'achat de stock{f.base === "benefice_net" ? " ; net clôturé : dépenses × CA clôturé ÷ CA réalisé du mois" : ""}).
                Commission = taux × bénéfice (0 si négatif).
              </>
            ) : (
              <>
                <b>{f.base === "benefice_net" ? "Bénéfice net clôturé du mois (TTC)" : "Bénéfice net du mois (TTC)"}</b> = Σ (prix du dossier − coût d'achat des pièces) de <b>toutes</b> les réparations
                {f.base === "benefice_net" ? " clôturées (réalisées, livrées, reste 0)" : " sorties réparées dans le mois"}{f.cible === "liste" ? " des familles / catégories choisies" : ""}, tous réparateurs confondus,
                − les dépenses imputées à la famille. Participants : les réparateurs ayant au moins une de ces réparations ce mois (hors salaire fixe).
                <br />Exemple avec 10 000 DT de bénéfice, taux 25 %, 3 réparateurs :{" "}
                {f.repartitionBenefice === "chacun" ? "2 500 DT pour chacun." : "2 500 DT au total, partagés entre les 3."}
                {" "}0 si le bénéfice est négatif.
              </>
            )}
            {" "}Calculée avec « Calculer » ou à la clôture du mois.
          </div></div></div>
        )}
        {f.typeCalcul === "pourcentage" && <Field label="Taux (%)" col="col-6"><input type="number" step="0.01" min="0" max="100" required className="form-control-modern" value={f.taux} onChange={(e) => set("taux", e.target.value)} /></Field>}
        {["fixe_unite", "forfait_intervention", "fixe_vente", "prime_fixe"].includes(f.typeCalcul) && <Field label={f.typeCalcul === "prime_fixe" ? "Montant par mois et par bénéficiaire (TND)" : "Montant (TND)"} col="col-6"><input type="number" step="0.001" min="0" required className="form-control-modern" value={f.montantFixe} onChange={(e) => set("montantFixe", e.target.value)} /></Field>}
        {f.typeCalcul === "palier" && (
          <Field label="Paliers (rang mensuel) — ex : « 1-10: 5 ; 11-: 8 » ou « 1-10: 20% »">
            <input required className="form-control-modern" value={f.paliersTxt || ""} onChange={(e) => set("paliersTxt", e.target.value)} />
          </Field>
        )}
        <ExempleCalcul f={f} />
        <Field label={f._id ? "Prise d'effet de la modification" : "Valide à partir du"} col="col-6"><input type="date" required className="form-control-modern" value={f.validFrom} onChange={(e) => set("validFrom", e.target.value)} /></Field>
        <Field label="Jusqu'au (facultatif)" col="col-6"><input type="date" className="form-control-modern" value={f.validTo || ""} onChange={(e) => set("validTo", e.target.value || null)} /></Field>
        <Field label="Priorité (départage)" col="col-6"><input type="number" className="form-control-modern" value={f.priorite} onChange={(e) => set("priorite", e.target.value)} /></Field>
        <Field label="Cumul" col="col-6" hint="Cumulable : s'ajoute aux autres règles qui visent les mêmes opérations. Sinon, seule la règle la plus précise s'applique, et une double commission est refusée.">
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={!!f.cumulable} onChange={(e) => set("cumulable", e.target.checked)} /> Cumulable avec les autres règles</label>
        </Field>
        {f._id && <div className="col-12"><div className="at-alert at-alert-info mb-0">Si la règle a déjà servi, une nouvelle version est créée : les commissions validées restent inchangées.</div></div>}
      </div>
    );
  };

  const SimpleForm = ({ fields }) => {
    const f = modal.data;
    const set = (k, v) => setModal({ ...modal, data: { ...f, [k]: v } });
    return (
      <div className="row g-3">
        <Field label="Réparateur" col="col-12"><ReparateurSelect reparateurs={reparateurs} required value={f.reparateur} onChange={(v) => set("reparateur", v)} /></Field>
        {fields.map(([k, label, type, opts]) => (
          <Field key={k} label={label} col="col-12 col-md-6">
            {opts ? (
              <select className="form-control-modern" value={f[k]} onChange={(e) => set(k, e.target.value)}>
                {Object.entries(opts).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            ) : (
              <input type={type || "text"} step="0.001" className="form-control-modern" value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} />
            )}
          </Field>
        ))}
      </div>
    );
  };

  const FORMS = {
    regle: { title: "Règle de commission", body: () => RegleForm(), submit: saveRegle },
    contrat: {
      title: "Nouveau contrat (mode de rémunération)",
      body: () => (
        <>
          <div className="at-alert at-alert-info mb-3">Un seul contrat par employé, valable dans toutes les boutiques de la société.</div>
          {SimpleForm({ fields: [
            ["mode", "Mode", null, MODES], ["salaire", "Salaire (TND)", "number"],
            ["periodicite", "Périodicité", null, { mensuelle: "Mensuelle", hebdomadaire: "Hebdomadaire", journaliere: "Journalière" }],
            ["validFrom", "À partir du", "date"],
            ["boutiqueRattachement", "Boutique qui porte le salaire", null, Object.fromEntries(societeBoutiques.map((b) => [b._id, b.nom]))],
          ] })}
        </>
      ),
      submit: () => run(() => createContrat(modal.data)),
    },
    ecriture: {
      title: "Prime / ajustement",
      body: () => (
        <>
          {SimpleForm({ fields: [["type", "Type", null, { prime: "Prime", ajustement: "Ajustement (+/−)" }], ["montant", "Montant (TND)", "number"], ["libelle", "Motif"], ["date", "Date de saisie", "date"]] })}
          {/* ✅ Prime indépendante des commissions : nature et activité concernée */}
          {modal.data.type === "prime" && (
            <div className="row g-3 mt-0">
              <Field label="Nature de la prime" col="col-12 col-md-6">
                <select className="form-control-modern" value={modal.data.typePrime || ""} onChange={(e) => setModal({ ...modal, data: { ...modal.data, typePrime: e.target.value } })}>
                  <option value="">— Choisir —</option>
                  <option value="exceptionnelle">Prime exceptionnelle</option><option value="rendement">Prime de rendement</option>
                  <option value="mensuelle">Prime mensuelle</option><option value="objectif">Prime sur objectif commercial</option><option value="autre">Autre prime</option>
                </select>
              </Field>
              {modAtelier && modCommerce && (
                <Field label="Activité concernée" col="col-12 col-md-6" hint="La prime est déduite du résultat de cette activité">
                  <select className="form-control-modern" value={modal.data.activite || "ATELIER"} onChange={(e) => setModal({ ...modal, data: { ...modal.data, activite: e.target.value } })}>
                    <option value="ATELIER">Atelier</option><option value="COMMERCE">Commerce</option>
                  </select>
                </Field>
              )}
            </div>
          )}
          {/* ✅ Mois de référence : la prime compte dans ce mois (statistiques), même saisie plus tard */}
          <div className="row g-3 mt-0">
            <Field label="Mois de référence" col="col-12 col-md-6" hint="Mois dont le bénéfice est réduit par cette prime (ex. prime de novembre saisie en décembre)">
              <input type="month" className="form-control-modern" value={modal.data.moisReference || ""} onChange={(e) => setModal({ ...modal, data: { ...modal.data, moisReference: e.target.value } })} />
            </Field>
          </div>
        </>
      ),
      submit: () => run(() => createEcriture({ ...modal.data, activite: modal.data.type === "prime" ? modal.data.activite || (modAtelier ? "ATELIER" : "COMMERCE") : null })),
    },
    paiement: {
      title: "Avance / paiement",
      body: () => SimpleForm({ fields: [["type", "Type", null, { paiement: "Paiement", avance: "Avance" }], ["montant", "Montant (TND)", "number"], ["modePaiement", "Mode", null, { ESPECES: "Espèces", CHEQUE: "Chèque", VIREMENT: "Virement", CARTE: "Carte" }], ["reference", "Référence"], ["date", "Date", "date"]] }),
      submit: () => run(() => createPaiementReparateur(modal.data)),
    },
  };

  // ---------------- Tableaux ----------------
  const SOURCES = { PIECE_REPARATION: "Pièce", INTERVENTION: "Intervention", AJUSTEMENT: "Ajustement", BENEFICE_NET: "Bénéfice net" };
  const editRegle = (r) => setModal({
    type: "regle",
    data: {
      ...r, reparateur: null, boutiqueCible: r.boutiqueCible?._id || r.boutiqueCible || "", article: r.article?._id, typeArticle: r.typeArticle?._id,
      // ✅ Familles / catégories (anciens champs uniques repris dans les listes)
      familles: [r.famille, ...(r.familles || [])].filter(Boolean).map((x) => x._id || x),
      categories: [r.categorie, ...(r.categories || [])].filter(Boolean).map((x) => x._id || x),
      categorie: null, famille: null,
      // ✅ Commun Atelier & Commerce
      activite: choixActivite(r.activites),
      beneficiaires: [r.reparateur, ...(r.beneficiaires || [])].filter(Boolean).map((x) => x._id || x).filter((x, i, a) => a.indexOf(x) === i),
      noeuds: (r.noeuds || []).map((x) => x._id || x), articles: (r.articles || []).map((x) => x._id || x),
      partsPerso: (r.partsEquipe || []).length > 0,
      partsPct: Object.fromEntries((r.partsEquipe || []).map((x) => [x.user?._id || x.user, x.pct])),
      cible: r.article ? "article" : (r.categorie || r.famille || (r.categories || []).length || (r.familles || []).length) ? "liste" : r.typeArticle ? "typeArticle" : r.panne ? "panne" : "",
      validFrom: isoDay(), validTo: r.validTo ? isoDay(new Date(r.validTo)) : "",
      paliersTxt: (r.paliers || []).map((p) => `${p.de}-${p.a ?? ""}: ${p.montant != null ? p.montant : `${p.taux}%`}`).join(" ; "),
    },
  });

  const COLS = {
    soldes: [
      { label: "Réparateur", render: (r) => <b>{r.nom}</b> },
      { label: "Salaires", right: true, render: (r) => tnd(r.periode.salaires) },
      { label: "Commissions validées", right: true, render: (r) => tnd(r.periode.commissionsValidees) },
      { label: "À valider", right: true, render: (r) => <span style={{ color: r.periode.commissionsEnAttente ? "var(--warning)" : undefined }}>{tnd(r.periode.commissionsEnAttente)}</span> },
      { label: "Commissions par boutique", render: (r) => (r.parBoutique?.length ? (
        <div className="d-flex flex-wrap gap-1">{r.parBoutique.map((b) => (
          <span key={b.boutique} className="at-chip" title={`validées ${tnd(b.commissionsValidees)} · à valider ${tnd(b.commissionsEnAttente)}`}>{b.code || b.nom} : {tnd(b.commissionsValidees + b.commissionsEnAttente)}</span>
        ))}</div>
      ) : <span className="at-muted">—</span>) },
      { label: "Primes / ajust.", right: true, render: (r) => tnd(r.periode.primes + r.periode.ajustements) },
      { label: "Gains bruts", right: true, render: (r) => <b>{tnd(r.periode.gainsBruts)}</b> },
      { label: "Avances", right: true, render: (r) => tnd(r.periode.avances) },
      { label: "Paiements", right: true, render: (r) => tnd(r.periode.paiements) },
      { label: "Solde dû (cumul)", right: true, render: (r) => <span className={`badge-modern badge-modern-${r.cumul.soldeDu > 0 ? "danger" : "success"}`}>{tnd(r.cumul.soldeDu)}</span> },
    ],
    commissions: [
      { label: "Date", render: (r) => dateFr(r.dateSource) },
      { label: "Réparateur", render: (r) => <b>{userName(r.reparateur)}</b> },
      { label: "Source", render: (r) => (
        <div>
          <div>{SOURCES[r.sourceType] || r.sourceType} {r.reparation && <b>{r.reparation.numero}</b>}{r.details?.periode && <b> {r.details.periode}</b>}</div>
          {r.panne && <div className="at-muted">{r.panne}</div>}
          {r.sourceType === "BENEFICE_NET" && r.details && (
            <div className="at-muted" style={{ fontSize: 12 }} title={(r.details.reparations || []).join(", ")}>
              {r.details.mode && r.details.mode !== "propre" && <div>Bénéfice clôturé de toute la cible :</div>}
              Marge {tnd(r.details.marge)} − dépenses {tnd(r.details.depenses)} = <b>{tnd(r.details.benefice)}</b> TTC · {r.details.nbReparations} réparation(s)
              {r.details.mode === "chacun" && <div>Taux pour chaque réparateur ({r.details.participants} participant(s)) · ses réparations : {r.details.nbReparationsPropres}</div>}
              {r.details.mode === "partage" && (
                <div>
                  Pot {tnd(r.details.pot)} partagé entre {r.details.participants} ({(CLES[r.details.cle] || "").toLowerCase()}) · sa part {r.partPourcentage} %
                  {" "}· sa marge {tnd(r.details.margePropre)} · ses réparations : {r.details.nbReparationsPropres}
                </div>
              )}
            </div>
          )}
        </div>
      ) },
      { label: "Règle appliquée", render: (r) => (
        <div>
          <div>{CALC[r.regleSnapshot?.typeCalcul] || "—"}{r.regleSnapshot?.typeCalcul === "pourcentage" ? ` ${r.regleSnapshot.taux} %` : ""}</div>
          <div className="at-muted">{r.regleSnapshot?.niveau} · v{r.regleSnapshot?.version || 1}</div>
        </div>
      ) },
      { label: "Base", right: true, render: (r) => tnd(r.baseMontant) },
      { label: "Part", right: true, render: (r) => `${r.partPourcentage} %` },
      { label: "Montant", right: true, render: (r) => <b style={{ color: r.montant < 0 ? "var(--danger)" : undefined }}>{tnd(r.montant)}</b> },
      { label: "Statut", render: (r) => (
        <span title={r.motif} className="d-inline-flex gap-1 flex-wrap">
          <StatutBadge statut={r.statut} />
          {r.annule && <span className="badge-modern badge-modern-gray">Contre-écriture</span>}
        </span>
      ) },
    ],
    regles: [
      { label: "Règle", render: (r) => <b>{r.nom || "—"}</b> },
      { label: "Activité", render: (r) => {
        const a = choixActivite(r.activites);
        return <span className={`badge-modern badge-modern-${a === "MIXTE" ? "warning" : a === "COMMERCE" ? "info" : "primary"}`}>{a === "MIXTE" ? "Atelier + Commerce" : a === "COMMERCE" ? "Commerce" : "Atelier"}</span>;
      } },
      { label: "Bénéficiaires", render: (r) => {
        const noms = [r.reparateur, ...(r.beneficiaires || [])].filter((x) => x && x._id).filter((x, i, a) => a.findIndex((y) => y._id === x._id) === i).map(userName);
        const mode = { auteur: null, caissier: "caissiers", designes: "chacun sur tout le périmètre", equipe: "équipe (partagée)" }[r.attribution || "auteur"];
        return <div>{noms.length ? noms.join(", ") : <span className="at-muted">Tous</span>}{mode && <div className="at-muted" style={{ fontSize: 12 }}>{mode}</div>}</div>;
      } },
      { label: "Cible", render: (r) => {
        const com = [...(r.noeuds || []).map((n) => n.chemin || n.nom), ...(r.articles || []).map((a) => articleLabel(a))].filter(Boolean);
        const acts = r.activites || ["ATELIER"];
        return (
          <div>
            {acts.includes("ATELIER") && <div>{acts.length > 1 ? "Atelier : " : ""}{reglesCible(r)}</div>}
            {acts.includes("COMMERCE") && <div>{acts.length > 1 ? "Commerce : " : ""}{com.length ? com.join(", ") : "toutes les ventes"}</div>}
            {r.cumulable && <span className="badge-modern badge-modern-warning" style={{ fontSize: 11 }}>Cumulable</span>}
          </div>
        );
      } },
      { label: "Boutique", render: (r) => (r.boutiqueCible ? <span className="badge-modern badge-modern-warning">{nomBoutique(r.boutiqueCible)}</span> : <span className="at-muted">Toutes</span>) },
      { label: "Calcul", render: (r) => (
        <div><div>{CALC[r.typeCalcul]}</div><div className="at-muted">{regleValeur(r)}</div></div>
      ) },
      { label: "Niveau", render: (r) => <span className="at-chip">{r.portee === "mensuelle" ? "calcul mensuel" : r.niveau}{r.priorite ? ` · p${r.priorite}` : ""}</span> },
      { label: "Validité", render: (r) => (
        <div><div>{dateFr(r.validFrom)} → {r.validTo ? dateFr(r.validTo) : "…"}</div><div className="at-muted">version {r.version}</div></div>
      ) },
      { label: "État", render: (r) => (r.enVigueur
        ? <span className="badge-modern badge-modern-success">En vigueur</span>
        : <span className="badge-modern badge-modern-gray">{r.actif ? "Hors période" : "Désactivée"}</span>) },
      can.regles && {
        label: "", render: (r) => r.actif && (
          <div className="at-actions">
            <IconBtn title="Modifier (nouvelle version si déjà utilisée)" onClick={() => editRegle(r)}><FaEdit /></IconBtn>
            <IconBtn title="Désactiver" tone="danger" onClick={async () => (await confirmer({ message: "Désactiver cette règle ?" })) && run(() => deleteRegle(r._id))}><FaBan /></IconBtn>
          </div>
        ),
      },
    ].filter(Boolean),
    contrats: [
      { label: "Réparateur", render: (r) => <b>{userName(r.reparateur)}</b> },
      { label: "Mode", render: (r) => <span className={`badge-modern badge-modern-${r.mode === "salaire" ? "primary" : r.mode === "mixte" ? "warning" : "success"}`}>{MODES[r.mode]}</span> },
      { label: "Salaire", right: true, render: (r) => (r.mode === "commission" ? "—" : <>{tnd(r.salaire)} <span className="at-muted">/ {r.periodicite}</span></>) },
      { label: "Du", render: (r) => dateFr(r.validFrom) },
      { label: "Au", render: (r) => (r.validTo ? dateFr(r.validTo) : <span className="badge-modern badge-modern-success">En cours</span>) },
      { label: "Salaire porté par", render: (r) => (r.mode === "commission" ? "—" : nomBoutique(r.boutiqueRattachement) || "—") },
      can.regles && {
        label: "", render: (r) => !r.validTo && (
          <div className="at-actions">
            <IconBtn title="Terminer le contrat" tone="danger" onClick={async () => { const d = await demander({ title: "Terminer le contrat", label: "Date de fin", type: "date", defaultValue: isoDay(), confirmText: "Terminer", variant: "danger" }); if (d) run(() => terminerContrat(r._id, d)); }}><FaStop /></IconBtn>
          </div>
        ),
      },
    ].filter(Boolean),
    ecritures: [
      { label: "Date", render: (r) => <div><div>{dateFr(r.date)}</div>{r.periode && <div className="at-muted" style={{ fontSize: 12 }}>réf. {moisLisible(r.periode)}</div>}</div> },
      { label: "Réparateur", render: (r) => <b>{userName(r.reparateur)}</b> },
      { label: "Type", render: (r) => <span className={`badge-modern badge-modern-${r.type === "salaire" ? "primary" : r.type === "prime" ? "success" : "warning"}`}>{{ salaire: "Salaire", prime: "Prime", ajustement: "Ajustement" }[r.type]}</span> },
      { key: "libelle", label: "Libellé" },
      { label: "Boutique (coût)", render: (r) => r.boutique?.nom || <span className="at-muted">—</span> },
      { label: "Montant", right: true, render: (r) => <b style={{ color: r.montant < 0 ? "var(--danger)" : undefined }}>{tnd(r.montant)}</b> },
      can.annuler && { label: "", render: (r) => !r.annule && (
        <div className="at-actions">
          <IconBtn title="Contre-écriture" tone="danger" onClick={async () => { const m = await askMotif(); if (m) run(() => annulerEcriture(r._id, m)); }}><FaBan /></IconBtn>
          {/* ✅ Supprimer vraiment une prime (et son annulation éventuelle) */}
          {r.type === "prime" && (
            <IconBtn title="Supprimer la prime" tone="danger" onClick={async () => {
              if (!(await confirmer({ title: "Supprimer la prime", message: `Supprimer définitivement « ${r.libelle} » (${tnd(r.montant)}) ? Elle disparaît des primes, des soldes et des statistiques (son annulation aussi).`, variant: "danger", confirmText: "Supprimer" }))) return;
              const m = await askMotif("Motif de la suppression :");
              if (m) run(() => supprimerEcriture(r._id, m));
            }}><FaTrash /></IconBtn>
          )}
        </div>
      ) },
    ].filter(Boolean),
    historique: [
      { label: "Collaborateur", render: (r) => <b>{r.collaborateur}</b> },
      { label: "Mois de référence", render: (r) => moisLisible(r.moisReference) },
      { label: "Activité", render: (r) => (
        <div>
          <div>{r.activitesLibelle || "Atelier"}</div>
          {r.parActivite && (r.activites || []).length > 1 && <div className="at-muted" style={{ fontSize: 12 }}>Atelier {tnd(r.parActivite.ATELIER)} · Commerce {tnd(r.parActivite.COMMERCE)}</div>}
        </div>
      ) },
      { label: "Calculé le", render: (r) => dateFr(r.dateCalcul) },
      { label: "Objet", render: (r) => (
        <div>
          <div>{r.libelle}</div>
          {r.corrige && <div className="at-muted" style={{ fontSize: 12 }}>Corrigée ({tnd(r.corrige.ancienMontant)} → {tnd(r.montant)}) : {r.corrige.motif}</div>}
          {r.statut === "annulee" && r.motif && <div className="at-muted" style={{ fontSize: 12 }}>{r.motif}</div>}
        </div>
      ) },
      { label: "Familles / catégories", render: (r) => <span style={{ whiteSpace: "normal", display: "inline-block", maxWidth: 220 }}>{r.cibles || (r.nature === "commission" || r.base ? "Toutes" : "—")}</span> },
      { label: "Base de calcul", render: (r) => <div><div>{r.base || "—"}</div>{r.baseMontant != null && <div className="at-muted">{tnd(r.baseMontant)}</div>}</div> },
      { label: "Taux / montant", render: (r) => <div><div>{r.calcul}</div><div className="at-muted">{r.valeur}</div></div> },
      { label: "Montant", right: true, render: (r) => <b style={{ color: r.montant < 0 ? "var(--danger)" : undefined }}>{tnd(r.montant)}</b> },
      { label: "Validée le", render: (r) => (r.dateValidation ? dateFr(r.dateValidation) : "—") },
      { label: "Payée le", render: (r) => (r.datePaiement ? dateFr(r.datePaiement) : "—") },
      { label: "Statut", render: (r) => { const [t, l] = STATUTS_HISTO[r.statut] || ["gray", r.statut]; return <span className={`badge-modern badge-modern-${t}`}>{l}</span>; } },
      {
        label: "", render: (r) => (
          <div className="at-actions">
            {can.valider && r.actions?.modifier && (
              <IconBtn title="Modifier (erreur de saisie)" onClick={async () => {
                const v = await demander({ title: "Corriger la commission", label: "Nouveau montant (TND)", type: "number", defaultValue: String(r.montant) });
                if (v === null || v === undefined || v === "") return;
                const m = await askMotif("Motif de la correction :");
                if (m) run(() => modifierCommission(r.id, { montant: Number(v), motif: m }));
              }}><FaEdit /></IconBtn>
            )}
            {can.valider && r.actions?.changerMois && (
              <IconBtn title="Changer le mois (calcul fait sur le mauvais mois)" onClick={async () => {
                const v = await demander({ title: "Changer le mois de référence", label: `Mois correct (actuellement ${moisLisible(r.moisReference)})`, type: "month", defaultValue: r.moisReference, confirmText: "Calculer ce mois" });
                if (!v || v === r.moisReference) return;
                const m = await askMotif(`Le calcul de ${moisLisible(r.moisReference)} sera retiré et ${moisLisible(v)} calculé. Motif :`);
                if (m) run(() => changerMoisCommission(r.id, { mois: v, motif: m }));
              }}><FaCalendarAlt /></IconBtn>
            )}
            {(r.actions?.ecriture ? can.annuler : can.valider) && r.actions?.supprimer && (
              <IconBtn title={r.actions.ecriture ? "Supprimer la prime" : "Supprimer (calcul erroné, non validé)"} tone="danger" onClick={async () => {
                if (r.actions.ecriture && !(await confirmer({ title: "Supprimer la prime", message: `Supprimer définitivement « ${r.libelle} » (${tnd(r.montant)}) ? Elle disparaît des primes, des soldes et des statistiques (son annulation aussi).`, variant: "danger", confirmText: "Supprimer" }))) return;
                const m = await askMotif("Motif de la suppression :");
                if (m) run(() => (r.actions.ecriture ? supprimerEcriture(r.id, m) : supprimerCommission(r.id, m)));
              }}><FaTrash /></IconBtn>
            )}
            {can.annuler && r.actions?.annuler && (
              <IconBtn title={r.statut === "payee" ? "Annuler (déjà payée : montant à retenir)" : "Annuler (contre-écriture)"} tone="danger" onClick={async () => {
                const m = await askMotif(r.statut === "payee" ? "Déjà payée : le montant sera à retenir sur le prochain paiement. Motif :" : "Motif de l'annulation :");
                if (m) run(() => (r.actions.ecriture ? annulerEcriture(r.id, m) : annulerCommission(r.id, m)));
              }}><FaBan /></IconBtn>
            )}
          </div>
        ),
      },
    ],
    paiements: [
      { label: "Date", render: (r) => dateFr(r.date) },
      { label: "Réparateur", render: (r) => <b>{userName(r.reparateur)}</b> },
      { label: "Type", render: (r) => <span className={`badge-modern badge-modern-${r.type === "avance" ? "warning" : "primary"}`}>{r.type === "avance" ? "Avance" : "Paiement"}</span> },
      { label: "Mode", render: (r) => ({ ESPECES: "Espèces", CHEQUE: "Chèque", VIREMENT: "Virement", CARTE: "Carte" }[r.modePaiement] || r.modePaiement) },
      { label: "Réf.", render: (r) => r.reference || "—" },
      { label: "Payé depuis", render: (r) => r.boutique?.nom || <span className="at-muted">—</span> },
      { label: "Montant", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
      { label: "Statut", render: (r) => <span title={r.motifAnnulation}><StatutBadge statut={r.statut} /></span> },
      can.annuler && { label: "", render: (r) => r.statut === "validee" && <div className="at-actions"><IconBtn title="Annuler" tone="danger" onClick={async () => { const m = await askMotif(); if (m) run(() => annulerPaiementReparateur(r._id, m)); }}><FaBan /></IconBtn></div> },
    ].filter(Boolean),
  };

  const today = isoDay();
  const actions = {
    commissions: can.valider && (
      <>
        {/* ✅ Mois de référence choisi librement (ex. novembre, calculé le 5 décembre) */}
        <label className="d-inline-flex align-items-center gap-2 mb-0" title="Les commissions sont imputées à ce mois dans les statistiques, quelle que soit la date du calcul">
          <span className="at-muted" style={{ fontSize: 13 }}>Mois de référence</span>
          <input type="month" className="form-control-modern" style={{ width: 170 }} value={moisRef}
            onChange={(e) => { if (!e.target.value) return; setMoisRef(e.target.value); setRange(bornesMois(e.target.value)); }} />
        </label>
        <button className="btn-modern btn-modern-outline" onClick={async () => {
          const r = await run(() => calculerCommissions({ mois: moisRef, reparateur: rep || undefined }));
          if (r?.data?.data?.alertes?.length) setMsg({ type: "warning", text: `${r.data.message} — Alertes : ${r.data.data.alertes.slice(0, 5).map((a) => a.message).join(" · ")}${r.data.data.alertes.length > 5 ? " …" : ""}` });
        }}><FaCalculator /> Calculer {moisLisible(moisRef)}</button>
        <button className="btn-modern btn-modern-success" onClick={async () => (await confirmer({ message: `Valider toutes les commissions calculées de ${moisLisible(moisRef)} ?` })) && run(() => validerCommissions({ mois: moisRef, reparateur: rep || undefined }))}><FaCheck /> Valider {moisLisible(moisRef)}</button>
      </>
    ),
    regles: can.regles && <button className="btn-modern btn-modern-primary" onClick={() => setModal({ type: "regle", data: { cible: "", activite: modAtelier ? "ATELIER" : "COMMERCE", attribution: "auteur", typeCalcul: "pourcentage", base: modAtelier ? "prix_vente" : "ca", baseTaxe: "TTC", operations: "reglees", taux: 0, montantFixe: 0, priorite: 0, validFrom: today, beneficiaires: rep ? [rep] : [], cumulable: false } })}><FaPlus /> Nouvelle règle</button>,
    contrats: can.regles && <button className="btn-modern btn-modern-primary" onClick={() => setModal({ type: "contrat", data: { reparateur: rep, mode: "commission", salaire: 0, periodicite: "mensuelle", validFrom: today, boutiqueRattachement: currentBoutique?._id || societeBoutiques[0]?._id || "" } })}><FaPlus /> Nouveau contrat</button>,
    ecritures: can.valider && (
      <>
        <button className="btn-modern btn-modern-success" onClick={() => !blockInGlobalView() && setPrimeBenefice(true)}><FaGift /> Prime sur bénéfice</button>
        <button className="btn-modern btn-modern-primary" onClick={() => setModal({ type: "ecriture", data: { reparateur: rep, type: "prime", montant: "", libelle: "", date: today, moisReference: moisCourant() } })}><FaPlus /> Prime / ajustement</button>
      </>
    ),
    paiements: can.payer && <button className="btn-modern btn-modern-primary" onClick={() => setModal({ type: "paiement", data: { reparateur: rep, type: "paiement", montant: "", modePaiement: "ESPECES", reference: "", date: today } })}><FaPlus /> Avance / paiement</button>,
  };

  const sumSoldes = (f) => data.reduce((s, r) => s + ((r?.periode && r?.cumul && f(r)) || 0), 0);
  const showPeriode = !["regles", "contrats", "historique"].includes(tab);

  return (
    <Page>
      <PageHeader icon={<FaMoneyBillWave />} title="Rémunération des réparateurs" subtitle="Gains bruts = commissions validées + salaires + primes · Solde dû = gains − avances − paiements">
        {actions[tab]}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {showPeriode ? (
        <PeriodeFilter range={range} onChange={setRange}>
          <div style={{ minWidth: 220 }}>
            <label className="form-label">Réparateur</label>
            <ReparateurSelect reparateurs={reparateurs} value={rep} allLabel="Tous les réparateurs" onChange={setRep} />
          </div>
        </PeriodeFilter>
      ) : (
        <div className="card-modern at-filters">
          {tab === "historique" && (
            <>
              <div>
                <label className="form-label">Année</label>
                <select className="form-control-modern" value={histo.annee} onChange={(e) => setHisto({ ...histo, annee: e.target.value })}>
                  {Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i)).map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Mois de référence</label>
                <select className="form-control-modern" value={histo.mois} onChange={(e) => setHisto({ ...histo, mois: e.target.value })}>
                  <option value="">Toute l'année</option>
                  {NOMS_MOIS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, "0")}>{n}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Statut</label>
                <select className="form-control-modern" value={histo.statut} onChange={(e) => setHisto({ ...histo, statut: e.target.value })}>
                  <option value="">Tous</option>
                  {Object.entries(STATUTS_HISTO).map(([k, [, l]]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </div>
              {modAtelier && modCommerce && (
                <div>
                  <label className="form-label">Activité</label>
                  <select className="form-control-modern" value={histo.activite} onChange={(e) => setHisto({ ...histo, activite: e.target.value })}>
                    <option value="">Toutes</option><option value="ATELIER">Atelier</option><option value="COMMERCE">Commerce</option>
                  </select>
                </div>
              )}
            </>
          )}
          <div style={{ minWidth: 260 }}>
            <label className="form-label">{tab === "historique" ? "Collaborateur" : "Réparateur"}</label>
            <ReparateurSelect reparateurs={reparateurs} value={rep} allLabel={tab === "historique" ? "Tous les collaborateurs" : "Tous les réparateurs"} onChange={setRep} />
          </div>
        </div>
      )}

      {tab === "soldes" && data.length > 0 && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi icon={<FaCoins />} tone="primary" label="Gains bruts (période)" value={tnd(sumSoldes((r) => r.periode.gainsBruts))} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaHourglassHalf />} tone="warning" label="Commissions à valider" value={tnd(sumSoldes((r) => r.periode.commissionsEnAttente))} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaWallet />} tone="success" label="Versé (avances + paiements)" value={tnd(sumSoldes((r) => r.periode.avances + r.periode.paiements))} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaMoneyBillWave />} tone="danger" label="Solde dû total" value={tnd(sumSoldes((r) => r.cumul.soldeDu))} /></div>
        </div>
      )}
      {tab === "historique" && extra && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi icon={<FaHourglassHalf />} tone="warning" label="Calculées (à valider)" value={tnd(extra.calculee)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaCheckCircle />} tone="primary" label="Validées (à payer)" value={tnd(extra.validee)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaWallet />} tone="success" label="Payées" value={tnd(extra.payee)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaBan />} tone="danger" label="Annulées" value={tnd(extra.annulee)} /></div>
        </div>
      )}
      {tab === "commissions" && extra && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-4"><Kpi icon={<FaCheckCircle />} tone="success" label="Commissions validées" value={tnd(extra.validee)} /></div>
          <div className="col-6 col-lg-4"><Kpi icon={<FaHourglassHalf />} tone="warning" label="En attente de validation" value={tnd(extra.calculee)} /></div>
        </div>
      )}

      {tab === "regles" && chevauchements.some((c) => c.niveau !== "complement") && (
        <div className="at-alert at-alert-warning mb-3"><div>
          <b>Règles qui se chevauchent</b>
          {chevauchements.filter((c) => c.niveau !== "complement").map((c) => (
            <div key={`${c.regleA}-${c.regleB}`} style={{ fontSize: 13 }}>« {c.nomA || "sans nom"} » et « {c.nomB || "sans nom"} » ({c.activites.map((a) => (a === "ATELIER" ? "Atelier" : "Commerce")).join(" + ")}) : {c.message}</div>
          ))}
        </div></div>
      )}
      <Table rows={data} cols={COLS[tab]} rowKey={(r, i) => r._id || r.reparateur || i} />

      <FormModal show={!!modal} size="lg" title={modal ? FORMS[modal.type].title : ""} onClose={() => setModal(null)} onSubmit={modal ? FORMS[modal.type].submit : null}>
        {modal && FORMS[modal.type].body()}
      </FormModal>

      {primeBenefice && (
        <PrimeBeneficeModal
          reparateurs={reparateurs}
          familles={refs.familles}
          categories={refs.categories}
          onClose={() => setPrimeBenefice(false)}
          onSaved={(d) => {
            setPrimeBenefice(false);
            setMsg({ type: "success", text: `${d.ecritures.length > 1 ? `${d.ecritures.length} primes enregistrées` : "Prime enregistrée"} : ${tnd(d.total)} · bénéfice restant ${tnd(d.reste)}` });
            if (tab === "ecritures") load(); else setTab("ecritures");
          }}
        />
      )}
    </Page>
  );
};

export default Remuneration;
