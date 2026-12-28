import { useEffect, useMemo, useRef, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaPlus, FaCheck, FaBan, FaEdit, FaEye, FaTrash, FaFileInvoice, FaPrint, FaTruck, FaTag, FaKeyboard } from "react-icons/fa";
import EtiquettesModal from "../../components/stock/EtiquettesModal";
import {
  getFournisseurs, getCommandesFournisseur, createCommandeFournisseur, updateCommandeFournisseur,
  deleteCommandeFournisseur, validerCommandeFournisseur, annulerCommandeFournisseur, facturerCommandeFournisseur,
  getCommandeFournisseur, receptionnerCommande, annulerReception, getParametresAtelier,
} from "../../api/atelier";
import FournisseurSelect from "../../components/achats/FournisseurSelect";
import LignesAchatTable from "../../components/achats/LignesAchatTable";
import ChampDestination from "../../components/achats/ChampDestination";
import { calcDocAchat, changerBase, ligneAchatVide, ligneAchatNeuve, puHT } from "../../components/achats/lignesAchat";
import { useArticles } from "../../hooks/useAtelierRefs";
import { Alert, Table, FormModal, Field, PeriodeFilter, IconBtn } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, errMsg, askMotif, isoDay, articleLabel } from "../../utils/atelier";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import { imprimerBonCommandeFournisseur } from "../../components/commercial/imprimer";
import { confirmer } from "../../utils/dialog";
import { blockInGlobalView } from "../../utils/boutiqueStorage";

// ============================================================
// ✅ BONS DE COMMANDE FOURNISSEUR — même présentation que les bons de commande client :
// liste (N° · Date · Fournisseur · Total TTC · Statut · Ouvrir), fiche avec les boutons
// (Imprimer / PDF · Modifier · Finaliser · Supprimer · Créer le bon de livraison ·
// Créer la facture · Annuler), saisie en tableau identique aux documents de vente.
// Un bon de commande ne touche ni au stock ni à l'argent.
// ============================================================
const STATUTS = {
  brouillon: ["gray", "Brouillon"], valide: ["primary", "Finalisé (envoyé)"], recue: ["success", "Livré"], annulee: ["danger", "Annulé"],
};
const Badge = ({ s, partiel }) => {
  const [c, l] = STATUTS[s] || ["gray", s];
  return (
    <>
      <span className={`badge-modern badge-modern-${c}`}>{l}</span>
      {partiel && s === "valide" && <span className="badge-modern badge-modern-warning ms-1">Livré en partie</span>}
    </>
  );
};

