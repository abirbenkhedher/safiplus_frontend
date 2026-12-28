import { useEffect, useMemo, useRef, useState } from "react";
import { FaPlus, FaBan, FaTag, FaFileInvoice, FaEye, FaPrint, FaKeyboard, FaMoneyBillWave } from "react-icons/fa";
import EtiquettesModal from "../../components/stock/EtiquettesModal";
import {
  getFournisseurs, getReceptionsFournisseur, createReceptionDirecte, facturerReceptionsFournisseur, annulerReception, getParametresAtelier,
  ajouterLignesReception, payerAvanceReception, annulerReglementFournisseur,
} from "../../api/atelier";
import { MODES_FOURNISSEUR } from "./modesFournisseur";
import { useArticles } from "../../hooks/useAtelierRefs";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { Alert, Table, FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { tnd, dateFr, errMsg, askMotif, isoDay, articleLabel } from "../../utils/atelier";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import { confirmer } from "../../utils/dialog";
import { useAuth } from "../../context/AuthContext";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { imprimerBonLivraisonFournisseur } from "../../components/commercial/imprimer";
import FournisseurSelect from "../../components/achats/FournisseurSelect";
import LignesAchatTable from "../../components/achats/LignesAchatTable";
import ChampDestination from "../../components/achats/ChampDestination";
import { r3, puHT, calcDocAchat, changerBase, ligneAchatVide, ligneAchatNeuve } from "../../components/achats/lignesAchat";

// ============================================================
// ✅ BONS DE LIVRAISON FOURNISSEUR — même présentation que les bons de livraison client.
// Chaque livraison entre en stock tout de suite (avec ou sans bon de commande) ;
// à la fin du mois, on coche ceux d'un fournisseur → UNE facture d'achat (brouillon) :
// le stock ne bouge plus, seul le prix peut être corrigé.
// Fiche : Imprimer / PDF · Ajouter des articles · Créer la facture · Étiquettes · Annuler
// ============================================================
const ttcReception = (x) => r3((x.lignes || []).reduce((s, l) => s + Number(l.prixUnitaire) * Number(l.quantite) * (1 + (Number(l.tauxTVA) || 0) / 100), 0));
const nomFournisseur = (x) => x.fournisseurRef?.nom || x.fournisseur || "—";
const cleFournisseur = (x) => String(x.fournisseurRef?._id || x.fournisseurRef || `nom:${x.fournisseur || ""}`);
const aFacturer = (x) => x.statut === "valide" && !x.facture;
const Etat = ({ x }) => (x.statut === "annule" ? <span className="badge-modern badge-modern-danger">Annulé</span>
  : x.facture ? <span className="badge-modern badge-modern-success">Facturé ({x.facture.numero || "brouillon"})</span>
    : <span className="badge-modern badge-modern-warning">À facturer</span>);

// ---------- Saisie (nouveau bon, ou articles ajoutés à un bon existant) ----------
const BonLivraisonEditor = ({ edit, setEdit, articles, optionsArticles, fournisseurs, setFournisseurs, tauxProposes, tvaDefaut, params, busy, onClose, onSave, erreur, onErreurClose }) => {
  const tableRef = useRef(null);
  const zoneRef = useRef(null);
  const touches = raccourcisDe(params, "achat");
  const existant = edit.existant || null;
  const anciennes = existant?.lignes || [];
  const base = edit.prixSaisis || "HT";
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const setLignes = (fn) => setEdit((e) => ({ ...e, lignes: typeof fn === "function" ? fn(e.lignes) : fn }));
  const totNouveau = calcDocAchat(edit.lignes.filter((l) => !ligneAchatVide(l)), "pct", 0, 0);
  const ttcAnciennes = ttcReception({ lignes: anciennes });
  const htAnciennes = r3(anciennes.reduce((s, l) => s + Number(l.prixUnitaire) * Number(l.quantite), 0));
  const focusFournisseur = () => setTimeout(() => zoneRef.current?.querySelector('[data-c="fournisseur"]')?.focus(), 0);
  useEffect(() => {
    const t = setTimeout(() => { if (!edit.fournisseurRef && !existant) focusFournisseur(); else tableRef.current?.focusDebut(); }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useRaccourcis(touches, {
    valider: () => { if (!busy) onSave(); },
    enregistrer: () => { if (!busy) onSave(); },
    article: () => tableRef.current?.ajouter("article"),
    ligneLibre: () => tableRef.current?.ajouter("libre"),
    fournisseur: () => { if (!existant) focusFournisseur(); },
    supprimerLigne: () => tableRef.current?.supprimerActive(),
  });
  const aide = [["valider", "Valider"], ["article", "Article"], ...(existant ? [] : [["fournisseur", "Fournisseur"]]), ["ligneLibre", "Ligne libre"], ["supprimerLigne", "Suppr. ligne"]]
    .filter(([a]) => touches[a]);

  return (
    <FormModal show size="xl" title={existant ? `Ajouter des articles — bon de livraison ${existant.numero}` : "Nouveau bon de livraison fournisseur"}
      onClose={onClose} onSubmit={onSave} busy={busy} submitLabel={existant ? "Ajouter et entrer en stock" : "Créer le bon de livraison"}>
      <div ref={zoneRef} onKeyDown={(e) => { if (e.key === "Enter" && !e.defaultPrevented && ["INPUT", "SELECT"].includes(e.target.tagName)) e.preventDefault(); }}>
        <Alert msg={erreur} onClose={onErreurClose} />
        {aide.length > 0 && (
          <div className="doc-raccourcis" aria-label="Raccourcis clavier">
            <FaKeyboard />
            {aide.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
            <span><kbd>Entrée</kbd> ligne suivante</span>
          </div>
        )}
        {existant ? (
          <div className="row g-3 mb-3">
            <Field label="Fournisseur" col="col-12 col-md-4"><input className="form-control-modern doc-champ-gris" disabled value={nomFournisseur(existant)} /></Field>
            <Field label="Prix saisis" col="col-6 col-md-2">
              <select className="form-control-modern" value={base} onChange={(e) => setEdit((x) => ({ ...x, prixSaisis: e.target.value, lignes: changerBase(x.lignes, e.target.value) }))}>
                <option value="TTC">TTC</option><option value="HT">HT</option>
              </select>
            </Field>
            <Field label="Date" col="col-6 col-md-2"><input className="form-control-modern doc-champ-gris" disabled value={dateFr(existant.date)} /></Field>
            <Field label="N° bon de livraison fournisseur" col="col-6 col-md-3"><input className="form-control-modern doc-champ-gris" disabled value={existant.referenceFournisseur || "—"} /></Field>
          </div>
        ) : (
          <div className="row g-3 mb-3">
            <Field label="Fournisseur" col="col-12 col-md-4">
              <FournisseurSelect fournisseurs={fournisseurs} setFournisseurs={setFournisseurs} value={edit.fournisseurRef}
                selectProps={{ "data-c": "fournisseur" }} onChange={(id) => { set("fournisseurRef", id); if (id) tableRef.current?.focusDebut(); }} />
            </Field>
            <Field label="Prix saisis" col="col-6 col-md-2">
              <select className="form-control-modern" value={base} onChange={(e) => setEdit((x) => ({ ...x, prixSaisis: e.target.value, lignes: changerBase(x.lignes, e.target.value) }))}>
                <option value="TTC">TTC</option><option value="HT">HT</option>
              </select>
            </Field>
            <Field label="Date" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={edit.date} onChange={(e) => set("date", e.target.value)} /></Field>
            <ChampDestination value={edit.destination} onChange={(v) => set("destination", v)} />
            <Field label="N° bon de livraison fournisseur" col="col-6 col-md-3"><input className="form-control-modern" value={edit.referenceFournisseur} onChange={(e) => set("referenceFournisseur", e.target.value)} /></Field>
          </div>
        )}
        <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
          {existant
            ? "Les articles déjà sur ce bon (en gris) sont en stock et ne bougent pas. Seules les nouvelles lignes entrent en stock."
            : "Les articles entrent en stock tout de suite. Ce que vous devez apparaît dans « Ce que je dois » comme « reçu, pas encore facturé », jusqu'à la facture du mois."}
        </div>
        <div className="at-card-title">Lignes</div>
        <LignesAchatTable ref={tableRef} destination={edit.destination || ""} fournisseur={(fournisseurs || []).find((x) => x._id === (edit.fournisseurRef?._id || edit.fournisseurRef)) || null} lignes={edit.lignes} setLignes={setLignes} articles={articles} optionsArticles={optionsArticles}
          base={base} tauxProposes={tauxProposes} tvaDefaut={tvaDefaut} anciennes={anciennes} touches={touches} />
        <div className="mb-3" style={{ textAlign: "right" }}>
          {existant && <div className="at-muted">Déjà sur le bon : <b>{tnd(ttcAnciennes)}</b> TTC · ajouté : <b>{tnd(totNouveau.ttc)}</b> TTC</div>}
          <div className="at-muted">Total HT : <b>{tnd(r3(htAnciennes + totNouveau.ht))}</b> · TVA : <b>{tnd(r3(ttcAnciennes - htAnciennes + totNouveau.tva))}</b></div>
          <span className="at-total">Total TTC : {tnd(r3(ttcAnciennes + totNouveau.ttc))}</span>
        </div>
        {!existant && <Field label="Observation"><input className="form-control-modern" value={edit.observation} onChange={(e) => set("observation", e.target.value)} /></Field>}
      </div>
    </FormModal>
  );
};

const ReceptionsFournisseur = ({ onFactureCreee }) => {
  const peutAnnuler = useAuth().hasPermission("operations_annuler"); // ✅ V1.9 §19
  const articles = useArticles();
  const [fournisseurs, setFournisseurs] = useState([]);
  const [fournisseur, setFournisseur] = useFiltreMemoire("receptions:fournisseur", "");
  const [statut, setStatut] = useFiltreMemoire("receptions:statut", "aFacturer");
  const [search, setSearch] = useFiltreMemoire("receptions:search", "");
  const [rows, setRows] = useState([]);
  const [coches, setCoches] = useState([]); // ids des bons cochés (même fournisseur)
  const [edit, setEditRaw] = useState(null);
  const setEdit = (v) => { if (v && !edit && blockInGlobalView()) return; setEditRaw(v); };
  const [erreurSaisie, setErreurSaisie] = useState(null);
  const [vue, setVue] = useState(null);
  const [avance, setAvance] = useState(null); // { montant, mode, reference, date } : avance sur le bon ouvert
  const [etiquettes, setEtiquettes] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [params, setParams] = useState(null);
  const [tvaDefaut, setTvaDefaut] = useState(19);
  const [tauxProposes, setTauxProposes] = useState([7, 19]);

  const load = () => getReceptionsFournisseur({ fournisseur: fournisseur || undefined, statut: statut || undefined })
    .then((r) => {
      const data = r.data.data || [];
      setRows(data); setCoches([]);
      setVue((v) => (v ? data.find((x) => x._id === v._id) || v : v));
    }).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, [fournisseur, statut]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    getFournisseurs({ actifs: "true" }).then((r) => setFournisseurs(r.data.data)).catch(() => {});
    getParametresAtelier().then((r) => {
      const t = Number(r.data?.data?.tauxTVA); if (t >= 0) setTvaDefaut(t);
      if (Array.isArray(r.data?.data?.tauxTVAAutorises)) setTauxProposes(r.data.data.tauxTVAAutorises);
      setParams(r.data?.data || null);
    }).catch(() => {});
  }, []);
  const baseDefaut = params?.commerce?.prixTTC === false ? "HT" : "TTC";
  const optionsArticles = useMemo(() => articles.map((a) => ({
    value: a._id, code: a.code || "", reference: a.reference || "", label: `${articleLabel(a)} (stock ${a.quantite ?? 0})`,
    affichage: a.reference || a.code || articleLabel(a), // ✅ colonne « Référence » des documents
  })), [articles]);

  const q = search.trim().toLowerCase();
  const affiches = q
    ? rows.filter((x) => `${x.numero} ${nomFournisseur(x)} ${x.referenceFournisseur || ""} ${x.lignes.map((l) => l.designation).join(" ")}`.toLowerCase().includes(q))
    : rows;
  const cochees = rows.filter((x) => coches.includes(x._id));
  const totalCoche = r3(cochees.reduce((s, x) => s + ttcReception(x), 0));
  const cocher = (x, oui) => {
    if (!oui) { setCoches((c) => c.filter((id) => id !== x._id)); return; }
    if (cochees.length && cleFournisseur(cochees[0]) !== cleFournisseur(x)) {
      setMsg({ text: `Une facture par fournisseur : vous avez déjà coché des bons de livraison de ${nomFournisseur(cochees[0])}.` });
      return;
    }
    setCoches((c) => [...c, x._id]);
  };
  const aFacturerDuFournisseur = fournisseur ? rows.filter(aFacturer) : [];

  // « Créer la facture » : une facture d'achat (brouillon) pour les bons choisis
  const facturer = async (liste) => {
    if (!liste.length) return;
    if (!(await confirmer({
      title: "Créer la facture", confirmText: "Créer la facture",
      message: `Créer la facture d'achat de ${nomFournisseur(liste[0])} avec ${liste.length} bon(s) de livraison (≈ ${tnd(r3(liste.reduce((s, x) => s + ttcReception(x), 0)))} TTC) ?\n`
        + "La marchandise est déjà en stock : la facture est créée en brouillon, vérifiez les prix puis finalisez-la (« À crédit » si vous payez plus tard).",
    }))) return;
    setBusy(true);
    try {
      const r = await facturerReceptionsFournisseur(liste.map((x) => x._id));
      setVue(null);
      onFactureCreee?.(r.data.data);
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const nouvelleLigne = () => ligneAchatNeuve(edit?.prixSaisis || baseDefaut, tvaDefaut);
  const nouveau = () => { setErreurSaisie(null); setEdit({ fournisseurRef: fournisseur || "", date: isoDay(), referenceFournisseur: "", observation: "", destination: "", prixSaisis: baseDefaut, lignes: [ligneAchatNeuve(baseDefaut, tvaDefaut)] }); };
  const ajouterArticles = (x) => { setErreurSaisie(null); setVue(null); setEdit({ existant: x, prixSaisis: baseDefaut, lignes: [ligneAchatNeuve(baseDefaut, tvaDefaut)] }); };

  const enregistrer = async () => {
    if (busy) return;
    if (!edit.existant && !edit.fournisseurRef) { setErreurSaisie("Choisissez le fournisseur"); return; }
    const lignes = edit.lignes.filter((l) => !ligneAchatVide(l));
    if (!lignes.length) { setErreurSaisie("Ajoutez au moins un article reçu"); return; }
    if (lignes.some((l) => l.prixUnitaire === "" || l.prixUnitaire === null)) { setErreurSaisie("Indiquez le prix d'achat de chaque article"); return; }
    const corps = lignes.map((l) => ({ stock: l.stock || null, designation: l.designation, quantite: Number(l.quantite), prixUnitaire: Number(puHT(l)), tauxTVA: Number(l.tauxTVA) }));
    setBusy(true); setErreurSaisie(null);
    try {
      const r = edit.existant
        ? await ajouterLignesReception(edit.existant._id, corps)
        : await createReceptionDirecte({ fournisseurRef: edit.fournisseurRef, date: edit.date, referenceFournisseur: edit.referenceFournisseur, observation: edit.observation, destination: edit.destination || "", lignes: corps });
      setEditRaw(null);
      setMsg({ type: "success", text: r.data.message });
      load();
      setVue(r.data.data); // comme en vente : la fiche s'ouvre
    } catch (e) { setErreurSaisie(errMsg(e)); }
    setBusy(false);
  };
  const imprimer = (x) => imprimerBonLivraisonFournisseur(x, params || {});
  const ouvrirEtiquettes = (x) => {
    const lignes = x.lignes.filter((l) => l.stock && articles.some((a) => a._id === String(l.stock)));
    setEtiquettes({ articles: lignes.map((l) => articles.find((a) => a._id === String(l.stock))), quantites: Object.fromEntries(lignes.map((l) => [String(l.stock), l.quantite])) });
  };

  return (
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div className="at-hint" style={{ fontStyle: "normal", margin: 0, maxWidth: 760 }}>
          Chaque livraison d'un fournisseur entre en stock tout de suite, avec ou sans bon de commande. À la fin du mois,
          cochez ses bons de livraison et créez <b>une seule facture d'achat</b>.
        </div>
        <button type="button" className="btn-modern btn-modern-primary" onClick={nouveau}><FaPlus /> Nouveau bon de livraison</button>
      </div>
      {!edit && <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />}

      <div className="row g-3 mb-3">
        <Field label="Fournisseur" col="col-12 col-md-3">
          <select className="form-control-modern" value={fournisseur} onChange={(e) => setFournisseur(e.target.value)}>
            <option value="">Tous</option>
            {fournisseurs.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
          </select>
        </Field>
        <Field label="Statut" col="col-12 col-md-3">
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="aFacturer">À facturer</option>
            <option value="facture">Facturés</option>
            <option value="annule">Annulés</option>
            <option value="">Tous</option>
          </select>
        </Field>
        <Field label="Recherche" col="col-12 col-md-6">
          <input className="form-control-modern" placeholder="N°, fournisseur, n° BL, désignation…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </Field>
      </div>

      {(cochees.length > 0 || aFacturerDuFournisseur.length > 0) && (
        <div className="at-alert at-alert-info mb-3" role="status">
          <span>
            {cochees.length
              ? <>{cochees.length} bon(s) de livraison coché(s) de <b>{nomFournisseur(cochees[0])}</b> · ≈ <b>{tnd(totalCoche)}</b> TTC</>
              : <>Cochez les bons de livraison qui figurent sur la facture du fournisseur.</>}
          </span>
          <span className="d-flex gap-2 flex-wrap">
            {aFacturerDuFournisseur.length > 0 && cochees.length < aFacturerDuFournisseur.length && (
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setCoches(aFacturerDuFournisseur.map((x) => x._id))}>Tout cocher</button>
            )}
            {cochees.length > 0 && (
              <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={() => facturer(cochees)}><FaFileInvoice /> Créer la facture</button>
            )}
          </span>
        </div>
      )}

      <Table rows={affiches} empty={statut === "aFacturer" ? "Aucun bon de livraison à facturer" : "Aucun bon de livraison"} cols={[
        { id: "choix", fixe: true, label: "", render: (x) => (aFacturer(x)
          ? <input type="checkbox" className="form-check-input" aria-label={`Cocher ${x.numero}`} checked={coches.includes(x._id)} onChange={(e) => cocher(x, e.target.checked)} />
          : null) },
        { label: "N°", render: (x) => <b>{x.numero}</b> },
        { label: "Date", render: (x) => dateFr(x.date) },
        { label: "Fournisseur", render: (x) => nomFournisseur(x) },
        { label: "N° BL fournisseur", render: (x) => x.referenceFournisseur || "—" },
        { label: "Bon de commande", render: (x) => (x.commande ? x.commande.numero || "—" : <span className="at-muted">—</span>) },
        { label: "Total TTC", right: true, render: (x) => <b>{tnd(ttcReception(x))}</b> },
        { label: "Reste", right: true, render: (x) => (aFacturer(x)
          ? <span title={x.avance > 0 ? `Avance payée : ${tnd(x.avance)}` : undefined} style={{ color: (x.resteAPayer ?? ttcReception(x)) > 0 ? "#ef4444" : undefined }}>{tnd(x.resteAPayer ?? ttcReception(x))}</span>
          : "—") },
        { label: "Statut", render: (x) => <div className="d-flex gap-1 flex-wrap"><Etat x={x} />{x.avance > 0 && aFacturer(x) && <span className="badge-modern badge-modern-warning">Avance {tnd(x.avance)}</span>}</div> },
        { label: "", render: (x) => <div className="at-actions"><IconBtn title="Ouvrir" onClick={() => setVue(x)}><FaEye /></IconBtn></div> },
      ]} />

      {/* ---------- Fiche du bon de livraison ---------- */}
      {vue && (
        <FormModal show size="xl" title={`Bon de livraison ${vue.numero}`} onClose={() => setVue(null)}>
          <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
          <div className="d-flex flex-wrap gap-2 mb-3">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimer(vue)}><FaPrint /> Imprimer / PDF</button>
            {aFacturer(vue) && (
              <>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => ajouterArticles(vue)}><FaPlus /> Ajouter des articles</button>
                <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={() => facturer([vue])}><FaFileInvoice /> Créer la facture</button>
                {vue.fournisseurRef && (vue.resteAPayer ?? ttcReception(vue)) > 0 && (
                  <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setAvance({ montant: "", mode: "ESPECES", reference: "", date: isoDay() })}><FaMoneyBillWave /> Payer une avance</button>
                )}
              </>
            )}
            {vue.statut !== "annule" && vue.lignes.some((l) => l.stock) && (
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => ouvrirEtiquettes(vue)}><FaTag /> Étiquettes</button>
            )}
            {aFacturer(vue) && (
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={async () => {
                const m = await askMotif("Motif d'annulation du bon de livraison (la marchandise ressort du stock) :");
                if (!m) return;
                try { await annulerReception(vue._id, m); setMsg({ type: "success", text: `${vue.numero} annulé : marchandise sortie du stock` }); setVue(null); load(); } catch (e) { setMsg({ text: errMsg(e) }); }
              }}><FaBan /> Annuler</button>
            )}
          </div>
          <div className="row g-3 mb-3">
            <div className="col-6 col-md-3"><div className="at-stat-label">Statut</div><Etat x={vue} /></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Fournisseur</div><div className="at-stat-value">{nomFournisseur(vue)}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(vue.date)}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Total TTC</div><div className="at-stat-value">{tnd(ttcReception(vue))}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">N° BL fournisseur</div><div className="at-stat-value">{vue.referenceFournisseur || "—"}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Bon de commande</div><div className="at-stat-value">{vue.commande?.numero || "—"}</div></div>
            {aFacturer(vue) && (
              <>
                <div className="col-6 col-md-3"><div className="at-stat-label">Avance payée</div><div className="at-stat-value">{tnd(vue.avance || 0)}</div></div>
                <div className="col-6 col-md-3"><div className="at-stat-label">Reste à payer</div><div className="at-stat-value" style={{ color: "#dc2626" }}>{tnd(vue.resteAPayer ?? ttcReception(vue))}</div></div>
              </>
            )}
          </div>
          {vue.motifAnnulation && <Alert type="warning" msg={`Annulé : ${vue.motifAnnulation}`} />}
          <Table rows={vue.lignes} cols={[
            { label: "Référence", render: (l) => { const a = articles.find((x) => String(x._id) === String(l.stock?._id || l.stock)); const r = l.stock?.reference || a?.reference || a?.code; return r ? <b>{r}</b> : <span className="at-muted">—</span>; } },
            { key: "designation", label: "Désignation" }, { key: "quantite", label: "Qté", right: true },
            { label: "PU HT", right: true, render: (l) => tnd(l.prixUnitaire) }, { label: "TVA", right: true, render: (l) => `${l.tauxTVA} %` },
            { label: "Total HT", right: true, render: (l) => tnd(r3(l.prixUnitaire * l.quantite)) },
            { label: "Total TTC", right: true, render: (l) => <b>{tnd(r3(l.prixUnitaire * l.quantite * (1 + (Number(l.tauxTVA) || 0) / 100)))}</b> },
          ]} />
          {vue.observation && <div className="at-muted">{vue.observation}</div>}
          {(vue.avances || []).length > 0 && (
            <>
              <div className="at-card-title mt-3">Avances au fournisseur</div>
              <Table rows={vue.avances} cols={[
                { label: "N°", render: (a) => <b>{a.numero}</b> },
                { label: "Date", render: (a) => dateFr(a.date) },
                { label: "Mode", render: (a) => `${(MODES_FOURNISSEUR.find(([m]) => m === a.mode) || [a.mode, a.mode])[1]}${a.reference ? ` · ${a.reference}` : ""}` },
                { label: "Montant", right: true, render: (a) => <b>{tnd(a.montant)}</b> },
                { label: "État", render: (a) => (a.statut === "annule" ? <span className="badge-modern badge-modern-danger">Annulée</span>
                  : a.affectations?.length ? <span className="badge-modern badge-modern-success">Reprise par la facture</span>
                    : <span className="badge-modern badge-modern-primary">Payée</span>) },
                { label: "", render: (a) => (peutAnnuler && a.statut !== "annule" && !a.affectations?.length ? (
                  <IconBtn title="Annuler l'avance (chèque rejeté, erreur…)" tone="danger" onClick={async () => {
                    const m = await askMotif("Motif d'annulation de l'avance :");
                    if (!m) return;
                    try { await annulerReglementFournisseur(a._id, m); setMsg({ type: "success", text: `${a.numero} annulée` }); load(); } catch (e) { setMsg({ text: errMsg(e) }); }
                  }}><FaBan /></IconBtn>
                ) : null) },
              ]} />
            </>
          )}
        </FormModal>
      )}

      {edit && (
        <BonLivraisonEditor edit={edit} setEdit={setEditRaw} articles={articles} optionsArticles={optionsArticles} fournisseurs={fournisseurs} setFournisseurs={setFournisseurs}
          tauxProposes={tauxProposes} tvaDefaut={tvaDefaut} params={params} busy={busy} onClose={() => { setEditRaw(null); setErreurSaisie(null); }} onSave={enregistrer}
          erreur={erreurSaisie} onErreurClose={() => setErreurSaisie(null)} nouvelleLigne={nouvelleLigne} />
      )}
      {avance && vue && (
        <FormModal show title={`Avance au fournisseur — ${vue.numero}`} submitLabel="Enregistrer l'avance" busy={busy} onClose={() => setAvance(null)} onSubmit={async () => {
          const montant = Number(avance.montant);
          const max = vue.resteAPayer ?? ttcReception(vue);
          if (!(montant > 0)) { setMsg({ text: "Montant invalide" }); return; }
          if (montant > max + 1e-9) { setMsg({ text: `Au plus ${tnd(max)} (reste sur ce bon)` }); return; }
          setBusy(true);
          try {
            const r = await payerAvanceReception(vue._id, { montant, mode: avance.mode, reference: avance.reference, date: avance.date });
            setAvance(null); setMsg({ type: "success", text: r.data.message }); load();
          } catch (e) { setMsg({ text: errMsg(e) }); }
          setBusy(false);
        }}>
          <Alert msg={msg && msg.type !== "success" ? msg.text : null} onClose={() => setMsg(null)} />
          <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
            Bon de livraison de {tnd(ttcReception(vue))} TTC{vue.avance > 0 ? `, avance déjà payée ${tnd(vue.avance)}` : ""} : reste {tnd(vue.resteAPayer ?? ttcReception(vue))}.
            L'avance sera déduite automatiquement de la facture du mois. En espèces, elle sort de la caisse.
          </div>
          <div className="row g-3">
            <Field label="Montant" col="col-6"><input type="number" min="0" step="0.001" autoFocus className="form-control-modern" value={avance.montant} onChange={(e) => setAvance({ ...avance, montant: e.target.value })} /></Field>
            <Field label="Mode" col="col-6">
              <select className="form-control-modern" value={avance.mode} onChange={(e) => setAvance({ ...avance, mode: e.target.value })}>
                {MODES_FOURNISSEUR.map(([v2, l]) => <option key={v2} value={v2}>{l}</option>)}
              </select>
            </Field>
            {["CHEQUE", "TRAITE", "VIREMENT"].includes(avance.mode) && (
              <Field label="Référence (n° de chèque, virement…)" col="col-6"><input className="form-control-modern" value={avance.reference} onChange={(e) => setAvance({ ...avance, reference: e.target.value })} /></Field>
            )}
            <Field label="Date" col="col-6"><input type="date" className="form-control-modern" value={avance.date} onChange={(e) => setAvance({ ...avance, date: e.target.value })} /></Field>
          </div>
        </FormModal>
      )}
      {etiquettes && <EtiquettesModal articles={etiquettes.articles} quantites={etiquettes.quantites} onClose={() => setEtiquettes(null)} />}
    </>
  );
};

export default ReceptionsFournisseur;
