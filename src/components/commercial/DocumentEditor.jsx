import { useEffect, useMemo, useRef, useState } from "react";
import QualifierTvaModal from "./QualifierTvaModal";
import ArticleRapideModal from "../stock/ArticleRapideModal";
import { useModeGrille } from "../../utils/modeGrille";
import BoutonModeGrille from "../common/BoutonModeGrille";
import { FaPlus, FaTrash, FaTools, FaPen, FaKeyboard, FaFileExcel } from "react-icons/fa";
import ImportLignesModal from "../common/ImportLignesModal";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import { createDocument, updateDocument, validerDocument, typeDocDe, MODES_REGLEMENT } from "../../api/ventes";
import { confirmer } from "../../utils/dialog";
import { FormModal, Field, IconBtn, Alert } from "../atelier/ui";
import SearchSelect from "../reparations/SearchSelect";
import TvaInput from "../common/TvaInput";
import RemiseInput from "../common/RemiseInput";
import { useArticles } from "../../hooks/useAtelierRefs";
import { tnd, errMsg, isoDay, articleLabel, nomArticle } from "../../utils/atelier";
import { ClientPicker, CommercialSelect } from "./commun";
import { getClient } from "../../api/clients";
import { calcLigne, calcTotaux, clientLabel, baseCommerce, prixVersBase } from "./calculs";

// ============================================================
// ✅ Saisie / modification d'un document en brouillon
// Bouton principal = document définitif (numéro + impression) ; « Garder en brouillon » en lien
const ACTION_FINALE = { FACTURE: "Créer la facture", DEVIS: "Créer le devis", BC: "Créer le bon de commande", BL: "Créer le bon de livraison" };
// doc = { type, ... } (nouveau) ou document brouillon existant
// ============================================================
const isoOrEmpty = (v) => (v ? isoDay(new Date(v)) : "");
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const coef = (t) => 1 + (Number(t) || 0) / 100;
/** PU TTC et PU HT affichés à partir du prix enregistré (dans la base du document). */
const prixDeux = (pu, t, base) => {
  if (pu === "" || pu === null || pu === undefined) return { puTTC: "", puHT: "" };
  return base === "TTC" ? { puTTC: pu, puHT: r3(Number(pu) / coef(t)) } : { puHT: pu, puTTC: r3(Number(pu) * coef(t)) };
};

const versFormulaire = (doc, params) => ({
  _id: doc._id || null,
  type: doc.type,
  numero: doc.numero || null,
  client: doc.client?._id || doc.client || null,
  clientLabel: doc.client && typeof doc.client === "object" ? clientLabel(doc.client) : doc.clientLabel || "",
  prixSaisis: doc.prixSaisis || baseCommerce(params),
  date: isoOrEmpty(doc.date) || isoDay(),
  dateEcheance: isoOrEmpty(doc.dateEcheance),
  dateValidite: isoOrEmpty(doc.dateValidite),
  appliquerTimbre: doc.appliquerTimbre !== false,
  conditionsPaiement: doc.conditionsPaiement || "",
  modePaiement: doc.modePaiement || "",
  commercial: doc.commercial?._id || doc.commercial || "",
  observation: doc.observation || "",
  factureOrigine: doc.factureOrigine || null,
  nature: doc.nature || null,
  remiseGlobaleType: doc.remiseGlobaleType || "pct",
  remiseGlobaleValeur: doc.remiseGlobaleValeur || "",
  lignes: (doc.lignes || []).map((l) => ({
    type: l.type || (l.stock ? "article" : l.reparation ? "reparation" : "libre"),
    stock: l.stock?._id || l.stock || "",
    reparation: l.reparation?._id || l.reparation || null,
    code: l.code || "",
    designation: l.designation || "",
    quantite: l.quantite ?? 1,
    prixUnitaire: l.prixUnitaire ?? 0,
    remiseType: l.remiseType || "pct",
    remisePct: l.remisePct ? Math.round(Number(l.remisePct) * 10000) / 10000 : "",
    remiseMontant: l.remiseMontant || "",
    tauxTVA: l.tauxTVA ?? params?.tauxTVA ?? 19,
    ...prixDeux(l.prixUnitaire ?? 0, l.tauxTVA ?? params?.tauxTVA ?? 19, doc.prixSaisis || baseCommerce(params)),
    retourStock: !!l.retourStock,
    stockSorti: !!l.stockSorti,
    origineDocument: l.origineDocument || null,
    ligneOrigine: l.ligneOrigine || null, // transformation partielle : lien vers la ligne d'origine
    promotion: l.promotion || null, prixNormal: l.prixNormal ?? null, tarifGros: !!l.tarifGros, // ✅ vendu au prix promo / de gros
  })),
});

