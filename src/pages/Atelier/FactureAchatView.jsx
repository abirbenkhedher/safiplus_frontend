import { useEffect, useState } from "react";
import { FaPrint, FaEdit, FaCheck, FaTrash, FaMoneyBillWave, FaUndo, FaBan, FaPaperclip, FaFilePdf } from "react-icons/fa";
import { getDepense, deleteDepense } from "../../api/depenses";
import { validerDepense, annulerDepense, uploadPieceJointe, openPieceJointe, getSuiviFactureAchat } from "../../api/atelier";
import { FormModal, Alert, Table } from "../../components/atelier/ui";
import { tnd, dateFr, errMsg, askMotif } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import { imprimerFactureAchat } from "../../components/commercial/imprimer";
import { MODES_ACHAT, paiementAchat } from "../../components/achats/lignesAchat";
import { StatutAchat, PaiementAchatBadge } from "../../components/achats/BadgesAchat";
import ReglementFournisseurModal from "./ReglementFournisseurModal";
import RetourFournisseurModal from "./RetourFournisseurModal";

// ============================================================
// ✅ Fiche d'une facture d'achat — même présentation que la fiche d'un document
// de vente (DocumentView) : boutons en haut, informations, lignes, paiement.
//   Brouillon : Imprimer / PDF · Modifier · Finaliser · Supprimer
//   Finalisée : Imprimer / PDF · Marquer payée · Retour / remboursement · Annuler la facture
// ============================================================
const modeLabel = (d) => (d.paiementDiffere ? "À crédit" : (MODES_ACHAT.find(([v]) => v === d.modePaiement) || [null, d.modePaiement || "—"])[1]);

