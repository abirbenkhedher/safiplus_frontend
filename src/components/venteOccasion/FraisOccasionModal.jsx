import { useEffect, useState } from "react";
import { FormModal, Field, Alert } from "../atelier/ui";
import { ArticleSelect } from "../atelier/pickers";
import { getStock } from "../../api/stock";
import { MODES_OCCASION } from "../../api/ventesOccasion";
import { errMsg } from "../../utils/atelier";

// ============================================================
// ✅ Frais sur un appareil d'occasion (avant la vente : ajouté à son coût ;
//    après la vente : déduit de la marge)
//    - « Frais payé » : écran, batterie, réparation extérieure… (sortie de caisse si espèces)
//    - « Pièce du stock » : la pièce sort du stock à son coût exact
// ============================================================
const FraisOccasionModal = ({ titre, aide, onClose, onSubmit }) => {
  const [type, setType] = useState("paye");
  const [f, setF] = useState({ libelle: "", montant: "", modePaiement: "ESPECES", piece: "", quantite: 1 });
  const [pieces, setPieces] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (type !== "piece" || pieces.length) return;
    getStock({ usage: "reparation", limit: "all" })
      .then((r) => setPieces((r.data.data || []).filter((p) => p.quantite > 0)))
      .catch((e) => setErr(errMsg(e)));
  }, [type, pieces.length]);

  const valider = async () => {
    setErr("");
    let body;
    if (type === "piece") {
      if (!f.piece) return setErr("Choisissez la pièce");
      if (!(Number(f.quantite) >= 1)) return setErr("Quantité invalide");
      body = { piece: f.piece, quantite: Number(f.quantite), libelle: f.libelle.trim() };
    } else {
      if (!f.libelle.trim()) return setErr("Indiquez le frais (ex. écran, batterie)");
      if (!(Number(f.montant) > 0)) return setErr("Montant invalide");
      body = { libelle: f.libelle.trim(), montant: Number(f.montant), modePaiement: f.modePaiement };
    }
    setBusy(true);
    try { await onSubmit(body); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <FormModal show title={titre} onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Ajouter le frais">
      <Alert msg={err} onClose={() => setErr("")} />
      {aide && <p className="text-muted mb-2" style={{ fontSize: 12.5 }}>{aide}</p>}
      <div className="vo-chips mb-2">
        <button type="button" className={`vo-chip ${type === "paye" ? "actif" : ""}`} onClick={() => setType("paye")}>Frais payé</button>
        <button type="button" className={`vo-chip ${type === "piece" ? "actif" : ""}`} onClick={() => setType("piece")}>Pièce du stock</button>
      </div>
      <div className="row g-2">
        {type === "piece" ? (
          <>
            <Field label="Pièce *" col="col-12">
              <ArticleSelect articles={pieces} value={f.piece} onChange={(v) => set("piece", v)} />
            </Field>
            <Field label="Quantité" col="col-6 col-sm-4">
              <input type="number" min="1" step="1" className="form-control-modern" value={f.quantite} onChange={(e) => set("quantite", e.target.value)} />
            </Field>
            <Field label="Libellé (facultatif)" col="col-12 col-sm-8">
              <input className="form-control-modern" value={f.libelle} onChange={(e) => set("libelle", e.target.value)} placeholder="Nom de la pièce par défaut" />
            </Field>
            <div className="col-12 text-muted" style={{ fontSize: 12 }}>La pièce sort du stock à son coût exact (comme en réparation).</div>
          </>
        ) : (
          <>
            <Field label="Frais *" col="col-12">
              <input className="form-control-modern" value={f.libelle} onChange={(e) => set("libelle", e.target.value)} placeholder="Écran, batterie, réparation, nettoyage…" autoFocus />
            </Field>
            <Field label="Montant (TND) *" col="col-6">
              <input type="number" min="0" step="0.001" className="form-control-modern" value={f.montant} onChange={(e) => set("montant", e.target.value)} />
            </Field>
            <Field label="Payé en" col="col-6">
              <select className="form-control-modern" value={f.modePaiement} onChange={(e) => set("modePaiement", e.target.value)}>
                {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </Field>
            <div className="col-12 text-muted" style={{ fontSize: 12 }}>Payé en espèces : la somme sort de la caisse du jour.</div>
          </>
        )}
      </div>
    </FormModal>
  );
};

export default FraisOccasionModal;
