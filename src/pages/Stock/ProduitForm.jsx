import { useEffect, useMemo, useState } from "react";
import { FaPlus, FaPen, FaChevronDown, FaChevronRight } from "react-icons/fa";
import { createStock, updateStock, genererCodeBarre } from "../../api/stock";
import apiClient from "../../api/client";
import { createTypeArticle } from "../../api/typeArticles";
import { getParametresAtelier } from "../../api/atelier";
import { FormModal, Field, Alert } from "../../components/atelier/ui";
import { tnd, errMsg, nomArticle } from "../../utils/atelier";
import TvaInput from "../../components/common/TvaInput";
import { CodeInput } from "../../components/common/ScanCode";
import ReferenceInput from "../../components/stock/ReferenceInput";
import BoutiquesVente from "../../components/stock/BoutiquesVente";
import { enregistrerBoutiquesVente } from "../../components/stock/boutiquesVenteApi";
import CataloguePicker from "../../components/stock/CataloguePicker";
import { useCatalogue } from "../../hooks/useCatalogue";
import { versTTC, versHT } from "../../utils/tva";
import { useAuth } from "../../context/AuthContext";
import { peutVoirCouts } from "../../utils/droitsCouts";
import { confirmer, informer } from "../../utils/dialog";
import { useReferentielsLocaux } from "../../hooks/useReferentielsLocaux";
import QuickCreateMarqueModal from "../../components/reparations/QuickCreateMarqueModal";
import QuickCreateModeleModal from "../../components/reparations/QuickCreateModeleModal";

// ============================================================
// ✅ Fiche « produit de vente » (espace Commerce) — formulaire SIMPLE
// L'essentiel : désignation, type, code-barres, prix d'achat / de vente, TVA,
// quantité initiale. Le reste (classement famille → modèle, unité, seuil,
// usage « les deux »…) est replié dans « Plus d'options ».
// Sans catégorie choisie, le serveur range le produit dans « Produits ».
// Le prix de vente est enregistré dans la base de saisie de la boutique
// (TTC ou HT, paramètre « prix saisis TTC »).
// ============================================================
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const idOf = (x) => (x && typeof x === "object" ? x._id : x) || "";

