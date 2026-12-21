import { useState } from "react";
import { FaUniversity, FaCheck, FaTimes, FaExchangeAlt } from "react-icons/fa";
import { etatCheque, remplacerTitre, MODES_REGLEMENT } from "../../api/ventes";
import { IconBtn, FormModal, Field } from "../atelier/ui";
import { confirmer, demander } from "../../utils/dialog";
import { errMsg, isoDay } from "../../utils/atelier";

// ============================================================
// ✅ Cahier V1.9 §6 / §18 — Actions sur une traite ou un chèque client encore en attente :
//   remis à la banque, encaissé (date réelle), rejeté (le montant revient dans le crédit
//   libre), remplacé (nouveau titre ou paiement du même montant, lié à l'ancien).
// ============================================================
const EN_ATTENTE = ["en_portefeuille", "remis_banque", "a_echeance", "echu"];
const nomTitre = (t) => (t.mode === "TRAITE" ? "la traite" : "le chèque");

const ActionsTitre = ({ titre, onDone, onError }) => {
  const [remplacer, setRemplacer] = useState(null);
  const [busy, setBusy] = useState(false);
  if (titre.statut === "annule" || !EN_ATTENTE.includes(titre.statutTitre)) return null;
  const n = titre.reference || titre.numero;
  const lancer = async (fn, msg) => {
    try { await fn(); onDone?.(msg); } catch (e) { onError?.(errMsg(e)); }
  };

  const remettre = async () => {
    const compte = await demander({ title: `Remettre ${nomTitre(titre)} ${n} à la banque`, label: "Compte bancaire de destination (facultatif)", required: false, variant: "info" });
    if (compte === null) return;
    lancer(() => etatCheque(titre._id, "remis_banque", { compteBancaire: compte }), `${titre.mode === "TRAITE" ? "Traite" : "Chèque"} ${n} remis(e) à la banque`);
  };
  const encaisser = async () => {
    const date = await demander({ title: `Encaissement de ${nomTitre(titre)} ${n}`, message: "Date réelle de l'encaissement (relevé bancaire). Le reste à payer du client ne change pas : le titre sort seulement des montants en attente.", label: "Date d'encaissement", type: "date", defaultValue: isoDay(), variant: "info" });
    if (!date) return;
    lancer(() => etatCheque(titre._id, "encaisse", { date }), `${titre.mode === "TRAITE" ? "Traite" : "Chèque"} ${n} encaissé(e)`);
  };
  const rejeter = async () => {
    const motif = await demander({ title: `Rejet de ${nomTitre(titre)} ${n}`, message: `Le règlement est annulé : ${titre.montant} DT reviennent dans le reste à payer du client.`, label: "Motif du rejet", placeholder: "Provision insuffisante…", variant: "danger" });
    if (!motif) return;
    lancer(() => etatCheque(titre._id, "impaye", { motif }), `${titre.mode === "TRAITE" ? "Traite" : "Chèque"} ${n} rejeté(e) : montant remis dans le reste à payer`);
  };
  const ouvrirRemplacer = () => setRemplacer({ mode: titre.mode, reference: "", banque: titre.banque || "", dateEcheance: "", motif: "" });
  const validerRemplacer = async () => {
    if (!(await confirmer({ title: "Remplacer le titre", message: `${titre.mode === "TRAITE" ? "La traite" : "Le chèque"} ${n} sera annulé(e) et lié(e) au nouveau paiement de ${titre.montant} DT, sur les mêmes documents.` }))) return;
    setBusy(true);
    try {
      const r = await remplacerTitre(titre._id, remplacer);
      setRemplacer(null);
      onDone?.(r.data.message);
    } catch (e) { onError?.(errMsg(e)); } finally { setBusy(false); }
  };
  const titreNouveau = ["CHEQUE", "TRAITE"].includes(remplacer?.mode);

  return (
    <>
      <div className="at-actions">
        {titre.statutTitre !== "remis_banque" && <IconBtn title="Remis à la banque" onClick={remettre}><FaUniversity /></IconBtn>}
        <IconBtn title="Encaissé (date réelle)" tone="success" onClick={encaisser}><FaCheck /></IconBtn>
        <IconBtn title="Rejeté (impayé)" tone="danger" onClick={rejeter}><FaTimes /></IconBtn>
        <IconBtn title="Remplacer par un autre titre ou paiement" onClick={ouvrirRemplacer}><FaExchangeAlt /></IconBtn>
      </div>
      <FormModal show={!!remplacer} title={`Remplacer ${nomTitre(titre)} ${n} (${titre.montant} DT)`} onClose={() => setRemplacer(null)} onSubmit={validerRemplacer} submitLabel="Remplacer" busy={busy}>
        {remplacer && (
          <div className="row g-2">
            <Field label="Nouveau mode" col="col-6">
              <select className="form-control-modern" value={remplacer.mode} onChange={(e) => setRemplacer({ ...remplacer, mode: e.target.value })}>
                {MODES_REGLEMENT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label={titreNouveau ? "N° du nouveau titre" : "Référence (facultatif)"} col="col-6">
              <input className="form-control-modern" required={titreNouveau} value={remplacer.reference} onChange={(e) => setRemplacer({ ...remplacer, reference: e.target.value })} />
            </Field>
            {titreNouveau && (
              <>
                <Field label="Banque" col="col-6"><input className="form-control-modern" value={remplacer.banque} onChange={(e) => setRemplacer({ ...remplacer, banque: e.target.value })} /></Field>
                <Field label="Échéance" col="col-6"><input type="date" className="form-control-modern" value={remplacer.dateEcheance} onChange={(e) => setRemplacer({ ...remplacer, dateEcheance: e.target.value })} /></Field>
              </>
            )}
            <Field label="Motif" col="col-12"><input className="form-control-modern" value={remplacer.motif} onChange={(e) => setRemplacer({ ...remplacer, motif: e.target.value })} placeholder="Ex. le client a apporté un chèque à la place" /></Field>
          </div>
        )}
      </FormModal>
    </>
  );
};

export default ActionsTitre;