// ✅ Prix proposé : promo en cours, prix de gros (client revendeur) — le plus bas — sinon prix normal. Jamais sur un avoir.
const tarifArticle = (a, tvaArticle, base, rev, params, avoir) => {
  const normal = a ? prixVersBase(a.prixVente ?? a.prixIndicatif, params, base, tvaArticle) : 0;
  const promo = a?.promo && !avoir ? prixVersBase(a.promo.prix, params, base, tvaArticle) : null;
  const gros = rev && !avoir && a && a.prixGros !== null && a.prixGros !== undefined ? prixVersBase(a.prixGros, params, base, tvaArticle) : null;
  if (promo !== null && (gros === null || promo <= gros)) return { prix: promo, promotion: a.promo._id, tarifGros: false, prixNormal: normal };
  if (gros !== null) return { prix: gros, promotion: null, tarifGros: true, prixNormal: normal };
  return { prix: normal, promotion: null, tarifGros: false, prixNormal: null };
};

const ligneVide = (type, tva, avoir) => ({ type, stock: "", reparation: null, code: "", designation: "", quantite: 1, prixUnitaire: 0, puTTC: "", puHT: "", remiseType: "pct", remisePct: "", remiseMontant: "", tauxTVA: tva, retourStock: avoir });
/** Ligne laissée vide (dernière ligne de saisie) : ignorée à l'enregistrement. */
const estVide = (l) => (l.type === "article" && !l.stock)
  || (l.type === "libre" && !String(l.designation || "").trim() && !Number(l.prixUnitaire));
// Monté une fois par document (le parent l'affiche conditionnellement)
const DocumentEditor = (props) => (props.doc ? <EditeurDocument {...props} /> : null);

