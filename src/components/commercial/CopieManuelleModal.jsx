import { useEffect, useMemo, useState } from "react";
import { FaPlus, FaTrash } from "react-icons/fa";
import { creerCopieManuelle } from "../../api/copiesInternes";
import { getParametresVente, MODES_REGLEMENT } from "../../api/ventes";
import { useArticles } from "../../hooks/useAtelierRefs";
import { FormModal, Field, Alert, IconBtn } from "../atelier/ui";
import SearchSelect from "../reparations/SearchSelect";
import TvaInput from "../common/TvaInput";
import RemiseInput from "../common/RemiseInput";
import { ClientPicker } from "./commun";
import { calcLigne, calcTotaux, baseCommerce, prixVersBase } from "./calculs";
import { tnd, errMsg, isoDay, articleLabel, nomArticle } from "../../utils/atelier";

// ============================================================
// ✅ Copie interne saisie à la main, SANS vente derrière (administrateur).
//   Aucun effet sur les chiffres ni sur le stock : l'article choisi sert seulement à remplir la ligne.
//   PDF : toujours avec la mention « Copie interne — document sans valeur de facture ».
// ============================================================
const CopieManuelleModal = ({ onClose, onCree }) => {
  const [params, setParams] = useState(null);
  const [f, setF] = useState({ client: "", clientLabel: "", date: isoDay(), modePaiement: "", observation: "", appliquerTimbre: true });
  const [lignes, setLignes] = useState([]);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const articles = useArticles("vente");
  const set = (x) => setF((s) => ({ ...s, ...x }));

  useEffect(() => {
    getParametresVente().then((r) => {
      const p = r.data.data;
      setParams(p);
      setLignes([ligneVide(p)]);
    }).catch((e) => setMsg(errMsg(e)));
  }, []);

  const base = baseCommerce(params);
  const options = useMemo(() => articles.map((a) => ({ value: a._id, code: a.code || "", reference: a.reference || "", label: articleLabel(a), affichage: a.reference || a.code || articleLabel(a) })), [articles]);
  const setLigne = (i, x) => setLignes((ls) => ls.map((l, k) => (k === i ? { ...l, ...x } : l)));
  const choisir = (i, id) => {
    const a = articles.find((x) => x._id === id);
    if (!a) { setLigne(i, { article: "", reference: "" }); return; }
    const tva = a.tauxTVA ?? params?.tauxTVA ?? 19;
    setLigne(i, { article: id, reference: a.reference || a.code || "", designation: nomArticle(a), tauxTVA: tva, prixUnitaire: prixVersBase(a.prixVente ?? a.prixIndicatif, params, base, tva) });
  };

  const timbre = Number(params?.commerce?.timbreFiscal ?? 1);
  const tot = calcTotaux(lignes, base, f.appliquerTimbre ? timbre : 0);

  const enregistrer = async () => {
    if (!f.client) { setMsg("Choisissez le client de la copie"); return; }
    setBusy(true);
    try {
      const r = await creerCopieManuelle({
        client: f.client, date: f.date, modePaiement: f.modePaiement || null, observation: f.observation,
        appliquerTimbre: f.appliquerTimbre, prixSaisis: base,
        lignes: lignes.map(({ reference, designation, quantite, prixUnitaire, remiseType, remisePct, remiseMontant, tauxTVA }) => ({ reference, designation, quantite, prixUnitaire, remiseType, remisePct, remiseMontant, tauxTVA })),
      });
      onCree(r.data.message);
    } catch (e) { setMsg(errMsg(e)); setBusy(false); }
  };

  return (
    <FormModal show size="xl" title="Nouvelle copie sans vente" onClose={onClose} onSubmit={enregistrer} busy={busy || !params} submitLabel="Créer la copie">
      <Alert msg={msg} type="danger" onClose={() => setMsg(null)} />
      <div className="at-alert at-alert-info mb-3">
        Aucune vente n'est créée : le chiffre d'affaires, la TVA, le stock, la caisse et les soldes ne changent pas. Le PDF porte la mention « Copie interne — document sans valeur de facture ».
      </div>
      <div className="row g-3 mb-3">
        <Field label="Client *" col="col-12 col-md-6"><ClientPicker value={f.client} label={f.clientLabel} onChange={(id, label) => set({ client: id || "", clientLabel: label || "" })} /></Field>
        <Field label="Date *" col="col-6 col-md-3"><input type="date" required className="form-control-modern" value={f.date} onChange={(e) => set({ date: e.target.value })} /></Field>
        <Field label="Mode de paiement" col="col-6 col-md-3">
          <select className="form-control-modern" value={f.modePaiement} onChange={(e) => set({ modePaiement: e.target.value })}>
            <option value="">—</option>
            {MODES_REGLEMENT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
      </div>
      {lignes.map((l, i) => (
        <div key={l.cle} className="row g-2 align-items-end mb-2 pb-2" style={{ borderBottom: "1px solid var(--border-color, #e5e7eb)" }}>
          <Field label="Article (facultatif)" col="col-12 col-md-6 col-lg-3">
            <SearchSelect scannable options={options} value={l.article} onChange={(v) => choisir(i, v)} placeholder="Référence, code-barres ou nom" />
          </Field>
          <Field label="Désignation *" col="col-12 col-md-6 col-lg-3"><input required className="form-control-modern" value={l.designation} onChange={(e) => setLigne(i, { designation: e.target.value })} /></Field>
          <Field label="Qté" col="col-4 col-lg-1"><input type="number" required min="0.001" step="any" className="form-control-modern" value={l.quantite} onChange={(e) => setLigne(i, { quantite: e.target.value })} /></Field>
          <Field label={base === "HT" ? "PU HT" : "PU TTC"} col="col-8 col-lg-1"><input type="number" required min="0" step="0.001" className="form-control-modern" value={l.prixUnitaire} onChange={(e) => setLigne(i, { prixUnitaire: e.target.value })} /></Field>
          <Field label="TVA %" col="col-5 col-lg-1"><TvaInput value={l.tauxTVA} taux={params?.tauxTVAAutorises} onChange={(v) => setLigne(i, { tauxTVA: v })} /></Field>
          <Field label="Remise" col="col-7 col-lg-1">
            <RemiseInput type={l.remiseType} valeur={l.remiseType === "montant" ? l.remiseMontant : l.remisePct}
              onChange={(type, v) => setLigne(i, type === "montant" ? { remiseType: "montant", remiseMontant: v, remisePct: 0 } : { remiseType: "pct", remisePct: v, remiseMontant: 0 })} />
          </Field>
          <div className="col-12 col-lg-2 d-flex justify-content-end align-items-center gap-2">
            <b>{tnd(calcLigne(l, base).ttc)}</b>
            {lignes.length > 1 && <IconBtn title="Supprimer la ligne" tone="danger" onClick={() => setLignes((ls) => ls.filter((_, k) => k !== i))}><FaTrash /></IconBtn>}
          </div>
        </div>
      ))}
      <button type="button" className="btn-modern btn-modern-outline btn-sm mb-3" disabled={!params} onClick={() => setLignes((ls) => [...ls, ligneVide(params)])}><FaPlus /> Ajouter une ligne</button>
      <div className="row g-3">
        <Field label="Observation" col="col-12 col-md-7"><textarea rows={3} className="form-control-modern" value={f.observation} onChange={(e) => set({ observation: e.target.value })} /></Field>
        <div className="col-12 col-md-5">
          <label className="d-flex align-items-center gap-2 mb-2" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={f.appliquerTimbre} onChange={(e) => set({ appliquerTimbre: e.target.checked })} /> Appliquer le timbre fiscal ({tnd(timbre)})
          </label>
          <div className="d-flex justify-content-between"><span>Total HT</span><b>{tnd(tot.ht)}</b></div>
          <div className="d-flex justify-content-between"><span>Total TVA</span><b>{tnd(tot.tva)}</b></div>
          <div className="d-flex justify-content-between at-total"><span>Net à payer</span><span>{tnd(tot.net)}</span></div>
        </div>
      </div>
    </FormModal>
  );
};

let compteurLigne = 0;
const ligneVide = (params) => ({
  cle: ++compteurLigne, article: "", reference: "", designation: "", quantite: 1, prixUnitaire: "",
  remiseType: "pct", remisePct: "", remiseMontant: "", tauxTVA: params?.tauxTVA ?? 19,
});

export default CopieManuelleModal;
