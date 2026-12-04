import { useState } from "react";
import { createReglementFournisseur } from "../../api/atelier";
import { FormModal, Field, Alert } from "../../components/atelier/ui";
import { tnd, errMsg, isoDay } from "../../utils/atelier";

// ============================================================
// ✅ Payer un fournisseur (réparti sur ses factures à crédit, les plus anciennes d'abord,
//    ou sur une seule facture) — ou enregistrer l'argent qu'il nous rend (crédit).
// ============================================================
import { MODES_FOURNISSEUR } from "./modesFournisseur";

const ReglementFournisseurModal = ({ fournisseur, montantMax, facture = null, remboursement = false, onClose, onSaved }) => {
  const [f, setF] = useState({ montant: montantMax > 0 ? montantMax : "", mode: "ESPECES", reference: "", dateEcheance: "", date: isoDay() });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const avecRef = ["CHEQUE", "TRAITE", "VIREMENT"].includes(f.mode);

  const submit = async () => {
    const montant = Number(f.montant);
    if (!(montant > 0)) { setErr("Montant invalide"); return; }
    if (montantMax > 0 && montant > montantMax + 1e-9) { setErr(`Au plus ${tnd(montantMax)}`); return; }
    setBusy(true);
    try {
      const r = await createReglementFournisseur({
        fournisseurRef: fournisseur._id, sens: remboursement ? "REMBOURSEMENT" : "PAIEMENT", montant, mode: f.mode,
        reference: f.reference, dateEcheance: f.dateEcheance || null, date: f.date,
        ...(facture && !remboursement ? { affectations: [{ depense: facture._id, montant }] } : {}),
      });
      onSaved?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show title={remboursement ? `Argent rendu par ${fournisseur.nom}` : `Payer ${fournisseur.nom}`} submitLabel={remboursement ? "Enregistrer" : "Payer"}
      busy={busy} onClose={onClose} onSubmit={submit}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        {remboursement
          ? `Crédit chez ce fournisseur : ${tnd(montantMax)}.`
          : facture
            ? `Facture ${facture.numero} — reste à payer ${tnd(montantMax)}.`
            : `Reste à payer : ${tnd(montantMax)}. Le paiement règle d'abord les factures les plus anciennes.`}
        {f.mode === "ESPECES" && " Espèces : le montant est compté dans la caisse ouverte."}
      </div>
      <div className="row g-3">
        <Field label="Montant" col="col-6">
          <input type="number" min="0" step="0.001" className="form-control-modern" autoFocus value={f.montant} onChange={(e) => setF({ ...f, montant: e.target.value })} />
        </Field>
        <Field label="Mode" col="col-6">
          <select className="form-control-modern" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
            {MODES_FOURNISSEUR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Date" col="col-6"><input type="date" className="form-control-modern" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        {avecRef && <Field label="Référence (n° chèque, virement…)" col="col-6"><input className="form-control-modern" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>}
        {["CHEQUE", "TRAITE"].includes(f.mode) && (
          <Field label="Échéance" col="col-6"><input type="date" className="form-control-modern" value={f.dateEcheance} onChange={(e) => setF({ ...f, dateEcheance: e.target.value })} /></Field>
        )}
      </div>
    </FormModal>
  );
};

export default ReglementFournisseurModal;