const EditeurDocument = ({ doc, params, onClose, onSaved }) => {
  // Avoir : articles de la facture d'origine (quel que soit l'usage) ; sinon produits vendables
  const articles = useArticles(doc?.type === "AVOIR" ? undefined : "vente");
  // ✅ Nouveau document : une ligne article prête, curseur dedans (saisie au clavier)
  const [f, setF] = useState(() => {
    const x = versFormulaire(doc, params);
    if (!x._id && x.type !== "AVOIR" && x.lignes.length === 0) x.lignes = [ligneVide("article", Number(params?.tauxTVA ?? 19), false)];
    return x;
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  // ✅ §3.1 Articles créés pendant la saisie (création rapide) : ajoutés à la recherche tout de suite
  const [nouveaux, setNouveaux] = useState([]);
  const [creation, setCreation] = useState(null); // { i, texte }
  const tous = useMemo(() => [...articles, ...nouveaux], [articles, nouveaux]);
  // ✅ Client revendeur ? (prix de gros) — lu sur la fiche du client du document
  const [revendeur, setRevendeur] = useState(false);
  useEffect(() => {
    if (!f.client) { setRevendeur(false); return undefined; }
    let actif = true;
    getClient(f.client).then((r) => { if (actif) setRevendeur(!!r?.data?.revendeur); }).catch(() => { if (actif) setRevendeur(false); });
    return () => { actif = false; };
  }, [f.client]);
  // Client changé : les lignes choisies ici au prix automatique suivent (gros ↔ normal) ; prix tapé à la main ou
  // lignes d'un document déjà enregistré : inchangés
  useEffect(() => {
    setF((x) => ({
      ...x,
      lignes: x.lignes.map((l) => {
        if (l.type !== "article" || !l.stock || l.prixAuto === null || l.prixAuto === undefined || Math.abs(Number(l.prixUnitaire) - Number(l.prixAuto)) >= 0.0005) return l;
        const a = tous.find((y) => y._id === l.stock);
        if (!a) return l;
        const t = tarifArticle(a, l.tauxTVA, x.prixSaisis, revendeur, params, x.type === "AVOIR");
        return { ...l, prixUnitaire: t.prix, ...prixDeux(t.prix, l.tauxTVA, x.prixSaisis), promotion: t.promotion, tarifGros: t.tarifGros, prixNormal: t.prixNormal, prixAuto: t.prix };
      }),
    }));
  }, [revendeur]); // eslint-disable-line react-hooks/exhaustive-deps
  const optionsArticles = useMemo(() => tous.map((a) => ({
    value: a._id, code: a.code || "", reference: a.reference || "", label: `${articleLabel(a)} (stock ${a.quantite ?? 0})`,
    affichage: a.reference || a.code || articleLabel(a), // ✅ colonne « Référence » des documents
  })), [tous]);
  // ✅ §3.1 Mode simple / avancé (mémorisé)
  const [modeGrille, setModeGrille] = useModeGrille("vente");
  // ✅ §3.2 Copier-coller Excel / fichier : { texte } (null = fermé)
  const [importer, setImporter] = useState(null);

  // ✅ Clavier : focus d'un champ d'une ligne, raccourcis (Paramètres > Raccourcis clavier)
  const zoneRef = useRef(null);
  const enCours = useRef(false); // enregistrement ou confirmation en cours : raccourcis ignorés
  const focusChamp = (i, champ) => setTimeout(() => {
    const el = zoneRef.current?.querySelector(`[data-l="${i}"][data-c="${champ}"]`);
    const cible = el && (el.matches("input, select, textarea") ? el : el.querySelector("input:not([disabled]), select, textarea"));
    if (cible) { cible.focus(); if (cible.select && cible.type !== "search") cible.select?.(); }
  }, 0);
  const touches = raccourcisDe(params, "document");
  // Ouverture : curseur dans la première ligne à saisir
  useEffect(() => {
    const i = f.lignes.findIndex(estVide);
    const t = setTimeout(() => {
      if (i >= 0) focusChamp(i, f.lignes[i].type === "article" ? "article" : "designation");
    }, 350); // après l'animation d'ouverture de la fenêtre
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps


  const tva = Number(params?.tauxTVA ?? 19);
  const avoir = f.type === "AVOIR";
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const setLigne = (i, patch) => setF((x) => ({ ...x, lignes: x.lignes.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  // ✅ PU TTC ↔ PU HT (calcul dans les 2 sens) ; le prix enregistré est celui de la base du document
  //    Base TTC = exacte dans les 2 sens (HT tapé → TTC → même HT au millime) : taper un TTC
  //    dans un document en base HT le fait passer en base TTC (sinon 0,001 d'écart possible).
  const setPrix = (i, champ, v) => setF((x) => {
    const base = champ === "ttc" ? "TTC" : x.prixSaisis;
    return {
      ...x,
      prixSaisis: base,
      lignes: x.lignes.map((l, j) => {
        if (j !== i) return { ...l, prixUnitaire: Number(base === "TTC" ? l.puTTC : l.puHT) || 0 };
        const puTTC = champ === "ttc" ? v : (v === "" ? "" : r3(Number(v) * coef(l.tauxTVA)));
        const puHT = champ === "ht" ? v : (v === "" ? "" : r3(Number(v) / coef(l.tauxTVA)));
        // Prix changé à la main : ce n'est plus le prix promo
        return { ...l, puTTC, puHT, prixUnitaire: base === "TTC" ? Number(puTTC) || 0 : Number(puHT) || 0, promotion: null, tarifGros: false, prixNormal: null };
      }),
    };
  });
  // TVA changée (ligne libre) : le prix de la base est conservé, l'autre est recalculé
  const setTvaLigne = (i, t) => setF((x) => ({
    ...x,
    lignes: x.lignes.map((l, j) => (j === i ? { ...l, tauxTVA: t, ...prixDeux(l.prixUnitaire, t === "" ? 0 : t, x.prixSaisis) } : l)),
  }));
  // Base HT/TTC du document changée : le prix enregistré suit le champ correspondant
  const setBase = (base) => setF((x) => ({
    ...x, prixSaisis: base,
    lignes: x.lignes.map((l) => ({ ...l, prixUnitaire: Number(base === "TTC" ? l.puTTC : l.puHT) || 0 })),
  }));
  // Ajoute une ligne et y place le curseur (réutilise la dernière ligne si elle est vide et du même type)
  const ajouter = (type) => {
    const n = f.lignes.length;
    const derniere = f.lignes[n - 1];
    if (derniere && derniere.type === type && estVide(derniere)) {
      focusChamp(n - 1, type === "article" ? "article" : "designation");
      return;
    }
    setF((x) => ({ ...x, lignes: [...x.lignes, ligneVide(type, tva, avoir)] }));
    focusChamp(n, type === "article" ? "article" : "designation");
  };
  const supprimerLigne = (i) => {
    setF((x) => ({ ...x, lignes: x.lignes.filter((_, j) => j !== i) }));
    if (f.lignes.length > 1) focusChamp(Math.max(0, i - 1), "qte");
  };
  const choisirArticle = (i, id, objet = null) => {
    const a = objet || tous.find((x) => x._id === id);
    const tvaArticle = a && a.tauxTVA !== null && a.tauxTVA !== undefined ? a.tauxTVA : tva;
    const t = tarifArticle(a, tvaArticle, f.prixSaisis, revendeur, params, avoir);
    // ✅ La désignation s'écrit tout de suite (nom de l'article), modifiable
    setLigne(i, { stock: id || "", designation: a ? nomArticle(a) : "", prixUnitaire: t.prix, code: a?.code || "", tauxTVA: tvaArticle, ...prixDeux(t.prix, tvaArticle, f.prixSaisis),
      promotion: t.promotion, tarifGros: t.tarifGros, prixNormal: t.prixNormal, prixAuto: a ? t.prix : null });
    if (id) focusChamp(i, "qte"); // article choisi → quantité
  };
  /** Entrée dans une ligne : ligne suivante (créée si c'est la dernière). */
  const ligneSuivante = (i) => {
    const l = f.lignes[i];
    if (l && estVide(l)) { focusChamp(i, l.type === "article" ? "article" : "designation"); return; }
    if (i < f.lignes.length - 1) {
      const s = f.lignes[i + 1];
      focusChamp(i + 1, s.type === "article" && !s.stockSorti && !s.stock ? "article" : "qte");
      return;
    }
    if (!avoir) ajouter("article");
  };
  // Entrée : jamais d'envoi du formulaire par erreur (création de facture) ; dans une ligne = ligne suivante
  const onKeyDownZone = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.tagName !== "INPUT" && t.tagName !== "SELECT") return;
    e.preventDefault();
    const ligne = t.closest("[data-ligne]");
    if (ligne && t.closest("[data-c]")?.dataset.c !== "article") ligneSuivante(Number(ligne.dataset.ligne));
  };
  const ligneActive = () => {
    const el = document.activeElement?.closest?.("[data-ligne]");
    return el && zoneRef.current?.contains(el) ? Number(el.dataset.ligne) : -1;
  };

  const timbre = f.type === "FACTURE" && f.appliquerTimbre ? Number(params?.commerce?.timbreFiscal ?? 1) : 0;
  const tot = calcTotaux(f.lignes, f.prixSaisis, timbre, { type: f.remiseGlobaleType, valeur: f.remiseGlobaleValeur });

  // ✅ valider = true : enregistré PUIS validé au même endroit (plus besoin de rouvrir le document)
  // ✅ §2.8 Précision de la TVA puis nouvelle validation (avec les lignes mises à jour)
  const [qualifierTva, setQualifierTva] = useState(null);
  const [revalider, setRevalider] = useState(false);

  const save = async (valider = false) => {
    if (enCours.current) return;
    enCours.current = true;
    try { await enregistrer(valider); } finally { enCours.current = false; }
  };
  const enregistrer = async (valider) => {
    const lignes = f.lignes.filter((l) => !estVide(l)); // ligne de saisie restée vide : ignorée
    if (!f.client) { setErr("Choisissez un client"); focusClient(); return; }
    if (!lignes.length) { setErr("Ajoutez au moins une ligne"); return; }
    // ✅ Confirmation seulement quand c'est définitif (facture, articles qui sortent du stock)
    if (valider && (f.type === "FACTURE" || f.type === "BL")) {
      const label = typeDocDe(f).label.toLowerCase();
      const stock = ["BL", "FACTURE"].includes(f.type) && lignes.some((l) => l.type === "article" && !l.stockSorti);
      const ok = await confirmer({
        title: f.type === "FACTURE" ? "Créer la facture" : `Finaliser ${label}`, confirmText: f.type === "FACTURE" ? "Créer la facture" : "Finaliser",
        message: [
          `Client : ${f.clientLabel || "—"}`,
          `Total : ${tnd(tot.net)}`,
          "",
          `Le document reçoit son numéro définitif${f.type === "FACTURE" ? " et ne sera plus modifiable (en cas d'erreur : « Annuler la facture »)" : ""}.`,
          stock ? "Les articles sortent du stock." : "",
        ].join("\n"),
      });
      if (!ok) return;
    }
    setBusy(true); setErr(null);
    try {
      const body = {
        type: f.type, client: f.client, prixSaisis: f.prixSaisis, date: f.date || undefined,
        dateEcheance: f.dateEcheance || null, dateValidite: f.dateValidite || null,
        appliquerTimbre: f.appliquerTimbre, conditionsPaiement: f.conditionsPaiement, observation: f.observation,
        modePaiement: f.modePaiement || null,
        ...(f.type !== "AVOIR" ? { commercial: f.commercial || null } : {}),
        remiseGlobaleType: f.remiseGlobaleType, remiseGlobaleValeur: Number(f.remiseGlobaleValeur) || 0,
        lignes: lignes.map((l) => ({
          type: l.type, stock: l.type === "article" ? l.stock || null : null, reparation: l.reparation || null,
          code: l.code, designation: l.designation, quantite: Number(l.quantite), prixUnitaire: Number(l.prixUnitaire),
          remiseType: l.remiseType, remisePct: Number(l.remisePct) || 0, remiseMontant: Number(l.remiseMontant) || 0,
          tauxTVA: Number(l.tauxTVA) || 0, retourStock: l.retourStock,
          origineDocument: l.origineDocument || null,
          ligneOrigine: l.ligneOrigine || null,
          promotion: l.promotion || null, prixNormal: l.prixNormal ?? null, tarifGros: !!l.tarifGros,
        })),
      };
      const r = f._id ? await updateDocument(f._id, body) : await createDocument(body);
      const d = r.data.data;
      if (valider) {
        try {
          const v = await validerDocument(d._id);
          onSaved?.(v.data.data, { valide: true });
        } catch (e) {
          // Brouillon bien enregistré : on reste dans le formulaire pour corriger puis revalider
          setF((x) => ({ ...x, _id: d._id, lignes: x.lignes.filter((l) => !estVide(l)) }));
          // ✅ §2.8 TVA non renseignée (entreprise assujettie) : on la précise sur place, puis on revalide
          if (e?.response?.data?.code === "TVA_NON_QUALIFIEE") setQualifierTva(e.response.data.details?.articles || []);
          else setErr(`Brouillon enregistré, mais non finalisé : ${errMsg(e)}`);
        }
      } else {
        onSaved?.(d, { valide: false });
      }
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  useEffect(() => { if (revalider) { setRevalider(false); save(true); } }, [revalider]); // eslint-disable-line react-hooks/exhaustive-deps

  // ✅ §3.1 Colonnes visibles : mode simple = prix de la base seulement ; remise visible si utilisée
  const avance = modeGrille === "avance";
  const voirTTC = avance || f.prixSaisis === "TTC";
  const voirHT = avance || f.prixSaisis === "HT";
  const voirRemise = avance || f.lignes.some((l) => Number(l.remisePct) || Number(l.remiseMontant));
  const nbCol = 5 + (voirTTC ? 1 : 0) + (avance ? 1 : 0) + (voirHT ? 1 : 0) + (voirRemise ? 1 : 0);
  const titre = `${f._id ? "Modifier" : f.type === "FACTURE" ? "Nouvelle" : "Nouveau"} ${typeDocDe(f).label.toLowerCase()}${avoir ? " (brouillon)" : ""}`;

  // ✅ Raccourcis (touches réglées dans Paramètres > Raccourcis clavier)
  const focusClient = () => setTimeout(() => zoneRef.current?.querySelector('[data-c="client"] input')?.focus(), 0);
  useRaccourcis(touches, {
    enregistrer: () => { if (!busy) save(false); },
    valider: () => { if (!busy) save(!avoir); },
    article: () => { if (!avoir) ajouter("article"); },
    client: () => {
      if (avoir) return;
      if (f.client) setF((x) => ({ ...x, client: null, clientLabel: "" })); // F4 : changer de client
      focusClient();
    },
    ligneLibre: () => { if (!avoir) ajouter("libre"); },
    supprimerLigne: () => { const i = ligneActive(); if (i >= 0) supprimerLigne(i); },
  });
  const aide = [["enregistrer", "Brouillon"], ["valider", avoir ? "Enregistrer" : "Valider"], ["article", "Article"], ["client", "Client"], ["ligneLibre", "Ligne libre"], ["supprimerLigne", "Suppr. ligne"]]
    .filter(([a]) => touches[a] && !(avoir && ["article", "client", "ligneLibre"].includes(a)));

  return (
    <FormModal show size="xl" title={titre} onClose={onClose} busy={busy}
      // Avoir (ancien parcours) : brouillon puis validation avec choix du remboursement
      onSubmit={() => save(!avoir)} submitLabel={avoir ? "Enregistrer le brouillon" : ACTION_FINALE[f.type] || "Finaliser"}
      // Brouillon : possible, mais discret (on crée d'abord le document définitif)
      extraButtons={!avoir && (
        <button type="button" className="at-link" style={{ marginRight: "auto" }} disabled={busy} onClick={() => save(false)}>Garder en brouillon</button>
      )}>
      <div ref={zoneRef} onKeyDown={onKeyDownZone} onPaste={(e) => {
        // ✅ §3.2 Un tableau copié dans Excel (plusieurs lignes et colonnes) ouvre l'import
        const t = e.clipboardData?.getData("text") || "";
        if (!avoir && e.target?.tagName !== "TEXTAREA" && t.trim().includes("\n") && /\t|;/.test(t)) { e.preventDefault(); setImporter({ texte: t }); }
      }}>
      <Alert msg={err} onClose={() => setErr(null)} />
      {qualifierTva && (
        <QualifierTvaModal articles={qualifierTva} onClose={() => setQualifierTva(null)}
          onDone={(taux) => {
            setF((x) => ({ ...x, lignes: x.lignes.map((l) => (taux[l.stock] !== undefined ? { ...l, tauxTVA: taux[l.stock] } : l)) }));
            setQualifierTva(null);
            setRevalider(true);
          }} />
      )}
      {aide.length > 0 && (
        <div className="doc-raccourcis" aria-label="Raccourcis clavier">
          <FaKeyboard />
          {aide.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
          <span><kbd>Entrée</kbd> ligne suivante</span>
        </div>
      )}
      <div className="row g-3 mb-3">
        <Field label="Client" col="col-12 col-md-6">
          <div data-c="client">
            <ClientPicker value={f.client} label={f.clientLabel} disabled={avoir}
              onChange={(id, label) => {
                setF((x) => ({ ...x, client: id, clientLabel: label || "" }));
                // Client choisi → retour à la saisie des produits
                if (id) { const i = f.lignes.findIndex(estVide); focusChamp(i >= 0 ? i : f.lignes.length - 1, i >= 0 && f.lignes[i].type === "libre" ? "designation" : i >= 0 ? "article" : "qte"); }
              }} />
          </div>
        </Field>
        <Field label="Prix saisis" col="col-6 col-md-2">
          <select className="form-control-modern" value={f.prixSaisis} onChange={(e) => setBase(e.target.value)}>
            <option value="TTC">TTC</option><option value="HT">HT</option>
          </select>
        </Field>
        {!["FACTURE", "AVOIR"].includes(f.type) && (
          <Field label="Date" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
        )}
        {f.type === "DEVIS" && (
          <Field label="Valable jusqu'au" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={f.dateValidite} onChange={(e) => set("dateValidite", e.target.value)} /></Field>
        )}
        {["BL", "FACTURE", "BC"].includes(f.type) && (
          <Field label="Mode de paiement" col="col-6 col-md-2">
            <select className="form-control-modern" value={f.modePaiement} onChange={(e) => set("modePaiement", e.target.value)}>
              <option value="">— Non précisé —</option>
              {MODES_REGLEMENT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
        )}
        {f.type !== "AVOIR" && (
          <Field label="Commercial" col="col-6 col-md-2">
            <CommercialSelect value={f.commercial} onChange={(v) => set("commercial", v || "")} />
          </Field>
        )}
        {(f.type === "FACTURE" || (f.type === "BL" && f.modePaiement === "TRAITE")) && (
          <Field label={f.modePaiement === "TRAITE" ? "Échéance de la traite" : "Échéance"} col="col-6 col-md-2"><input type="date" className="form-control-modern" value={f.dateEcheance} onChange={(e) => set("dateEcheance", e.target.value)} /></Field>
        )}
      </div>
      {["FACTURE", "AVOIR"].includes(f.type) && (
        <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
          La date et le numéro sont attribués quand le document est créé (numérotation sans trou).
        </div>
      )}
      {f.lignes.some((l) => l.ligneOrigine) && (
        <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
          Les quantités proposées sont ce qui reste à {f.type === "BL" ? "livrer" : f.type === "FACTURE" ? "facturer" : "reprendre"}.
          Baissez-les pour une {f.type === "BL" ? "livraison" : "facturation"} partielle : le reste pourra être repris plus tard depuis le document d'origine.
        </div>
      )}

      <div className="at-card-title">Lignes</div>
      {/* ✅ Une ligne = une rangée ; Tab = champ suivant ; Entrée = ligne suivante (créée si besoin) */}
      <div className="doc-table-wrap">
        <table className="doc-table">
          <thead>
            <tr>
              <th className="doc-col-article">Référence</th>
              <th className="doc-col-designation">Désignation</th>
              <th className="doc-col-qte">Qté</th>
              {voirTTC && <th className="doc-col-prix">PU TTC</th>}
              {avance && <th className="doc-col-tva">TVA %</th>}
              {voirHT && <th className="doc-col-prix">PU HT</th>}
              {voirRemise && <th className="doc-col-remise">Remise</th>}
              <th className="doc-col-total">Total TTC</th>
              <th className="doc-col-sup" aria-label="Supprimer" />
            </tr>
          </thead>
          <tbody>
            {f.lignes.length === 0 && (
              <tr><td colSpan={nbCol} className="at-muted" style={{ padding: 14 }}>Aucune ligne : ajoutez un article du stock ou une ligne libre.</td></tr>
            )}
            {f.lignes.map((l, i) => {
              const a = l.type === "article" && l.stock ? tous.find((x) => x._id === l.stock) : null;
              const dispo = Number(a?.quantite) || 0;
              const manque = !!a && !l.stockSorti && !avoir && Number(l.quantite) > dispo;
              // Prix de la base du document (TTC ou HT) : seul champ prix atteint par Tab
              const tabTTC = f.prixSaisis === "TTC" ? undefined : -1;
              const tabHT = f.prixSaisis === "HT" ? undefined : -1;
              return (
                <tr key={i} data-ligne={i} className={manque ? "doc-tr-manque" : undefined}>
                  <td className="doc-col-article" data-titre="Référence">
                    {l.type === "article" && (l.stockSorti
                      ? <div className="at-chip">{l.designation || articleLabel(a)} · déjà livré (BL)</div>
                      : (
                        <div data-l={i} data-c="article">
                          <SearchSelect scannable tabBoutons={-1} options={optionsArticles} value={l.stock}
                            onChange={(v) => choisirArticle(i, v)} placeholder="Référence, code-barres ou nom"
                            onCreate={avoir ? null : (t) => setCreation({ i, texte: t || "" })} creerSurEntree createLabel="Créer l'article" />
                        </div>
                      ))}
                    {l.type === "reparation" && <div className="doc-type-ligne"><FaTools /> Réparation {l.code}</div>}
                    {l.type === "libre" && <div className="doc-type-ligne"><FaPen /> Ligne libre</div>}
                    {a && (
                      <div className="doc-etat-mini">
                        <span style={manque ? { color: "#dc2626", fontWeight: 700 } : undefined}>Stock {dispo} {a.unite || ""}{manque ? " — insuffisant" : ""}</span>
                        {avoir && <span> · {f.nature === "retour" ? "↩ revient en stock" : "ne revient pas en stock"}</span>}
                      </div>
                    )}
                    {(l.promotion || l.tarifGros) && (
                      <div className="doc-etat-mini" title={l.promotion ? "Prix promotionnel en cours : le prix normal revient après la date de fin" : "Prix de gros (client revendeur)"}>
                        <span style={{ color: l.promotion ? "#b91c1c" : "#1d4ed8", fontWeight: 700 }}>{l.promotion ? "PROMO" : "GROS"}</span>
                        {l.prixNormal !== null && l.prixNormal !== undefined && <span> · prix normal <s>{tnd(l.prixNormal)}</s></span>}
                      </div>
                    )}
                  </td>
                  <td className="doc-col-designation" data-titre="Désignation">
                    <input data-l={i} data-c="designation" className="form-control-modern"
                      placeholder={l.type === "libre" ? "Désignation *" : l.type === "article" ? "(libellé de l'article)" : ""}
                      value={l.designation} onChange={(e) => setLigne(i, { designation: e.target.value })} />
                  </td>
                  <td className="doc-col-qte" data-titre="Qté">
                    <input data-l={i} data-c="qte" type="number" step="1" min="0" className="form-control-modern" value={l.quantite}
                      disabled={l.type === "reparation" || l.stockSorti} onChange={(e) => setLigne(i, { quantite: e.target.value })} />
                  </td>
                  {voirTTC && <td className="doc-col-prix" data-titre="PU TTC">
                    <input data-l={i} data-c="puTTC" type="number" step="0.001" min="0" className="form-control-modern" value={l.puTTC} tabIndex={tabTTC}
                      style={f.prixSaisis === "TTC" ? { fontWeight: 600 } : undefined} onChange={(e) => setPrix(i, "ttc", e.target.value)} />
                  </td>}
                  {avance && <td className="doc-col-tva" data-titre="TVA %">
                    {l.type === "article"
                      ? <input className="form-control-modern doc-champ-gris" value={`${Number(l.tauxTVA).toLocaleString("fr-FR")} %`} disabled title="TVA du produit (non modifiable)" />
                      : <TvaInput value={l.tauxTVA} onChange={(v) => setTvaLigne(i, v)} taux={params?.tauxTVAAutorises} />}
                  </td>}
                  {voirHT && <td className="doc-col-prix" data-titre="PU HT">
                    <input data-l={i} data-c="puHT" type="number" step="0.001" min="0" className="form-control-modern" value={l.puHT} tabIndex={tabHT}
                      style={f.prixSaisis === "HT" ? { fontWeight: 600 } : undefined} onChange={(e) => setPrix(i, "ht", e.target.value)} />
                  </td>}
                  {voirRemise && <td className="doc-col-remise" data-titre={`Remise ${l.remiseType === "montant" ? `(DT ${f.prixSaisis})` : "(%)"}`}>
                    <RemiseInput type={l.remiseType} valeur={l.remiseType === "montant" ? l.remiseMontant : l.remisePct} boutonTabIndex={-1}
                      inputProps={{ "data-l": i, "data-c": "remise" }}
                      onChange={(type, v) => setLigne(i, type === "montant" ? { remiseType: "montant", remiseMontant: v, remisePct: 0 } : { remiseType: "pct", remisePct: v, remiseMontant: 0 })} />
                  </td>}
                  <td className="doc-col-total" data-titre="Total TTC">{tnd(calcLigne(l, f.prixSaisis).ttc)}</td>
                  <td className="doc-col-sup">
                    <IconBtn tabIndex={-1} title={`Supprimer la ligne${touches.supprimerLigne ? ` (${libelleTouche(touches.supprimerLigne)})` : ""}`} tone="danger" onClick={() => supprimerLigne(i)}><FaTrash /></IconBtn>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="d-flex gap-2 flex-wrap mb-3">
        <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={() => ajouter("article")}>
          <FaPlus /> Article du stock{touches.article ? ` (${libelleTouche(touches.article)})` : ""}
        </button>
        <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={() => ajouter("libre")}>
          <FaPlus /> Ligne libre{touches.ligneLibre ? ` (${libelleTouche(touches.ligneLibre)})` : ""}
        </button>
        {!avoir && (
          <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={() => setImporter({ texte: "" })} title="Ou Ctrl+V d'un tableau copié dans Excel, directement dans la grille">
            <FaFileExcel /> Coller / importer Excel
          </button>
        )}
        <BoutonModeGrille mode={modeGrille} setMode={setModeGrille} />
      </div>
      {importer && (
        <ImportLignesModal texteInitial={importer.texte} articles={tous} base={f.prixSaisis} onClose={() => setImporter(null)}
          onAjouter={(lis) => {
            const crees = lis.map((li) => li.article).filter((a) => a && !tous.some((x) => x._id === a._id));
            if (crees.length) setNouveaux((n) => [...n, ...crees]);
            const tvaDoc = Number(params?.tauxTVA ?? 19);
            const nouvelles = lis.map((li) => {
              const a = li.article;
              const t = a && a.tauxTVA !== null && a.tauxTVA !== undefined ? Number(a.tauxTVA) : (li.tva ?? tvaDoc);
              // Prix du fichier converti dans la base du document (HT ↔ TTC)
              const pu = li.base === f.prixSaisis ? Number(li.prix) : li.base === "TTC" ? Number(li.prix) / (1 + t / 100) : Number(li.prix) * (1 + t / 100);
              const puR = Math.round(pu * 1000) / 1000;
              return {
                ...ligneVide(a ? "article" : "libre", t, false), stock: a?._id || "", code: a?.code || "", designation: li.designation,
                quantite: li.quantite, prixUnitaire: puR, tauxTVA: t, ...prixDeux(puR, t, f.prixSaisis),
                ...(li.remise ? { remiseType: "pct", remisePct: li.remise } : {}),
              };
            });
            setF((x) => ({ ...x, lignes: [...x.lignes.filter((l) => !estVide(l)), ...nouvelles] }));
            setImporter(null);
          }} />
      )}
      {creation && (
        <ArticleRapideModal texte={creation.texte} usage="vente" onClose={() => setCreation(null)}
          onCreated={(a) => { setNouveaux((n) => [...n, a]); const i = creation.i; setCreation(null); choisirArticle(i, a._id, a); }} />
      )}
      {/* ✅ Remise sur tout le document (répartie sur les lignes avant TVA) */}
      <div className="doc-remise-globale">
        <div className="doc-champ">
          <label>Remise globale {f.remiseGlobaleType === "montant" ? `(DT ${f.prixSaisis})` : "(%)"}</label>
          <RemiseInput type={f.remiseGlobaleType} valeur={f.remiseGlobaleValeur} ariaLabel="Remise globale"
            onChange={(type, v) => setF((x) => ({ ...x, remiseGlobaleType: type, remiseGlobaleValeur: v }))} />
        </div>
      </div>
      <div style={{ textAlign: "right" }} className="mb-3">
        {tot.remise > 0 && (
          <div className="at-muted">Total avant remise : <b>{tnd(tot.avantRemise)}</b> · Remise globale : <b style={{ color: "#dc2626" }}>− {tnd(tot.remise)}</b></div>
        )}
        <div className="at-muted">Total HT : <b>{tnd(tot.ht)}</b> · TVA : <b>{tnd(tot.tva)}</b>{timbre ? <> · Timbre : <b>{tnd(timbre)}</b></> : null}</div>
        <span className="at-total">{avoir ? "Montant" : "Net à payer"} : {tnd(tot.net)}</span>
      </div>
      {f.type === "FACTURE" && (
        <div className="form-check form-switch mb-3">
          <input id="timbre" type="checkbox" role="switch" className="form-check-input" checked={f.appliquerTimbre} onChange={(e) => set("appliquerTimbre", e.target.checked)} />
          <label htmlFor="timbre" className="form-check-label" style={{ fontSize: 13.5 }}>Appliquer le timbre fiscal ({tnd(params?.commerce?.timbreFiscal ?? 1)})</label>
        </div>
      )}
      <div className="row g-3">
        {f.type !== "AVOIR" && (
          <Field label="Conditions de paiement" col="col-12 col-md-6">
            <input className="form-control-modern" placeholder="Ex. : comptant, 30 jours…" value={f.conditionsPaiement} onChange={(e) => set("conditionsPaiement", e.target.value)} />
          </Field>
        )}
        <Field label="Observation" col={f.type !== "AVOIR" ? "col-12 col-md-6" : "col-12"}>
          <input className="form-control-modern" value={f.observation} onChange={(e) => set("observation", e.target.value)} />
        </Field>
      </div>
      </div>
    </FormModal>
  );
};

export default DocumentEditor;