// ---------- Saisie ----------
const CommandeEditor = ({ edit, setEdit, articles, optionsArticles, fournisseurs, setFournisseurs, tauxProposes, tvaDefaut, params, busy, erreur, onErreurClose, onClose, onSave }) => {
  const tableRef = useRef(null);
  const zoneRef = useRef(null);
  const touches = raccourcisDe(params, "achat");
  const base = edit.prixSaisis || "HT";
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const setLignes = (fn) => setEdit((e) => ({ ...e, lignes: typeof fn === "function" ? fn(e.lignes) : fn }));
  const tot = calcDocAchat(edit.lignes.filter((l) => !ligneAchatVide(l)), "pct", 0, 0);
  const focusFournisseur = () => setTimeout(() => zoneRef.current?.querySelector('[data-c="fournisseur"]')?.focus(), 0);
  useEffect(() => {
    const t = setTimeout(() => { if (!edit.fournisseurRef && !edit.fournisseur) focusFournisseur(); else tableRef.current?.focusDebut(); }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useRaccourcis(touches, {
    enregistrer: () => { if (!busy) onSave(false); },
    valider: () => { if (!busy) onSave(true); },
    article: () => tableRef.current?.ajouter("article"),
    ligneLibre: () => tableRef.current?.ajouter("libre"),
    fournisseur: () => focusFournisseur(),
    supprimerLigne: () => tableRef.current?.supprimerActive(),
  });
  const aide = [["enregistrer", "Brouillon"], ["valider", "Valider"], ["article", "Article"], ["fournisseur", "Fournisseur"], ["ligneLibre", "Ligne libre"], ["supprimerLigne", "Suppr. ligne"]]
    .filter(([a]) => touches[a]);
  return (
    <FormModal show size="xl" title={edit._id ? "Modifier le bon de commande" : "Nouveau bon de commande"} onClose={onClose} busy={busy}
      onSubmit={() => onSave(true)} submitLabel="Créer le bon de commande"
      extraButtons={<button type="button" className="at-link" style={{ marginRight: "auto" }} disabled={busy} onClick={() => onSave(false)}>Garder en brouillon</button>}>
      <div ref={zoneRef} onKeyDown={(e) => { if (e.key === "Enter" && !e.defaultPrevented && ["INPUT", "SELECT"].includes(e.target.tagName)) e.preventDefault(); }}>
        <Alert msg={erreur} onClose={onErreurClose} />
        {aide.length > 0 && (
          <div className="doc-raccourcis" aria-label="Raccourcis clavier">
            <FaKeyboard />
            {aide.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
            <span><kbd>Entrée</kbd> ligne suivante</span>
          </div>
        )}
        <div className="row g-3 mb-3">
          <Field label="Fournisseur" col="col-12 col-md-4">
            <FournisseurSelect fournisseurs={fournisseurs} setFournisseurs={setFournisseurs} value={edit.fournisseurRef} libelleVide="— Saisie libre —"
              selectProps={{ "data-c": "fournisseur" }} onChange={(id) => { set("fournisseurRef", id); if (id) tableRef.current?.focusDebut(); }} />
            {!edit.fournisseurRef && <input className="form-control-modern mt-2" placeholder="Nom du fournisseur" value={edit.fournisseur || ""} onChange={(e) => set("fournisseur", e.target.value)} />}
          </Field>
          <Field label="Prix saisis" col="col-6 col-md-2">
            <select className="form-control-modern" value={base} onChange={(e) => setEdit((x) => ({ ...x, prixSaisis: e.target.value, lignes: changerBase(x.lignes, e.target.value) }))}>
              <option value="TTC">TTC</option><option value="HT">HT</option>
            </select>
          </Field>
          <Field label="Date" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={edit.date} onChange={(e) => set("date", e.target.value)} /></Field>
          <ChampDestination value={edit.destination} onChange={(v) => set("destination", v)} />
          <Field label="Livraison souhaitée" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={edit.dateLivraisonPrevue || ""} onChange={(e) => set("dateLivraisonPrevue", e.target.value)} /></Field>
        </div>
        <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>Un bon de commande ne touche ni au stock ni à l'argent. Une fois finalisé, créez le bon de livraison à l'arrivée de la marchandise.</div>
        <div className="at-card-title">Lignes</div>
        <LignesAchatTable ref={tableRef} destination={edit.destination || ""} pourReparation fournisseur={(fournisseurs || []).find((x) => x._id === (edit.fournisseurRef?._id || edit.fournisseurRef)) || null} lignes={edit.lignes} setLignes={setLignes} articles={articles} optionsArticles={optionsArticles}
          base={base} tauxProposes={tauxProposes} tvaDefaut={tvaDefaut} touches={touches} />
        <div style={{ textAlign: "right" }} className="mb-3">
          <div className="at-muted">Total HT : <b>{tnd(tot.ht)}</b> · TVA : <b>{tnd(tot.tva)}</b></div>
          <span className="at-total">Total TTC : {tnd(tot.ttc)}</span>
        </div>
        <Field label="Observation"><input className="form-control-modern" value={edit.observation || ""} onChange={(e) => set("observation", e.target.value)} /></Field>
      </div>
    </FormModal>
  );
};

const CommandesFournisseur = ({ onFactureCreee }) => {
  const articles = useArticles();
  const [fournisseurs, setFournisseurs] = useState([]);
  const [range, setRange] = usePeriode("commandes-fournisseur");
  const [statut, setStatut] = useFiltreMemoire("commandes-fournisseur:statut", "");
  const [search, setSearch] = useFiltreMemoire("commandes-fournisseur:search", "");
  const [rows, setRows] = useState([]);
  const [edit, setEditRaw] = useState(null);
  const setEdit = (v) => { if (v && !edit && blockInGlobalView()) return; setEditRaw(v); };
  const [erreurSaisie, setErreurSaisie] = useState(null);
  const [view, setViewRaw] = useState(null);
  const [params, setParams] = useState(null);
  const [tvaDefaut, setTvaDefaut] = useState(19);
  const [tauxProposes, setTauxProposes] = useState([7, 19]);
  // ✅ Fiche complète : reçu / reste par ligne + bons de livraison
  const ouvrir = (id) => getCommandeFournisseur(id).then((x) => setViewRaw(x.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  const [reception, setReception] = useState(null); // { cmd, qtes }
  const [etiquettes, setEtiquettes] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => getCommandesFournisseur({ statut: statut || undefined, from: range.from, to: range.to })
    .then((r) => setRows(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, [range, statut]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const nouveau = () => {
    setErreurSaisie(null);
    setEdit({ fournisseurRef: "", fournisseur: "", date: isoDay(), dateLivraisonPrevue: "", observation: "", destination: "", prixSaisis: baseDefaut, lignes: [ligneAchatNeuve(baseDefaut, tvaDefaut)] });
  };
  const modifier = (c) => {
    setErreurSaisie(null); setViewRaw(null);
    setEdit({
      _id: c._id, fournisseurRef: c.fournisseurRef?._id || c.fournisseurRef || "", fournisseur: c.fournisseur || "",
      date: isoDay(new Date(c.date)), dateLivraisonPrevue: c.dateLivraisonPrevue ? isoDay(new Date(c.dateLivraisonPrevue)) : "",
      observation: c.observation || "", prixSaisis: "HT", destination: c.destination || "",
      lignes: c.lignes.map((l) => ({ ...ligneAchatNeuve("HT", l.tauxTVA), stock: l.stock?._id || l.stock || "", libre: !l.stock, designation: l.designation, quantite: l.quantite, prixUnitaire: l.prixUnitaire, reparationNumero: l.reparationNumero || "" })),
    });
  };
  const run = async (fn, ok, after) => {
    setBusy(true);
    try { const r = await fn(); setMsg({ type: "success", text: r?.data?.message || ok }); load(); after?.(r); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  // valider = true : « Créer le bon de commande » (numéro définitif)
  const save = async (valider) => {
    const lignes = edit.lignes.filter((l) => !ligneAchatVide(l));
    if (!lignes.length) { setErreurSaisie("Ajoutez au moins une ligne"); return; }
    setBusy(true); setErreurSaisie(null);
    try {
      const body = {
        fournisseurRef: edit.fournisseurRef || null,
        fournisseur: edit.fournisseurRef ? (fournisseurs.find((f) => f._id === edit.fournisseurRef)?.nom || "") : edit.fournisseur,
        date: edit.date, dateLivraisonPrevue: edit.dateLivraisonPrevue || null, observation: edit.observation, destination: edit.destination || "",
        lignes: lignes.map((l) => ({ stock: l.stock || null, designation: l.designation, quantite: Number(l.quantite), prixUnitaire: l.prixUnitaire === "" ? undefined : Number(puHT(l)), tauxTVA: Number(l.tauxTVA), reparationNumero: String(l.reparationNumero || "").trim() })),
      };
      const r = edit._id ? await updateCommandeFournisseur(edit._id, body) : await createCommandeFournisseur(body);
      const id = edit._id || r.data.data._id;
      if (valider) {
        try { await validerCommandeFournisseur(id); } catch (e) {
          setEditRaw((x) => ({ ...x, _id: id })); setErreurSaisie(`Brouillon enregistré, mais non finalisé : ${errMsg(e)}`); setBusy(false); load(); return;
        }
      }
      setEditRaw(null);
      setMsg({ type: "success", text: valider ? "Bon de commande créé" : "Brouillon enregistré" });
      load(); ouvrir(id);
    } catch (e) { setErreurSaisie(errMsg(e)); }
    setBusy(false);
  };

  // ---------- Bon de livraison (réception totale ou partielle) ----------
  const ouvrirReception = (d) => {
    const qtes = Object.fromEntries(d.lignes.map((l) => [l._id, d.avancement?.[l._id]?.reste ?? l.quantite]));
    setReception({ cmd: d, qtes });
  };
  const validerReception = async () => {
    const lignes = reception.cmd.lignes.map((l) => ({ ligne: l._id, quantite: Number(reception.qtes[l._id]) || 0 })).filter((x) => x.quantite > 0);
    if (!lignes.length) { setMsg({ text: "Indiquez au moins une quantité reçue" }); return; }
    setBusy(true);
    try {
      const r = await receptionnerCommande(reception.cmd._id, { lignes });
      setReception(null);
      setMsg({ type: "success", text: r.data.message || "Bon de livraison créé : marchandise entrée en stock" });
      load(); ouvrir(reception.cmd._id);
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const q = search.trim().toLowerCase();
  const affiches = q ? rows.filter((r) => `${r.numero || ""} ${r.fournisseurRef?.nom || r.fournisseur || ""} ${(r.lignes || []).map((l) => l.designation).join(" ")}`.toLowerCase().includes(q)) : rows;
  const v = view;
  const vAFacturer = v ? (v.receptions || []).filter((x) => x.statut === "valide" && !x.facture) : [];
  const vRecues = v ? (v.receptions || []).filter((x) => x.statut !== "annule") : [];

  return (
    <>
      <div className="d-flex justify-content-end mb-3">
        <button className="btn-modern btn-modern-primary" onClick={nouveau}><FaPlus /> Nouveau bon de commande</button>
      </div>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Statut</label>
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(STATUTS).map(([k, [, l]]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label className="form-label">Recherche</label>
          <input className="form-control-modern" placeholder="N°, fournisseur, désignation…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </PeriodeFilter>
      <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>Bon de commande fournisseur : ni stock ni argent. Une fois finalisé, créez le bon de livraison à l'arrivée de la marchandise, puis la facture.</div>

      <Table rows={affiches} empty="Aucun bon de commande sur cette période" cols={[
        { label: "N°", render: (r) => <b>{r.numero || <span className="at-muted">brouillon</span>}</b> },
        { label: "Date", render: (r) => dateFr(r.date) },
        { label: "Fournisseur", render: (r) => r.fournisseurRef?.nom || r.fournisseur || "—" },
        { label: "Livraison prévue", render: (r) => (r.dateLivraisonPrevue ? dateFr(r.dateLivraisonPrevue) : "—") },
        { label: "Total TTC", right: true, render: (r) => <b>{tnd(r.totalTTC)}</b> },
        { label: "Statut", render: (r) => (
          <div>
            <Badge s={r.statut} partiel={r.receptionPartielle} />
            {r.depense && <div className="at-muted" style={{ fontSize: 11.5 }}>Facture {r.depense.numero}</div>}
            {r.aFacturer > 0 && <div className="at-muted" style={{ fontSize: 11.5 }}>{r.aFacturer} bon(s) de livraison à facturer</div>}
          </div>
        ) },
        { label: "", render: (r) => <div className="at-actions"><IconBtn title="Ouvrir" onClick={() => ouvrir(r._id)}><FaEye /></IconBtn></div> },
      ]} />

      {edit && (
        <CommandeEditor edit={edit} setEdit={setEditRaw} articles={articles} optionsArticles={optionsArticles} fournisseurs={fournisseurs} setFournisseurs={setFournisseurs}
          tauxProposes={tauxProposes} tvaDefaut={tvaDefaut} params={params} busy={busy} erreur={erreurSaisie} onErreurClose={() => setErreurSaisie(null)}
          onClose={() => setEditRaw(null)} onSave={save} />
      )}

      {/* ---------- Fiche du bon de commande ---------- */}
      {v && (
        <FormModal show size="xl" title={`Bon de commande ${v.numero || "(brouillon)"}`} onClose={() => setViewRaw(null)}>
          <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
          <div className="d-flex flex-wrap gap-2 mb-3">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerBonCommandeFournisseur(v, params || {})}><FaPrint /> Imprimer / PDF</button>
            {v.statut === "brouillon" && (
              <>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => modifier(v)}><FaEdit /> Modifier</button>
                <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={async () => {
                  if (await confirmer({ title: "Finaliser le bon de commande", confirmText: "Finaliser", message: "Le bon de commande reçoit son numéro et n'est plus modifiable. Le stock ne bouge pas." })) run(() => validerCommandeFournisseur(v._id), "Bon de commande finalisé", () => ouvrir(v._id));
                }}><FaCheck /> Finaliser</button>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={async () => {
                  if (await confirmer({ message: "Supprimer ce brouillon ?", variant: "danger", confirmText: "Supprimer" })) run(() => deleteCommandeFournisseur(v._id), "Brouillon supprimé", () => setViewRaw(null));
                }}><FaTrash /> Supprimer</button>
              </>
            )}
            {v.statut === "valide" && !v.depense && (
              <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => ouvrirReception(v)}><FaTruck /> Créer le bon de livraison</button>
            )}
            {vAFacturer.length > 0 && (
              <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={async () => {
                if (await confirmer({ title: "Créer la facture", confirmText: "Créer la facture", message: "Créer la facture d'achat des marchandises reçues ? Elles sont déjà en stock : vérifiez seulement les prix, puis finalisez la facture." })) {
                  run(() => facturerCommandeFournisseur(v._id), "Facture d'achat créée", (res) => { setViewRaw(null); onFactureCreee?.(res?.data?.depense); });
                }
              }}><FaFileInvoice /> Créer la facture</button>
            )}
            {v.statut === "valide" && !vRecues.length && !v.depense && (
              <>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Sans bon de livraison : l'entrée en stock se fait à la finalisation de la facture" disabled={busy} onClick={async () => {
                  if (await confirmer({ title: "Créer la facture", confirmText: "Créer la facture", message: "Créer la facture d'achat (brouillon) de tout ce bon de commande, sans bon de livraison ? Vérifiez ensuite les quantités et prix reçus, puis finalisez-la pour faire l'entrée en stock." })) {
                    run(() => facturerCommandeFournisseur(v._id), "Facture d'achat créée", (res) => { setViewRaw(null); onFactureCreee?.(res?.data?.depense); });
                  }
                }}><FaFileInvoice /> Créer la facture directement</button>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={async () => {
                  const m = await askMotif("Motif d'annulation :");
                  if (m) run(() => annulerCommandeFournisseur(v._id, m), "Bon de commande annulé", () => ouvrir(v._id));
                }}><FaBan /> Annuler</button>
              </>
            )}
          </div>
          <div className="row g-3 mb-3">
            <div className="col-6 col-md-3"><div className="at-stat-label">Statut</div><Badge s={v.statut} partiel={v.receptionPartielle} /></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Fournisseur</div><div className="at-stat-value">{v.fournisseurRef?.nom || v.fournisseur || "—"}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(v.date)}</div></div>
            <div className="col-6 col-md-3"><div className="at-stat-label">Total TTC</div><div className="at-stat-value">{tnd(v.totalTTC)}</div></div>
          </div>
          {v.depense && <Alert type="success" msg={`Facture d'achat ${v.depense.numero} (${v.depense.statut === "validee" ? "finalisée" : v.depense.statut})`} />}
          {v.motifAnnulation && <Alert type="warning" msg={`Annulé : ${v.motifAnnulation}`} />}
          <Table rows={v.lignes} cols={[
            { label: "Référence", render: (l) => { const a = articles.find((x) => String(x._id) === String(l.stock?._id || l.stock)); const r = l.stock?.reference || a?.reference || a?.code; return r ? <b>{r}</b> : <span className="at-muted">—</span>; } },
            { key: "designation", label: "Désignation" }, { key: "quantite", label: "Qté", right: true },
            ...(vRecues.length ? [
              { label: "Livré", right: true, render: (l) => v.avancement?.[l._id]?.recu ?? 0 },
              { label: "Reste", right: true, render: (l) => { const x = v.avancement?.[l._id]?.reste ?? 0; return <b style={{ color: x > 0 ? "#d97706" : undefined }}>{x}</b>; } },
            ] : []),
            { label: "PU HT", right: true, render: (l) => tnd(l.prixUnitaire) }, { label: "TVA", right: true, render: (l) => `${l.tauxTVA} %` },
            { label: "Total HT", right: true, render: (l) => tnd(l.montantHT) }, { label: "Total TTC", right: true, render: (l) => <b>{tnd(l.montantTTC)}</b> },
          ]} />
          {(v.receptions || []).length > 0 && (
            <>
              <div className="at-card-title mt-4"><FaTruck /> Bons de livraison</div>
              <Table rows={v.receptions} cols={[
                { label: "N°", render: (x) => <b>{x.numero}</b> },
                { label: "Date", render: (x) => dateFr(x.date) },
                { label: "Articles", render: (x) => x.lignes.map((l) => `${l.quantite} × ${l.designation}${l.reparationNumero ? ` (pour ${l.reparationNumero})` : ""}`).join(", ") },
                { label: "Total HT", right: true, render: (x) => tnd(x.totalHT) },
                { label: "État", render: (x) => (x.statut === "annule" ? <span className="badge-modern badge-modern-danger">Annulé</span>
                  : x.facture ? <span className="badge-modern badge-modern-success">Facturé ({x.facture.numero || "brouillon"})</span>
                    : <span className="badge-modern badge-modern-warning">À facturer</span>) },
                { label: "", render: (x) => (
                  <div className="at-actions">
                    {x.statut !== "annule" && x.lignes.some((l) => l.stock) && (
                      <IconBtn title="Étiquettes des articles reçus" onClick={() => {
                        const lignes = x.lignes.filter((l) => l.stock && articles.some((a) => a._id === String(l.stock)));
                        setEtiquettes({ articles: lignes.map((l) => articles.find((a) => a._id === String(l.stock))), quantites: Object.fromEntries(lignes.map((l) => [String(l.stock), l.quantite])) });
                      }}><FaTag /></IconBtn>
                    )}
                    {x.statut === "valide" && !x.facture && (
                      <IconBtn title="Annuler le bon de livraison (la marchandise ressort du stock)" tone="danger" onClick={async () => {
                        const m = await askMotif("Motif d'annulation du bon de livraison :");
                        if (m) run(() => annulerReception(x._id, m), "Bon de livraison annulé", () => ouvrir(v._id));
                      }}><FaBan /></IconBtn>
                    )}
                  </div>
                ) },
              ]} />
            </>
          )}
        </FormModal>
      )}

      {etiquettes && <EtiquettesModal articles={etiquettes.articles} quantites={etiquettes.quantites} onClose={() => setEtiquettes(null)} />}

      {/* ---------- Créer le bon de livraison (réception totale ou partielle) ---------- */}
      {reception && (
        <FormModal show size="lg" title={`Bon de livraison — ${reception.cmd.numero}`} submitLabel="Créer le bon de livraison" busy={busy} onClose={() => setReception(null)} onSubmit={validerReception}>
          <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
            Indiquez ce qui est arrivé. Les quantités entrent en stock tout de suite au prix du bon de commande ; le reste pourra être livré plus tard. La facture corrigera le prix si besoin.
          </div>
          <table className="table table-sm">
            <thead><tr><th>Article</th><th className="text-end">Commandé</th><th className="text-end">Déjà livré</th><th className="text-end" style={{ width: 140 }}>Livré maintenant</th></tr></thead>
            <tbody>
              {reception.cmd.lignes.map((l) => {
                const av = reception.cmd.avancement?.[l._id] || { recu: 0, reste: l.quantite };
                return (
                  <tr key={l._id}>
                    <td>{l.designation}</td>
                    <td className="text-end">{l.quantite}</td>
                    <td className="text-end">{av.recu}</td>
                    <td><input type="number" min="0" max={av.reste} step="1" className="form-control-modern" disabled={av.reste <= 0}
                      value={reception.qtes[l._id] ?? ""} onChange={(e) => setReception({ ...reception, qtes: { ...reception.qtes, [l._id]: e.target.value } })} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </FormModal>
      )}
    </>
  );
};

export default CommandesFournisseur;