const FactureAchatView = ({ id, params, canValidate, canCancel, onClose, onChanged, onEdit }) => {
  const [doc, setDoc] = useState(null);
  const [suivi, setSuivi] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [payer, setPayer] = useState(null);
  const [retour, setRetour] = useState(false);

  const load = async () => {
    try {
      const d = (await getDepense(id)).data.data;
      setDoc(d);
      setSuivi(d.statut === "validee" ? (await getSuiviFactureAchat(id)).data.data : null);
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect
  const run = async (fn, ok, after) => {
    setBusy(true);
    try { await fn(); setMsg({ type: "success", text: ok }); onChanged?.(); if (after) after(); else await load(); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const p = doc ? (suivi?.paiement || paiementAchat(doc)) : null;
  const brouillon = doc?.statut === "brouillon";
  const finalisee = doc?.statut === "validee";
  const fournisseur = doc?.fournisseurRef?.nom ? doc.fournisseurRef : null;

  return (
    <>
      <FormModal show size="xl" title={`Facture d'achat ${doc?.numero || ""}`} onClose={onClose}>
        <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
        {doc && (
          <>
            <div className="d-flex flex-wrap gap-2 mb-3">
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerFactureAchat(doc, params)}><FaPrint /> Imprimer / PDF</button>
              {brouillon && (
                <>
                  <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => onEdit?.(doc)}><FaEdit /> Modifier</button>
                  {canValidate && (
                    <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={async () => {
                      const ok = await confirmer({
                        title: "Finaliser la facture d'achat", confirmText: "Finaliser",
                        message: `Fournisseur : ${fournisseur?.nom || doc.fournisseur || "—"}\nNet à payer : ${tnd(doc.montant)}\n\nLa facture ne sera plus modifiable (en cas d'erreur : « Annuler la facture »).\nLes articles entrent en stock.`,
                      });
                      if (ok) run(() => validerDepense(doc._id), "Facture finalisée : stock et coûts mis à jour");
                    }}><FaCheck /> Finaliser</button>
                  )}
                  <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={async () => {
                    if (await confirmer({ message: "Supprimer ce brouillon ?", variant: "danger", confirmText: "Supprimer" })) {
                      run(() => deleteDepense(doc._id), "Brouillon supprimé", () => onClose());
                    }
                  }}><FaTrash /> Supprimer</button>
                </>
              )}
              {finalisee && p && (
                <>
                  {p.aCredit && p.reste > 0 && fournisseur && (
                    <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setPayer({ fournisseur, montantMax: p.reste, facture: doc })}><FaMoneyBillWave /> Marquer payée</button>
                  )}
                  {p.du > 0 && (
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Articles rendus au fournisseur, ou remise accordée après coup"
                      onClick={() => setRetour(true)}><FaUndo /> Retour / remboursement</button>
                  )}
                  {canCancel && (
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Contre-écriture : stock et dette annulés" onClick={async () => {
                      const m = await askMotif("Motif d'annulation de la facture d'achat :");
                      if (m) run(() => annulerDepense(doc._id, m), "Facture annulée");
                    }}><FaBan /> Annuler la facture</button>
                  )}
                </>
              )}
            </div>

            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3"><div className="at-stat-label">Statut</div><div className="d-flex gap-1 flex-wrap"><StatutAchat statut={doc.statut} /><PaiementAchatBadge doc={doc} /></div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Fournisseur</div><div className="at-stat-value">{fournisseur?.nom || doc.fournisseur || "—"}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(doc.dateDepense)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Net à payer</div><div className="at-stat-value">{tnd(doc.montant)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">N° facture fournisseur</div><div className="at-stat-value">{doc.factureNumero || "—"}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Mode de paiement</div><div className="at-stat-value">{modeLabel(doc)}</div></div>
              {doc.dateEcheance && <div className="col-6 col-md-3"><div className="at-stat-label">Échéance</div><div className="at-stat-value">{dateFr(doc.dateEcheance)}</div></div>}
              {p && (
                <div className="col-6 col-md-3">
                  <div className="at-stat-label">{p.reste < 0 ? "Crédit fournisseur" : "Reste à payer"}</div>
                  <div className="at-stat-value" style={{ color: p.reste > 0 ? "#dc2626" : undefined }}>{tnd(Math.abs(p.reste))}</div>
                </div>
              )}
            </div>
            {doc.motifAnnulation && <Alert type="warning" msg={`Annulée : ${doc.motifAnnulation}`} />}
            {suivi?.receptions?.length > 0 && <div className="at-muted mb-2">Bons de livraison repris : {suivi.receptions.map((x) => x.numero).join(", ")}</div>}

            <Table rows={doc.lignes} cols={[
              { label: "Référence", render: (l) => (l.stock?.reference || l.stock?.code ? <b>{l.stock.reference || l.stock.code}</b> : <span className="at-muted">—</span>) },
              { label: "Désignation", render: (l) => <>{l.designation}{l.stockEntre ? <span className="at-muted"> · reçu (bon de livraison)</span> : null}</> },
              { label: "Qté", right: true, render: (l) => l.quantite },
              { label: `PU ${doc.prixSaisis || "HT"}`, right: true, render: (l) => tnd(l.prixUnitaire) },
              { label: "Remise", right: true, render: (l) => (Number(l.remise) ? tnd(l.remise) : "—") },
              { label: "TVA", right: true, render: (l) => `${l.tauxTVA ?? 0} %` },
              { label: "Total HT", right: true, render: (l) => tnd(l.montantHT) },
              { label: "Total TTC", right: true, render: (l) => <b>{tnd(l.montant)}</b> },
              { label: "Coût de revient u. HT", right: true, render: (l) => tnd(l.coutUnitaireRevient) },
            ]} />
            <div style={{ textAlign: "right" }} className="mb-3">
              {Number(doc.remiseGlobaleMontant) > 0 && <div className="at-muted">Remise globale : <b style={{ color: "#dc2626" }}>− {tnd(doc.remiseGlobaleMontant)}</b></div>}
              <div className="at-muted">Total HT : <b>{tnd(doc.montantHT)}</b> · TVA : <b>{tnd(doc.montantTVA)}</b>{Number(doc.timbreFiscal) ? <> · Timbre : <b>{tnd(doc.timbreFiscal)}</b></> : null}</div>
              <span className="at-total">Net à payer : {tnd(doc.montant)}</span>
            </div>
            {(doc.conditionsPaiement || doc.observation) && (
              <div className="at-muted mb-3">{doc.conditionsPaiement && <>Conditions : {doc.conditionsPaiement}. </>}{doc.observation}</div>
            )}

            {suivi?.reglements?.length > 0 && (
              <>
                <div className="at-card-title">Paiements</div>
                <Table rows={suivi.reglements} cols={[
                  { label: "N°", render: (x) => <b>{x.numero}</b> },
                  { label: "Date", render: (x) => dateFr(x.date) },
                  { label: "Montant", right: true, render: (x) => tnd(x.montant) },
                  { label: "État", render: (x) => (x.statut === "annule" ? <span className="badge-modern badge-modern-danger">Annulé</span> : <span className="badge-modern badge-modern-success">Valide</span>) },
                ]} />
              </>
            )}
            {suivi?.avoirs?.length > 0 && (
              <>
                <div className="at-card-title mt-3">Retours et remboursements</div>
                <Table rows={suivi.avoirs} cols={[
                  { label: "N°", render: (x) => <b>{x.numero}</b> },
                  { label: "Date", render: (x) => dateFr(x.date) },
                  { label: "Type", render: (x) => (x.nature === "retour" ? "Retour d'articles" : "Avoir") },
                  { label: "Motif", render: (x) => x.motif },
                  { label: "Montant", right: true, render: (x) => <b>{tnd(x.montant)}</b> },
                ]} />
              </>
            )}

            <div className="at-card-title mt-3">Pièces justificatives</div>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {(doc.piecesJointes || []).length === 0 && <span className="at-muted">Aucune pièce jointe</span>}
              {(doc.piecesJointes || []).map((pj) => (
                <button key={pj._id} type="button" className="at-chip" style={{ border: "none", cursor: "pointer" }} onClick={() => openPieceJointe(doc._id, pj._id)}>
                  <FaFilePdf /> {pj.nom}
                </button>
              ))}
            </div>
            {doc.statut !== "annulee" && (
              <label className="btn-modern btn-modern-outline btn-sm" style={{ cursor: "pointer" }}>
                <FaPaperclip /> Joindre un fichier (PDF / image)
                <input type="file" hidden accept="application/pdf,image/*" onChange={async (e) => {
                  const f = e.target.files[0];
                  if (!f) return;
                  try { const r = await uploadPieceJointe(doc._id, f); setDoc({ ...doc, piecesJointes: r.data.data }); } catch (err) { setMsg({ text: errMsg(err) }); }
                }} />
              </label>
            )}
          </>
        )}
      </FormModal>
      {retour && doc && (
        <RetourFournisseurModal facture={doc} retournable={suivi?.retournable || {}} onClose={() => setRetour(false)}
          onSaved={(r) => { setRetour(false); setMsg({ type: "success", text: r.message }); onChanged?.(); load(); }} />
      )}
      {payer && (
        <ReglementFournisseurModal {...payer} onClose={() => setPayer(null)}
          onSaved={(r) => { setPayer(null); setMsg({ type: "success", text: `${r.numero} enregistré` }); onChanged?.(); load(); }} />
      )}
    </>
  );
};

export default FactureAchatView;
