import { useState } from "react";
import { FaMoneyBillWave, FaCreditCard, FaUniversity, FaMoneyCheck } from "react-icons/fa";
import { createReglement } from "../../api/ventes";
import { FormModal, Field, Alert } from "../atelier/ui";
import { tnd, errMsg, isoDay } from "../../utils/atelier";

// ============================================================
// ✅ « Marquer payée » : un paiement sur UNE facture / UN ticket, en un écran.
// Mode en gros boutons, montant = reste à payer (modifiable).
// Traite, échéance, plusieurs factures, avance : « Plus d'options » (encaissement complet).
// ============================================================
const MODES_RAPIDES = [
  ["ESPECES", "Espèces", <FaMoneyBillWave key="e" />],
  ["CARTE", "Carte", <FaCreditCard key="c" />],
  ["VIREMENT", "Virement", <FaUniversity key="v" />],
  ["CHEQUE", "Chèque", <FaMoneyCheck key="q" />],
];

const PaiementRapideModal = ({ doc, onClose, onSaved, onPlusOptions }) => {
  const reste = Number(doc.paiement?.reste || 0);
  const initial = MODES_RAPIDES.some(([m]) => m === doc.modePaiement) ? doc.modePaiement : "ESPECES";
  const [mode, setMode] = useState(initial);
  const [montant, setMontant] = useState(reste);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const save = async () => {
    const m = Math.round((Number(montant) || 0) * 1000) / 1000;
    if (!(m > 0)) { setErr("Montant invalide"); return; }
    if (m > reste + 0.0005) { setErr(`Le montant dépasse le reste à payer (${tnd(reste)}). Pour une avance, utilisez « Plus d'options ».`); return; }
    setBusy(true); setErr(null);
    try {
      const r = await createReglement({
        client: doc.client?._id, sens: "ENCAISSEMENT", mode, montant: m, date: isoDay(),
        reference: mode === "CHEQUE" ? reference : "",
        etatCheque: mode === "CHEQUE" ? "en_portefeuille" : undefined,
        affectations: [{ document: doc._id, montant: m }], auto: false,
      });
      onSaved?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  const partiel = Number(montant) > 0 && Number(montant) < reste;

  return (
    <FormModal show title={`Paiement — ${doc.numero}`} onClose={onClose} onSubmit={save} busy={busy}
      submitLabel={partiel ? `Encaisser ${tnd(Number(montant))}` : "Marquer payée"}
      extraButtons={onPlusOptions && (
        <button type="button" className="at-link" style={{ marginRight: "auto" }} onClick={onPlusOptions}>Plus d'options</button>
      )}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-stat-label">Reste à payer</div>
      <div className="at-stat-value mb-3">{tnd(reste)}</div>

      <label className="form-label">Payé par</label>
      <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Mode de paiement">
        {MODES_RAPIDES.map(([v, l, icon]) => (
          <button key={v} type="button" aria-pressed={mode === v}
            className={`btn-modern ${mode === v ? "btn-modern-primary" : "btn-modern-outline"}`}
            style={{ flex: "1 1 120px", justifyContent: "center" }} onClick={() => setMode(v)}>
            {icon} {l}
          </button>
        ))}
      </div>

      <div className="row g-3">
        <Field label="Montant reçu" col="col-12 col-md-6">
          <input type="number" min="0" step="0.001" className="form-control-modern" value={montant}
            onChange={(e) => setMontant(e.target.value)} />
        </Field>
        {mode === "CHEQUE" && (
          <Field label="N° du chèque (facultatif)" col="col-12 col-md-6">
            <input className="form-control-modern" value={reference} onChange={(e) => setReference(e.target.value)} />
          </Field>
        )}
      </div>
      {partiel && <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Paiement partiel : il restera {tnd(reste - Number(montant))} à encaisser.</div>}
    </FormModal>
  );
};

export default PaiementRapideModal;
