import { useState } from "react";
import { retourFournisseur } from "../../api/atelier";
import { FormModal, Field, Alert } from "../../components/atelier/ui";
import { tnd, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ Sur une facture d'achat validée :
//   « Retour d'articles » : quantités rendues au fournisseur → sortie de stock,
//                           ce que je lui dois baisse du prix payé de ces articles ;
//   « Avoir (argent seulement) » : remise accordée après coup, le stock ne bouge pas.
// ============================================================
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

const RetourFournisseurModal = ({ facture, retournable = {}, onClose, onSaved }) => {
  const lignesStock = (facture.lignes || []).filter((l) => l.stock && (retournable[l._id] ?? 0) > 0);
  const [nature, setNature] = useState(lignesStock.length ? "retour" : "avoir");
  const [qtes, setQtes] = useState({});
  const [montant, setMontant] = useState("");
  const [motif, setMotif] = useState("");
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const dispo = r3(Number(facture.montant) - Number(facture.montantAvoirs || 0));
  const totalRetour = r3(lignesStock.reduce((s, l) => s + (Number(l.montant) * (Number(qtes[l._id]) || 0)) / Number(l.quantite), 0));

  const submit = async () => {
    if (!motif.trim()) { setErr("Indiquez le motif (défectueux, erreur de livraison, remise…)"); return; }
    const body = nature === "retour"
      ? { nature, motif, lignes: lignesStock.filter((l) => Number(qtes[l._id]) > 0).map((l) => ({ ligne: l._id, quantite: Number(qtes[l._id]) })) }
      : { nature, motif, montant: Number(montant) };
    if (nature === "retour" && !body.lignes.length) { setErr("Indiquez au moins une quantité retournée"); return; }
    setBusy(true);
    try { const r = await retourFournisseur(facture._id, body); onSaved?.(r.data); } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show size="lg" title={`Retour / avoir fournisseur — ${facture.numero}`} submitLabel="Enregistrer" busy={busy} onClose={onClose} onSubmit={submit}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="d-flex gap-3 mb-3 flex-wrap">
        <label className="d-flex align-items-center gap-2" style={{ cursor: lignesStock.length ? "pointer" : "not-allowed", opacity: lignesStock.length ? 1 : 0.5 }}>
          <input type="radio" disabled={!lignesStock.length} checked={nature === "retour"} onChange={() => setNature("retour")} /> Retour d'articles (sortent du stock)
        </label>
        <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
          <input type="radio" checked={nature === "avoir"} onChange={() => setNature("avoir")} /> Avoir : argent seulement
        </label>
      </div>
      {nature === "retour" ? (
        <table className="table table-sm">
          <thead><tr><th>Article</th><th className="text-end">Acheté</th><th className="text-end">Encore retournable</th><th className="text-end" style={{ width: 130 }}>Qté rendue</th></tr></thead>
          <tbody>
            {lignesStock.map((l) => (
              <tr key={l._id}>
                <td>{l.designation}</td>
                <td className="text-end">{l.quantite}</td>
                <td className="text-end">{retournable[l._id]}</td>
                <td><input type="number" min="0" max={retournable[l._id]} step="1" className="form-control-modern" value={qtes[l._id] ?? ""}
                  onChange={(e) => setQtes({ ...qtes, [l._id]: e.target.value })} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Field label={`Montant de l'avoir (au plus ${tnd(dispo)})`}>
          <input type="number" min="0" step="0.001" className="form-control-modern" value={montant} onChange={(e) => setMontant(e.target.value)} />
        </Field>
      )}
      <Field label="Motif"><input className="form-control-modern" value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : écrans défectueux, remise de fin de mois…" /></Field>
      <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
        {nature === "retour" ? `Ce que vous devez au fournisseur baisse de ${tnd(totalRetour)}.` : "Ce que vous devez au fournisseur baisse de ce montant."}
        {" "}Si la facture était déjà payée, la différence devient un crédit chez ce fournisseur.
      </div>
    </FormModal>
  );
};

export default RetourFournisseurModal;
