import { useState } from "react";
import { createReglementFournisseur } from "../../api/atelier";
import { FormModal, Field, Alert } from "../../components/atelier/ui";
import { tnd, errMsg, isoDay } from "../../utils/atelier";

// ============================================================
// ✅ Payer un fournisseur (réparti sur ses factures à crédit, les plus anciennes d'abord,
//    ou sur une seule facture) — ou enregistrer l'argent qu'il nous rend (crédit).
// ✅ Cahier V1.9 §13 / §17 : traite / chèque (banque, compte, émission, remis ou pas encore),
//    avance sans facture, répartition sur plusieurs factures choisies (prop factures).
// ============================================================
import { MODES_FOURNISSEUR } from "./modesFournisseur";

const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

// ancienSolde : { _id, numero, reste } → paiement d'une ancienne dette sans document (V1.9 §14)
const ReglementFournisseurModal = ({ fournisseur, montantMax, facture = null, factures = null, remboursement = false, ancienSolde = null, onClose, onSaved }) => {
  const [f, setF] = useState({ montant: montantMax > 0 ? montantMax : "", mode: "ESPECES", reference: "", dateEcheance: "", date: isoDay(), banque: "", compteBancaire: "", dateEmission: "", nonRemis: false, avance: false, observation: "" });
  const [choix, setChoix] = useState({}); // factureId → montant (répartition choisie)
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const avecRef = ["CHEQUE", "TRAITE", "VIREMENT"].includes(f.mode);
  const titre = ["CHEQUE", "TRAITE"].includes(f.mode);
  const choixActifs = Object.entries(choix).filter(([, m]) => Number(m) > 0);
  const repartition = !remboursement && !facture && !ancienSolde && !f.avance && choixActifs.length > 0;
  const totalChoix = r3(choixActifs.reduce((s, [, m]) => s + Number(m), 0));
  const appliquer = (n) => {
    setChoix(n);
    const tot = r3(Object.values(n).reduce((s, m) => s + (Number(m) || 0), 0));
    setF((v) => ({ ...v, montant: Object.keys(n).length ? tot : (montantMax > 0 ? montantMax : "") }));
  };
  const basculer = (x) => {
    const n = { ...choix };
    if (n[x._id] !== undefined) delete n[x._id]; else n[x._id] = x.creditLibre;
    appliquer(n);
  };

  const submit = async () => {
    const montant = repartition ? totalChoix : Number(f.montant);
    if (!(montant > 0)) { setErr("Montant invalide"); return; }
    if (!f.avance && montantMax > 0 && montant > montantMax + 1e-9) { setErr(`Au plus ${tnd(montantMax)} (ou cochez « Avance »)`); return; }
    setBusy(true);
    try {
      const r = await createReglementFournisseur({
        fournisseurRef: fournisseur._id, sens: remboursement ? "REMBOURSEMENT" : "PAIEMENT", montant, mode: f.mode,
        reference: f.reference, dateEcheance: f.dateEcheance || null, date: f.date, observation: f.observation,
        ...(titre && !remboursement ? { banque: f.banque, compteBancaire: f.compteBancaire, dateEmission: f.dateEmission || null, nonRemis: f.nonRemis } : {}),
        ...(f.avance && !remboursement && !ancienSolde ? { avance: true } : {}),
        ...(ancienSolde ? { ancienSolde: ancienSolde._id } : {}),
        ...(facture && !remboursement && !f.avance ? { affectations: [{ depense: facture._id, montant }] } : {}),
        ...(repartition ? { affectations: choixActifs.map(([depense, m]) => ({ depense, montant: r3(m) })) } : {}),
      });
      onSaved?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show size={factures?.length ? "lg" : undefined} title={remboursement ? `Argent rendu par ${fournisseur.nom}` : ancienSolde ? `Payer l'ancien solde ${ancienSolde.numero}` : `Payer ${fournisseur.nom}`} submitLabel={remboursement ? "Enregistrer" : "Payer"}
      busy={busy} onClose={onClose} onSubmit={submit}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        {remboursement
          ? `Crédit chez ce fournisseur : ${tnd(montantMax)}.`
          : ancienSolde
            ? `Ancien solde ${ancienSolde.numero} — reste à payer ${tnd(montantMax)}. Ce paiement ne touche aucune facture.`
          : f.avance
            ? "Avance sans facture : elle diminue ce que vous devez à ce fournisseur."
            : facture
              ? `Facture ${facture.numero} — reste à payer ${tnd(montantMax)}.`
              : repartition
                ? `Réparti sur ${choixActifs.length} facture(s) choisie(s) : ${tnd(totalChoix)}.`
                : `Reste à payer : ${tnd(montantMax)}. Le paiement règle d'abord les factures les plus anciennes${factures?.length ? " (ou cochez les factures à régler)" : ""}.`}
        {f.mode === "ESPECES" && " Espèces : le montant est compté dans la caisse ouverte."}
        {titre && !remboursement && (f.nonRemis ? " Pas encore remis : la dette reste à payer jusqu'à la remise au fournisseur." : " Remis au fournisseur : la dette est couverte, le titre reste « à débiter » jusqu'au débit.")}
      </div>
      {!remboursement && !facture && !ancienSolde && !f.avance && factures?.length > 0 && (
        <div className="at-table-wrap mb-3" style={{ maxHeight: 220, overflowY: "auto" }}>
          <table className="at-table">
            <thead><tr><th /><th>Facture</th><th>Date</th><th className="text-end">Reste</th><th className="text-end">À régler</th></tr></thead>
            <tbody>
              {factures.map((x) => (
                <tr key={x._id}>
                  <td><input type="checkbox" checked={choix[x._id] !== undefined} onChange={() => basculer(x)} aria-label={`Régler ${x.numero}`} /></td>
                  <td><b>{x.numero}</b>{x.factureNumero ? <span className="text-muted small"> · {x.factureNumero}</span> : null}</td>
                  <td>{x.date ? new Date(x.date).toLocaleDateString("fr-FR") : "—"}</td>
                  <td className="text-end at-num">{tnd(x.creditLibre)}</td>
                  <td className="text-end" style={{ width: 130 }}>
                    {choix[x._id] !== undefined && (
                      <input type="number" min="0" step="0.001" max={x.creditLibre} className="form-control-modern" style={{ height: 32 }} value={choix[x._id]}
                        onChange={(e) => appliquer({ ...choix, [x._id]: e.target.value })} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row g-3">
        <Field label="Montant" col="col-6">
          <input type="number" min="0" step="0.001" className="form-control-modern" autoFocus value={repartition ? totalChoix : f.montant} disabled={repartition} onChange={(e) => setF({ ...f, montant: e.target.value })} />
        </Field>
        <Field label="Mode" col="col-6">
          <select className="form-control-modern" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
            {MODES_FOURNISSEUR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        <Field label="Date" col="col-6"><input type="date" className="form-control-modern" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        {avecRef && <Field label="Référence (n° chèque, virement…)" col="col-6"><input className="form-control-modern" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>}
        {titre && (
          <>
            <Field label="Échéance (date prévue du débit)" col="col-6"><input type="date" className="form-control-modern" value={f.dateEcheance} onChange={(e) => setF({ ...f, dateEcheance: e.target.value })} /></Field>
            {!remboursement && <Field label="Banque" col="col-6"><input className="form-control-modern" value={f.banque} onChange={(e) => setF({ ...f, banque: e.target.value })} /></Field>}
            {!remboursement && <Field label="Compte débité" col="col-6"><input className="form-control-modern" value={f.compteBancaire} onChange={(e) => setF({ ...f, compteBancaire: e.target.value })} placeholder="ex. BIAT 0123" /></Field>}
            {!remboursement && <Field label="Date d'émission" col="col-6"><input type="date" className="form-control-modern" value={f.dateEmission} onChange={(e) => setF({ ...f, dateEmission: e.target.value })} /></Field>}
            {!remboursement && (
              <div className="col-12">
                <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
                  <input type="checkbox" checked={f.nonRemis} onChange={(e) => setF({ ...f, nonRemis: e.target.checked })} />
                  Préparé, pas encore remis au fournisseur
                </label>
              </div>
            )}
          </>
        )}
        {!remboursement && !facture && !ancienSolde && (
          <div className="col-12">
            <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={f.avance} onChange={(e) => { setChoix({}); setF({ ...f, avance: e.target.checked }); }} />
              Avance (sans facture)
            </label>
          </div>
        )}
        <Field label="Observation" col="col-12"><input className="form-control-modern" value={f.observation} onChange={(e) => setF({ ...f, observation: e.target.value })} /></Field>
      </div>
    </FormModal>
  );
};

export default ReglementFournisseurModal;