const ProduitForm = ({ stock, referentiels: referentielsRecus, onClose, onSaved, codeInitial = "", onReferentielsChange, modele: modeleRecu = null }) => {
  const isEdit = !!stock;
  // ✅ ADMIN ou permission « Modifier tous les champs d'un produit » : rien n'est grisé
  const { isAdmin, hasPermission, hasAnyPermission, orgBoutiques = [] } = useAuth();
  // ✅ Marque / modèle : créer ou modifier sans quitter le formulaire
  const [referentiels, majReferentiel] = useReferentielsLocaux(referentielsRecus, onReferentielsChange);
  const peutCreerCatalogue = hasAnyPermission(["marques", "modeles", "reparations", "stock"]);
  const [quickMarque, setQuickMarque] = useState(null); // null = fermé, {} = création, {marque} = modification
  const [quickModele, setQuickModele] = useState(null);
  const [toutesBoutiques, setToutesBoutiques] = useState(false); // ✅ §2.4
  const [boutiquesVente, setBoutiquesVente] = useState(null); // ✅ boutiques où l'article est vendu (null = inchangé)
  const peutTout = isAdmin() || hasPermission("stock_modifier_tout");
  const voitCouts = peutVoirCouts(hasPermission); // ✅ §3.1
  const verrou = isEdit && !peutTout; // classement, quantité, CMP
  const [params, setParams] = useState(null);
  const [types, setTypes] = useState(referentiels.typesArticle || []);
  const [nouveauType, setNouveauType] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const categorieInit = referentiels.categories.find((c) => c._id === idOf(stock?.categorie));
  const [options, setOptions] = useState(false);
  const catalogue = useCatalogue(); // ✅ §2.3 (champ masqué si désactivé)
  const [f, setF] = useState({
    // Ancien produit sans désignation : on part de son nom actuel (Type + Marque + Modèle)
    designation: stock ? nomArticle(stock) : "",
    famille: categorieInit ? idOf(categorieInit.famille) : "",
    categorie: idOf(stock?.categorie),
    typeArticle: idOf(stock?.typeArticle),
    objet: idOf(stock?.objet),
    marque: idOf(stock?.marque),
    modele: idOf(stock?.modele),
    code: stock?.code || String(codeInitial || "").toUpperCase(),
    reference: stock?.reference || "",
    catalogue: idOf(stock?.catalogue), // ✅ §2.3
    quantiteFiche: stock?.quantite ?? 0,
    cmp: stock?.cmp ?? "",
    unite: stock?.unite || "pièce",
    usage: stock?.usage === "mixte" ? "mixte" : "vente",
    tauxTVA: stock?.tauxTVA ?? "",
    // ✅ §2.8 origine du taux : suit sa catégorie | mis à la main | exonéré (anciens articles : à la main)
    tvaSource: stock ? (stock.tvaSource || "article") : "categorie",
    prixAchat: "",
    prixAchatTTC: "",
    prixReparation: stock?.prixIndicatif ?? "",
    prixGros: stock?.prixGros ?? "", // ✅ clients revendeurs (même base que le prix de vente)
    puHT: "",
    puTTC: "",
    quantite: "",
    seuilAlerte: stock?.seuilAlerte ?? 2,
    observation: stock?.observation || "",
  });
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  // ✅ « Ajouter ici » : copie de la fiche de même référence d'une autre boutique (tout reste modifiable)
  const [modele, setModele] = useState(isEdit ? null : modeleRecu); // { source: { nom }, fiche }
  const [modeleApplique, setModeleApplique] = useState(false);
  const [suggestion, setSuggestion] = useState(null); // référence tapée qui existe ailleurs / ici

  useEffect(() => {
    getParametresAtelier().then((r) => {
      const p = r.data.data;
      setParams(p);
      // Prix de vente existant (anciens articles : prix unique) : converti dans les deux bases
      if (stock) {
        const t = Number(stock.tauxTVA ?? p.tauxTVA ?? 0);
        const prix = Number(stock.prixVente ?? stock.prixIndicatif ?? 0);
        setF((x) => (p.prixTTC === false
          ? { ...x, puHT: prix, puTTC: r3(prix * (1 + t / 100)) }
          : { ...x, puTTC: prix, puHT: r3(prix / (1 + t / 100)) }));
      }
    }).catch((e) => setErr(errMsg(e)));
  }, [stock]);

  useEffect(() => {
    if (!modele?.fiche || modeleApplique || !params) return;
    const m = modele.fiche;
    const t = Number(m.tauxTVA ?? 0);
    const prix = Number(m.prixVente ?? m.prixIndicatif ?? 0);
    const cat = referentiels.categories.find((c) => c._id === idOf(m.categorie));
    setF((x) => ({
      ...x,
      designation: m.designation || x.designation, famille: cat ? idOf(cat.famille) : x.famille,
      categorie: idOf(m.categorie), typeArticle: idOf(m.typeArticle), objet: idOf(m.objet), marque: idOf(m.marque), modele: idOf(m.modele),
      code: m.code || x.code, reference: m.reference || x.reference, catalogue: idOf(m.catalogue), unite: m.unite || x.unite,
      usage: m.usage === "mixte" ? "mixte" : "vente", tvaSource: m.tvaSource || "article", tauxTVA: m.tauxTVA ?? x.tauxTVA,
      ...(params.prixTTC === false ? { puHT: prix, puTTC: r3(prix * (1 + t / 100)) } : { puTTC: prix, puHT: r3(prix / (1 + t / 100)) }),
      ...(m.prixAchat !== null && m.prixAchat !== undefined ? { prixAchat: r3(m.prixAchat), prixAchatTTC: versTTC(r3(m.prixAchat), t) } : {}),
      prixReparation: m.prixIndicatif ?? x.prixReparation, prixGros: m.prixGros ?? x.prixGros, seuilAlerte: m.seuilAlerte ?? x.seuilAlerte, observation: m.observation || x.observation,
    }));
    setModeleApplique(true); setSuggestion(null);
  }, [modele, modeleApplique, params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ref = String(f.reference || "").trim();
    if (isEdit || modele || ref.length < 2) { setSuggestion(null); return undefined; } // eslint-disable-line react-hooks/set-state-in-effect
    const t = setTimeout(() => {
      apiClient.get("/stock/boutiques/modele", { params: { reference: ref } })
        .then((r) => setSuggestion(r.data?.data?.fiche || r.data?.data?.dejaIci ? { ...r.data.data, ref } : null)).catch(() => setSuggestion(null));
    }, 500);
    return () => clearTimeout(t);
  }, [f.reference, isEdit, modele]);

  // ✅ §2.8 Taux de la catégorie (niveau du catalogue, sinon type d'article) ; null = non renseigné (0 %)
  const [tauxCat, setTauxCat] = useState(null);
  useEffect(() => {
    let actif = true;
    apiClient.get("/stock/tva/categorie", { params: { catalogue: f.catalogue || undefined, typeArticle: f.typeArticle || undefined } })
      .then((r) => { if (actif) setTauxCat(r.data?.data || null); }).catch(() => {});
    return () => { actif = false; };
  }, [f.catalogue, f.typeArticle]);
  const tva = f.tvaSource === "exonere" ? 0 : f.tvaSource === "categorie" ? Number(tauxCat?.taux ?? 0) : Number(f.tauxTVA || 0);
  const setHT = (v) => setF((x) => ({ ...x, puHT: v, puTTC: v === "" ? "" : r3(Number(v) * (1 + tva / 100)) }));
  const setTTC = (v) => setF((x) => ({ ...x, puTTC: v, puHT: v === "" ? "" : r3(Number(v) / (1 + tva / 100)) }));
  const setTVA = (v) => setF((x) => {
    const t = Number(v || 0);
    return { ...x, tauxTVA: v, tvaSource: "article", puTTC: x.puHT === "" ? x.puTTC : r3(Number(x.puHT) * (1 + t / 100)), prixAchatTTC: versTTC(x.prixAchat, t) };
  });
  const setAchatHT = (v) => setF((x) => ({ ...x, prixAchat: v, prixAchatTTC: versTTC(v, tva) }));
  const setAchatTTC = (v) => setF((x) => ({ ...x, prixAchatTTC: v, prixAchat: versHT(v, tva) }));
  const tvaFigee = !!stock?.tvaVerrouillee && !peutTout;
  const ttcDe = (ht) => (ht === null || ht === undefined ? null : r3(Number(ht) * (1 + tva / 100)));
  // ✅ CMP saisi en TTC (le HT, enregistré, se calcule)
  const [cmpTTC, setCmpTTC] = useState(() => (stock?.cmp !== null && stock?.cmp !== undefined ? String(ttcDe(stock.cmp)) : ""));
  const changerCmpTTC = (v) => { setCmpTTC(v); set("cmp", v === "" ? "" : versHT(v, tva)); };

  // Cascade famille → catégories ; objet → marques ; marque → modèles
  const categories = useMemo(() => (f.famille
    ? referentiels.categories.filter((c) => idOf(c.famille) === f.famille)
    : referentiels.categories), [referentiels.categories, f.famille]);
  const marques = useMemo(() => (f.objet
    ? referentiels.marques.filter((m) => !m.objet || idOf(m.objet) === f.objet)
    : referentiels.marques), [referentiels.marques, f.objet]);
  const modeles = useMemo(() => (f.marque
    ? referentiels.modeles.filter((m) => !m.marque || idOf(m.marque) === f.marque)
    : referentiels.modeles), [referentiels.modeles, f.marque]);

  // Marge (sur le HT) : coût = CMP (fiche existante) ou prix d'achat saisi
  const cout = isEdit
    ? (f.cmp !== "" && f.cmp !== null ? Number(f.cmp) : stock.dernierCoutAchat ?? null)
    : (f.prixAchat === "" ? null : Number(f.prixAchat));
  const ht = f.puHT === "" ? null : Number(f.puHT);
  const marge = cout !== null && ht !== null ? r3(ht - cout) : null;
  const tauxMarque = marge !== null && ht ? Math.round((marge / ht) * 1000) / 10 : null;

  const creerType = async () => {
    const nom = String(nouveauType || "").trim();
    if (!nom) return;
    try {
      const r = await createTypeArticle(nom);
      const t = r.data.data;
      setTypes((l) => (l.some((x) => x._id === t._id) ? l : [...l, t]));
      set("typeArticle", t._id);
      setNouveauType(null);
    } catch (e) { setErr(errMsg(e)); }
  };

  const save = async () => {
    if (!f.designation.trim()) { setErr("La désignation est obligatoire (ex. : Chargeur Samsung 25W)"); return; }
    if (!f.typeArticle) { setErr("Le type de produit est obligatoire"); return; }
    if (f.puHT === "" && f.puTTC === "") { setErr("Le prix de vente est obligatoire"); return; }
    setBusy(true); setErr(null);
    try {
      const prixVente = params?.prixTTC === false ? Number(f.puHT) : Number(f.puTTC);
      const commun = {
        designation: f.designation.trim(),
        ...(catalogue.actif ? { catalogue: f.catalogue || null } : {}),
        code: f.code || null, reference: f.reference.trim(), unite: f.unite || "pièce", usage: f.usage, commissionActive: false,
        // ✅ §2.8 suit sa catégorie / exonéré / taux mis à la main (« 0 % voulu » compris)
        ...(tvaFigee ? {} : f.tvaSource === "article" ? { tvaSource: "article", tauxTVA: Number(f.tauxTVA) || 0 } : { tvaSource: f.tvaSource }),
        prixVente,
        // Prix de réparation (indicatif) : seulement pour un produit aussi utilisé en réparation
        ...(f.usage === "mixte" ? { prixIndicatif: Number(f.prixReparation) || 0 } : {}),
        prixGros: f.prixGros === "" || f.prixGros === null ? null : Number(f.prixGros),
        seuilAlerte: Number(f.seuilAlerte) || 0, observation: f.observation,
      };
      let r;
      // ✅ §2.2 Nom très proche d'un article existant : on demande avant de créer un doublon
      const envoyer = async (extra) => {
        try { return await envoyerUneFois(extra); } catch (e) {
          if (e?.response?.data?.code !== "DESIGNATION_PROCHE") throw e;
          const ok = await confirmer({ title: "Article déjà existant ?", message: e.response.data.message, confirmText: "Oui, c'est un autre produit", cancelText: "Non, annuler" });
          if (!ok) return null;
          return envoyerUneFois({ confirmerDoublon: true });
        }
      };
      const envoyerUneFois = async (extra = {}) => {
        if (isEdit) {
          const complet = peutTout ? {
            ...(f.categorie ? { categorie: f.categorie } : {}),
            typeArticle: f.typeArticle, objet: f.objet || null, marque: f.marque || null, modele: f.modele || null,
            ...(Number(f.quantiteFiche) !== Number(stock.quantite) ? { quantite: Number(f.quantiteFiche) || 0, motif: "Correction depuis la fiche produit" } : {}),
            ...(String(f.cmp) !== String(stock.cmp ?? "") ? { cmp: f.cmp === "" ? null : Number(f.cmp) } : {}),
          } : {};
          return updateStock(stock._id, { ...commun, ...complet, ...extra, ...(toutesBoutiques ? { toutesBoutiques: true } : {}) });
        }
        // ✅ Copie d'une autre boutique (même référence) : créée avec SON nom et SON classement
        //    (le contrôle « même référence = même produit » passe), puis vos changements appliqués à cette fiche
        const copie = modele?.fiche && f.reference.trim() === String(modele.fiche.reference || "") ? modele.fiche : null;
        const identite = copie
          ? { designation: copie.designation, categorie: idOf(copie.categorie) || null, typeArticle: idOf(copie.typeArticle), objet: idOf(copie.objet) || null, marque: idOf(copie.marque) || null, modele: idOf(copie.modele) || null, qualite: idOf(copie.qualite) || null }
          : { categorie: f.categorie || null, typeArticle: f.typeArticle, objet: f.objet || null, marque: f.marque || null, modele: f.modele || null };
        const cree = await createStock({
          ...commun, ...extra, ...identite,
          quantite: Number(f.quantite) || 0,
          ...(f.prixAchat !== "" ? { coutUnitaire: Number(f.prixAchat) } : {}),
        });
        if (copie && cree?.data?.data?._id) {
          const voulu = { designation: f.designation.trim(), categorie: f.categorie || null, typeArticle: f.typeArticle, objet: f.objet || null, marque: f.marque || null, modele: f.modele || null };
          const change = Object.fromEntries(Object.entries(voulu).filter(([k, v]) => String(v || "") !== String(identite[k] || "")));
          if (Object.keys(change).length) {
            try { const u = await updateStock(cree.data.data._id, { ...change, confirmerDoublon: true }); return u; } catch (e2) {
              informer({ title: "Produit ajouté", message: `Le produit est ajouté avec le nom et le classement de l'autre boutique ; vos changements n'ont pas pu être appliqués : ${errMsg(e2)}`, variant: "warning" });
            }
          }
        }
        return cree;
      };
      r = await envoyer();
      if (r === null) { setBusy(false); return; }
      if (r?.data?.propagation) informer({ title: "Autres boutiques", message: r.data.message, variant: r.data.propagation.modifies ? "success" : "info" });
      await enregistrerBoutiquesVente(r?.data?.data?._id || stock?._id, boutiquesVente);
      onSaved(r?.data?.data || null);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  const sel = (k, list, placeholder, disabled) => (
    <select className="form-control-modern" value={f[k]} disabled={disabled} onChange={(e) => set(k, e.target.value)}>
      <option value="">{placeholder}</option>
      {list.map((x) => <option key={x._id} value={x._id}>{x.nom}</option>)}
    </select>
  );

  // ✅ Liste + boutons « + » (créer) et crayon (modifier l'élément choisi)
  const btnMini = { width: 38, flexShrink: 0, padding: 0, display: "flex", alignItems: "center", justifyContent: "center" };
  const selAvecActions = (k, list, placeholder, disabled, { onCreate, onEdit, createLabel, editLabel }) => (
    <div className="d-flex gap-1">
      <div style={{ flex: 1, minWidth: 0 }}>{sel(k, list, placeholder, disabled)}</div>
      {!disabled && onEdit && f[k] && (
        <button type="button" className="btn-modern btn-modern-outline" style={btnMini} title={editLabel} aria-label={editLabel} onClick={onEdit}>
          <FaPen size={11} />
        </button>
      )}
      {!disabled && onCreate && (
        <button type="button" className="btn-modern btn-modern-outline" style={btnMini} title={createLabel} aria-label={createLabel} onClick={onCreate}>
          <FaPlus size={11} />
        </button>
      )}
    </div>
  );

  const marqueEnregistree = (m) => {
    if (!m?._id) return;
    majReferentiel("marques", m);
    setF((x) => ({ ...x, objet: idOf(m.objet) || x.objet, marque: m._id, modele: x.marque === m._id ? x.modele : "" }));
  };
  const modeleEnregistre = (m) => {
    if (!m?._id) return;
    majReferentiel("modeles", m);
    const marque = idOf(m.marque);
    const objetMarque = idOf(referentiels.marques.find((x) => x._id === marque)?.objet);
    setF((x) => ({ ...x, objet: objetMarque || x.objet, marque: marque || x.marque, modele: m._id }));
  };

  return (
    <FormModal show size="lg" title={isEdit ? "Modifier le produit" : "Nouveau produit"} onClose={onClose} onSubmit={save} busy={busy}
      enforceFocus={false} keyboard={!quickMarque && !quickModele}>
      <Alert msg={err} onClose={() => setErr(null)} />
      {modele?.fiche && (
        <div className="at-alert at-alert-info mb-2">
          <span>Copie de la fiche de <b>{modele.source?.nom}</b> (même référence <b>{modele.fiche.reference}</b>, sans transfert). Tout reste modifiable :
            saisissez la quantité de cette boutique ; le nom et le classement changés ne s'appliquent qu'ici.</span>
        </div>
      )}
      {!modele && suggestion?.fiche && (
        <div className="at-alert at-alert-warning mb-2">
          <span>La référence <b>{suggestion.ref}</b> existe à <b>{suggestion.source?.nom}</b> (« {suggestion.fiche.designation} »).</span>
          <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => { setModele(suggestion); setModeleApplique(false); }}>Reprendre sa fiche</button>
        </div>
      )}
      {!modele && suggestion?.dejaIci && (
        <div className="at-alert at-alert-warning mb-2"><span>La référence <b>{suggestion.ref}</b> existe déjà dans cette boutique (« {suggestion.dejaIci.designation} »).</span></div>
      )}
      {/* ✅ §2.4 Même modification dans les autres boutiques (fiches de même référence) */}
      {isEdit && isAdmin() && orgBoutiques.length > 1 && (
        <label className="d-flex align-items-center gap-2 mt-2" style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={toutesBoutiques} onChange={(e) => setToutesBoutiques(e.target.checked)} />
          Appliquer aussi le nom et le classement dans les autres boutiques (même référence ; le stock de chaque boutique ne change pas)
        </label>
      )}

      <BoutiquesVente stockId={stock?._id || null} onChange={setBoutiquesVente} style={{ marginTop: 8, marginBottom: 12 }} />

      <div className="row g-3 mb-3">
        <Field label="Désignation *" col="col-12 col-md-7" hint="Le nom qui apparaît sur le ticket et la facture">
          <input className="form-control-modern" autoFocus={!isEdit} placeholder="Ex. : Chargeur Samsung 25W" value={f.designation} onChange={(e) => set("designation", e.target.value)} />
        </Field>
        <Field label="Type *" col="col-12 col-md-5" hint="Ex. : Coque, Chargeur, Câble…">
          {nouveauType === null ? (
            <div className="d-flex gap-2">
              {sel("typeArticle", types, "— Type —", verrou)}
              {!verrou && <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Nouveau type" onClick={() => setNouveauType("")}><FaPlus /></button>}
            </div>
          ) : (
            <div className="d-flex gap-2">
              <input className="form-control-modern" autoFocus placeholder="Nom du type" value={nouveauType} onChange={(e) => setNouveauType(e.target.value)} />
              <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={creerType}>OK</button>
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setNouveauType(null)}>×</button>
            </div>
          )}
        </Field>
        {catalogue.actif && (
          <Field label="Classement (collection › famille › catégorie › sous-catégorie)" col="col-12" hint="Facultatif, à n'importe quel niveau : pour retrouver l'article et pour les statistiques">
            <CataloguePicker noeuds={catalogue.noeuds} niveaux={catalogue.niveaux} value={f.catalogue} onChange={(v) => set("catalogue", v)} />
          </Field>
        )}
        <Field label="Code-barres" col="col-12 col-md-4" hint="Facultatif : scannez (douchette ou 📷), écrivez-le ou « Générer »">
          <CodeInput value={f.code} onChange={(v) => set("code", v)} onGenerer={async () => (await genererCodeBarre()).data.data.code} />
        </Field>
        <Field label="Référence interne" col="col-12 col-md-4" hint={stock?._id ? "Unique ; vide = inchangée" : "Proposée : plus grande référence de la société + 1 (modifiable)"}>
          <ReferenceInput value={f.reference} onChange={(v) => set("reference", v)} typeArticle={f.typeArticle} existante={stock?.reference || ""} />
        </Field>
        <Field label="TVA" col="col-12 col-md-4" hint={tvaFigee ? "Figée : le produit a déjà eu des mouvements"
          : f.tvaSource === "categorie" ? (tauxCat ? `Taux de « ${tauxCat.nom} »` : "Catégorie sans taux : 0 % par défaut (non renseigné)")
            : f.tvaSource === "exonere" ? "Exonéré : 0 %" : "Taux propre à cet article (exception)"}>
          <div className="d-flex gap-2">
            <select className="form-control-modern" style={{ maxWidth: 190 }} value={f.tvaSource} disabled={tvaFigee}
              onChange={(e) => { const v = e.target.value; setF((x) => ({ ...x, tvaSource: v, tauxTVA: v === "article" ? (x.tauxTVA === "" ? String(tva) : x.tauxTVA) : x.tauxTVA })); }}>
              <option value="categorie">Taux de la catégorie ({tauxCat ? `${tauxCat.taux} %` : "0 %"})</option>
              <option value="article">Taux de cet article</option>
              <option value="exonere">Exonéré</option>
            </select>
            {f.tvaSource === "article" && <TvaInput value={f.tauxTVA} onChange={setTVA} taux={params?.tauxTVAAutorises} locked={tvaFigee} />}
          </div>
        </Field>
        {isEdit ? (
          <Field label="En stock" col="col-6 col-md-2" hint={verrou ? "Ajustez depuis la liste ou par un achat" : "Correction tracée (ajustement)"}>
            <input type="number" min="0" step="1" className="form-control-modern" disabled={verrou}
              value={verrou ? stock.quantite : f.quantiteFiche} onChange={(e) => set("quantiteFiche", e.target.value)} />
          </Field>
        ) : (
          <Field label="Quantité initiale" col="col-6 col-md-2">
            <input type="number" min="0" step="1" className="form-control-modern" placeholder="0" value={f.quantite} onChange={(e) => set("quantite", e.target.value)} />
          </Field>
        )}
      </div>

      <div className="at-card-title">Prix</div>
      <div className="row g-3 mb-2">
        {isEdit && verrou && (
          <Field label="Prix d'achat moyen TTC" col="col-12 col-md-6" hint={<>{stock.cmp !== null && stock.cmp !== undefined ? `HT : ${tnd(stock.cmp)} · ` : ""}Mis à jour par les entrées en stock et factures d'achat</>}>
            <input className="form-control-modern" disabled style={{ fontWeight: 700 }} value={stock.cmp !== null && stock.cmp !== undefined ? `${tnd(ttcDe(stock.cmp))} TTC` : "non valorisé"} />
          </Field>
        )}
        {isEdit && !verrou && (
          <Field label="Prix d'achat moyen (CMP) TTC" col="col-12 col-md-6"
            hint={<>HT : {f.cmp === "" ? "—" : tnd(f.cmp)} · Correction historisée ; s'applique aux prochaines ventes</>}>
            <input type="number" min="0" step="0.001" className="form-control-modern" style={{ fontWeight: 700 }} placeholder="non valorisé" value={cmpTTC} onChange={(e) => changerCmpTTC(e.target.value)} />
          </Field>
        )}
        {!isEdit && voitCouts && (
          <>
            <Field label="Prix d'achat TTC" col="col-6 col-md-3">
              <input type="number" min="0" step="0.001" className="form-control-modern" value={f.prixAchatTTC} style={{ fontWeight: 700 }} onChange={(e) => setAchatTTC(e.target.value)} />
            </Field>
            <Field label="Prix d'achat HT" col="col-6 col-md-3">
              <input type="number" min="0" step="0.001" className="form-control-modern" value={f.prixAchat} onChange={(e) => setAchatHT(e.target.value)} />
            </Field>
          </>
        )}
        <Field label="Prix de vente TTC *" col="col-6 col-md-3">
          <input type="number" min="0" step="0.001" className="form-control-modern" value={f.puTTC} style={{ fontWeight: 700 }} onChange={(e) => setTTC(e.target.value)} />
        </Field>
        <Field label="Prix de vente HT" col="col-6 col-md-3">
          <input type="number" min="0" step="0.001" className="form-control-modern" value={f.puHT} onChange={(e) => setHT(e.target.value)} />
        </Field>
      </div>
      <div className="at-muted mb-3" style={{ fontSize: 12.5 }}>
        Marge unitaire HT : <b style={{ color: marge !== null && marge < 0 ? "#ef4444" : undefined }}>{marge !== null ? tnd(marge) : "—"}</b>
        {tauxMarque !== null ? ` (${tauxMarque} %)` : ""}
        {" · "}Prix enregistré en {params?.prixTTC === false ? "HT" : "TTC"}, modifiable au moment de la vente.
      </div>
      {/* ✅ Prix de gros : appliqué automatiquement aux clients « revendeur » (facultatif) */}
      <div className="row g-3 mb-3">
        <Field label={`Prix de gros ${params?.prixTTC === false ? "HT" : "TTC"} (revendeurs)`} col="col-6 col-md-3"
          hint={f.prixGros !== "" && Number(f.prixGros) >= Number(params?.prixTTC === false ? f.puHT : f.puTTC) && (f.puTTC !== "" || f.puHT !== "") ? "⚠ pas plus bas que le prix de vente" : "Vide = pas de prix de gros"}>
          <input type="number" min="0" step="0.001" className="form-control-modern" value={f.prixGros} placeholder="Facultatif" onChange={(e) => set("prixGros", e.target.value)} />
        </Field>
      </div>

      {/* ✅ Le détail, seulement si on en a besoin */}
      <button type="button" className="btn-modern btn-modern-outline btn-sm mb-3" onClick={() => setOptions((o) => !o)}>
        {options ? <FaChevronDown /> : <FaChevronRight />} Plus d'options (classement, seuil, usage…)
      </button>
      {options && (
        <>
          <div className="row g-3 mb-3">
            <Field label="Usage" col="col-12 col-md-4">
              <select className="form-control-modern" value={f.usage} onChange={(e) => set("usage", e.target.value)}>
                <option value="vente">🛒 Produit de vente</option>
                <option value="mixte">🔁 Vente + réparation</option>
              </select>
            </Field>
            {f.usage === "mixte" && (
              <Field label="Prix de réparation (indicatif) TTC" col="col-12 col-md-4">
                <input type="number" min="0" step="0.001" className="form-control-modern" value={f.prixReparation} onChange={(e) => set("prixReparation", e.target.value)} />
              </Field>
            )}
            <Field label="Unité" col="col-6 col-md-2"><input className="form-control-modern" value={f.unite} onChange={(e) => set("unite", e.target.value)} /></Field>
            <Field label="Seuil d'alerte" col="col-6 col-md-2">
              <input type="number" min="0" step="1" className="form-control-modern" value={f.seuilAlerte} onChange={(e) => set("seuilAlerte", e.target.value)} />
            </Field>
          </div>
          <div className="row g-3 mb-3">
            {/* ✅ Classement de l'ATELIER (réparations) : seulement pour un article aussi utilisé en réparation */}
            {f.usage !== "vente" && <Field label="Famille atelier (réparations)" col="col-12 col-md-4">
              <select className="form-control-modern" value={f.famille} disabled={verrou}
                onChange={(e) => setF((x) => ({ ...x, famille: e.target.value, categorie: "" }))}>
                <option value="">Toutes les familles</option>
                {(referentiels.familles || []).map((x) => <option key={x._id} value={x._id}>{x.nom}</option>)}
              </select>
            </Field>}
            {f.usage !== "vente" && <Field label="Catégorie atelier (réparations)" col="col-12 col-md-4" hint={!isEdit ? "Vide : « Produits »" : undefined}>{sel("categorie", categories, "— Produits (par défaut) —", verrou)}</Field>}
            <Field label="Objet (appareil)" col="col-12 col-md-4">{sel("objet", referentiels.objets, "— Aucun —", verrou)}</Field>
            <Field label="Marque" col="col-12 col-md-4">{selAvecActions("marque", marques, "— Aucune —", verrou, {
              onCreate: peutCreerCatalogue ? () => setQuickMarque({}) : null,
              onEdit: hasPermission("marques") ? () => setQuickMarque({ marque: referentiels.marques.find((m) => m._id === f.marque) }) : null,
              createLabel: "Créer une nouvelle marque", editLabel: "Modifier cette marque",
            })}</Field>
            <Field label="Modèle" col="col-12 col-md-4">{selAvecActions("modele", modeles, "— Aucun —", verrou, {
              onCreate: peutCreerCatalogue ? () => setQuickModele({}) : null,
              onEdit: hasPermission("modeles") ? () => setQuickModele({ modele: referentiels.modeles.find((m) => m._id === f.modele) }) : null,
              createLabel: "Créer un nouveau modèle", editLabel: "Modifier ce modèle",
            })}</Field>
            <Field label="Observation" col="col-12 col-md-4"><input className="form-control-modern" value={f.observation} onChange={(e) => set("observation", e.target.value)} /></Field>
          </div>
          {verrou && <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>Le classement d'un produit existant n'est modifiable qu'avec la permission « Modifier tous les champs d'un produit ».</div>}
        </>
      )}
      {/* ✅ Création / modification rapide (portail au-dessus du formulaire) */}
      <QuickCreateMarqueModal
        show={!!quickMarque}
        onClose={() => setQuickMarque(null)}
        objets={referentiels.objets || []}
        defaultObjetId={f.objet}
        marque={quickMarque?.marque || null}
        onCreated={marqueEnregistree}
      />
      <QuickCreateModeleModal
        show={!!quickModele}
        onClose={() => setQuickModele(null)}
        marques={quickModele?.modele ? referentiels.marques : marques}
        defaultMarqueId={f.marque}
        modele={quickModele?.modele || null}
        onCreated={modeleEnregistre}
      />
    </FormModal>
  );
};

export default ProduitForm;
