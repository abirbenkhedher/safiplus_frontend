import { useState } from "react";
import { FaHandshake, FaCheck, FaTimes, FaExchangeAlt } from "react-icons/fa";
import { actionTitreFournisseur, remplacerTitreFournisseur } from "../../api/atelier";
import { IconBtn, FormModal, Field } from "../atelier/ui";
import { demander } from "../../utils/dialog";
import { errMsg, isoDay } from "../../utils/atelier";
import { MODES_FOURNISSEUR } from "../../pages/Atelier/modesFournisseur";

// ============================================================
// ✅ Cahier V1.9 §13 / §17 — Actions sur une traite ou un chèque émis à un fournisseur :
//   remis au fournisseur, débit confirmé (date réelle), rejeté (le montant revient dans ce
//   que je dois), remplacé (nouveau titre ou paiement du même montant, lié à l'ancien).
// ============================================================
const ATTENTE = ["emis", "remis", "a_echeance", "echu"];
const nomTitre = (t) => (t.mode === "TRAITE" ? "la traite" : "le chèque");

const ActionsTitreFournisseur = ({ titre, onDone, onError }) => {
  const [remplacer, setRemplacer] = useState(null);
  const [busy, setBusy] = useState(false);
  if (titre.statut === "annule" || !ATTENTE.includes(titre.statutTitre)) return null;
  const n = titre.reference || titre.numero;
  const T = titre.mode === "TRAITE" ? "Traite" : "Chèque";
  const lancer = async (fn, msg) => { try { await fn(); onDone?.(msg); } catch (e) { onError?.(errMsg(e)); } };

  const remettre = async () => {
    const date = await demander({ title: `Remettre ${nomTitre(titre)} ${n} au fournisseur`, message: "À la remise, le montant couvre aussitôt la dette (il sort du reste à payer) et reste « à débiter » jusqu'au débit bancaire.", label: "Date de remise", type: "date", defaultValue: isoDay(), variant: "info" });
    if (!date) return;
    lancer(() => actionTitreFournisseur(titre._id, "remettre", { date }), `${T} ${n} remis(e) au fournisseur`);
  };
  const debiter = async () => {
    const date = await demander({ title: `Débit de ${nomTitre(titre)} ${n}`, message: "Date réelle du débit (relevé bancaire). Le reste à payer ne change pas : le titre sort des montants à débiter.", label: "Date du débit", type: "date", defaultValue: isoDay(), variant: "info" });
    if (!date) return;
    lancer(() => actionTitreFournisseur(titre._id, "debiter", { date }), `${T} ${n} débité(e)`);
  };
  const rejeter = async () => {
    const motif = await demander({ title: `Rejet de ${nomTitre(titre)} ${n}`, message: `Le règlement est annulé : ${titre.montant} DT reviennent dans ce que vous devez au fournisseur.`, label: "Motif du rejet", placeholder: "Provision insuffisante…", variant: "danger" });
    if (!motif) return;
    lancer(() => actionTitreFournisseur(titre._id, "rejeter", { motif }), `${T} ${n} rejeté(e) : montant remis dans le reste à payer`);
  };
  const valider = async () => {
    setBusy(true);
    try {
      await remplacerTitreFournisseur(titre._id, remplacer);
      setRemplacer(null);
      onDone?.(`${T} ${n} remplacé(e)`);
    } catch (e) { onError?.(errMsg(e)); }
    setBusy(false);
  };
  const titreNouveau = remplacer && ["CHEQUE", "TRAITE"].includes(remplacer.mode);

  return (
    <div className="at-actions">
      {titre.statutTitre === "emis" && <IconBtn title="Remis au fournisseur" onClick={remettre}><FaHandshake /></IconBtn>}
      {titre.statutTitre !== "emis" && <IconBtn title="Débit confirmé" tone="success" onClick={debiter}><FaCheck /></IconBtn>}
      <IconBtn title="Rejeté" tone="danger" onClick={rejeter}><FaTimes /></IconBtn>
      <IconBtn title="Remplacer" onClick={() => setRemplacer({ mode: titre.mode, reference: "", banque: titre.banque || "", compteBancaire: titre.compteBancaire || "", dateEcheance: "", motif: "" })}><FaExchangeAlt /></IconBtn>
      {remplacer && (
        <FormModal show title={`Remplacer ${nomTitre(titre)} ${n} (${titre.montant} DT)`} submitLabel="Remplacer" busy={busy} onClose={() => setRemplacer(null)} onSubmit={valider}>
          <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>L'ancien titre passe « remplacé » ; le nouveau, du même montant et sur les mêmes factures, lui est lié. Seul le nouveau compte.</div>
          <div className="row g-3">
            <Field label="Nouveau mode" col="col-6">
              <select className="form-control-modern" value={remplacer.mode} onChange={(e) => setRemplacer({ ...remplacer, mode: e.target.value })}>
                {MODES_FOURNISSEUR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="N° (chèque, traite, virement)" col="col-6"><input className="form-control-modern" value={remplacer.reference} onChange={(e) => setRemplacer({ ...remplacer, reference: e.target.value })} /></Field>
            {titreNouveau && <Field label="Banque" col="col-6"><input className="form-control-modern" value={remplacer.banque} onChange={(e) => setRemplacer({ ...remplacer, banque: e.target.value })} /></Field>}
            {titreNouveau && <Field label="Compte bancaire" col="col-6"><input className="form-control-modern" value={remplacer.compteBancaire} onChange={(e) => setRemplacer({ ...remplacer, compteBancaire: e.target.value })} /></Field>}
            {titreNouveau && <Field label="Échéance" col="col-6"><input type="date" className="form-control-modern" value={remplacer.dateEcheance} onChange={(e) => setRemplacer({ ...remplacer, dateEcheance: e.target.value })} /></Field>}
            <Field label="Motif" col="col-12"><input className="form-control-modern" value={remplacer.motif} onChange={(e) => setRemplacer({ ...remplacer, motif: e.target.value })} placeholder="Demande du fournisseur…" /></Field>
          </div>
        </FormModal>
      )}
    </div>
  );
};

export default ActionsTitreFournisseur;
