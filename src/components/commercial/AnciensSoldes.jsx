import { useState } from "react";
import { FaHandHoldingUsd, FaTimes } from "react-icons/fa";
import { FormModal, Field, Alert, IconBtn } from "../atelier/ui";
import { useAuth } from "../../context/AuthContext";
import { demander } from "../../utils/dialog";
import { errMsg, isoDay } from "../../utils/atelier";
import { createAncienSoldeClient, annulerAncienSoldeClient } from "../../api/ventes";
import { createAncienSoldeFournisseur, annulerAncienSoldeFournisseur } from "../../api/atelier";
import TableauCompte from "./TableauCompte";
import { dt, jour, somme } from "../../utils/compteReleve";

// ============================================================
// ✅ Cahier V1.9 §14 — Anciennes créances (client) et dettes (fournisseur) sans document
//   Saisie : type (solde d'ouverture, crédit sans facture, régularisation = administrateur),
//   date d'origine, montant, motif, observation, boutique, échéance et référence externe.
//   Aucun achat, vente, stock, dépense, CA ni bénéfice : seul le compte du tiers bouge.
//   Onglet : liste consultable, « Régler » (règlement ordinaire lié) et « Annuler » (sans règlement).
// ============================================================
const TYPES = [["OUVERTURE", "Solde d'ouverture (reprise)"], ["CREDIT_LIBRE", "Crédit sans facture enregistrée"], ["REGULARISATION", "Régularisation (administrateur)"]];

export const AncienSoldeModal = ({ tiers, tiersId, nom, boutiques = null, boutiqueParDefaut = "", onClose, onSaved }) => {
  const { hasRole } = useAuth();
  const admin = hasRole("ADMIN");
  const client = tiers === "client";
  const [f, setF] = useState({ type: "OUVERTURE", sens: "AUGMENTE", montant: "", dateOrigine: isoDay(), motif: "", observation: "", dateEcheance: "", referenceExterne: "", boutique: boutiqueParDefaut || "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const regul = f.type === "REGULARISATION";

  const submit = async () => {
    if (!(Number(f.montant) > 0)) { setErr("Montant invalide"); return; }
    if (!f.motif.trim()) { setErr("Le motif est obligatoire"); return; }
    if (boutiques?.length && !f.boutique) { setErr("Choisissez la boutique concernée"); return; }
    setBusy(true); setErr(null);
    try {
      const body = { ...f, montant: Number(f.montant), sens: regul ? f.sens : "AUGMENTE", dateEcheance: f.dateEcheance || null, boutique: f.boutique || undefined };
      const r = client ? await createAncienSoldeClient(tiersId, body) : await createAncienSoldeFournisseur(tiersId, body);
      onSaved?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show title={`${client ? "Ancienne créance" : "Ancienne dette"} — ${nom || ""}`} onClose={onClose} onSubmit={submit} busy={busy} submitLabel="Enregistrer">
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        {client ? "Montant que ce client doit d'avant SAFITECK (ou sans facture enregistrée)." : "Montant que vous devez à ce fournisseur d'avant SAFITECK (ou sans facture enregistrée)."}
        {" "}Il s'ajoute au « Reste à payer » et pourra être réglé ensuite. Aucune vente, aucun achat, aucun mouvement de stock, aucune dépense ni aucun chiffre d'affaires n'est créé.
      </div>
      <div className="row g-3">
        <Field label="Type" col="col-12 col-md-6">
          <select className="form-control-modern" value={f.type} onChange={(e) => set("type", e.target.value)}>
            {TYPES.filter(([v]) => v !== "REGULARISATION" || admin).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>
        {regul && (
          <Field label="Effet" col="col-12 col-md-6">
            <select className="form-control-modern" value={f.sens} onChange={(e) => set("sens", e.target.value)}>
              <option value="AUGMENTE">Augmente le reste à payer</option>
              <option value="DIMINUE">Diminue le reste à payer</option>
            </select>
          </Field>
        )}
        <Field label="Montant (TND)" col="col-6 col-md-4"><input type="number" min="0" step="0.001" className="form-control-modern" autoFocus value={f.montant} onChange={(e) => set("montant", e.target.value)} /></Field>
        <Field label="Date d'origine" col="col-6 col-md-4"><input type="date" className="form-control-modern" value={f.dateOrigine} max={isoDay()} onChange={(e) => set("dateOrigine", e.target.value)} /></Field>
        {!(regul && f.sens === "DIMINUE") && <Field label="Échéance (facultatif)" col="col-6 col-md-4"><input type="date" className="form-control-modern" value={f.dateEcheance} onChange={(e) => set("dateEcheance", e.target.value)} /></Field>}
        <Field label="Référence externe (facultatif)" col="col-6 col-md-4"><input className="form-control-modern" value={f.referenceExterne} placeholder="n° ancienne facture, carnet…" onChange={(e) => set("referenceExterne", e.target.value)} /></Field>
        {boutiques?.length > 0 && (
          <Field label="Boutique" col="col-12 col-md-8">
            <select className="form-control-modern" value={f.boutique} onChange={(e) => set("boutique", e.target.value)}>
              <option value="">— Choisir —</option>
              {boutiques.map((b) => <option key={b.boutique} value={b.boutique}>{b.nom}</option>)}
            </select>
          </Field>
        )}
        <Field label="Motif" col="col-12"><input className="form-control-modern" value={f.motif} placeholder={client ? "Ancien carnet de crédit, reprise du logiciel précédent…" : "Ancienne facture non saisie, reprise…"} onChange={(e) => set("motif", e.target.value)} /></Field>
        <Field label="Observation (facultatif)" col="col-12"><input className="form-control-modern" value={f.observation} onChange={(e) => set("observation", e.target.value)} /></Field>
      </div>
    </FormModal>
  );
};

/** Onglet « Anciens soldes » du compte : consultation, régler, annuler. */
export const OngletAnciensSoldes = ({ tiers, tiersId, rows = [], canPay, onRegler, onDone, onError }) => {
  const peutAnnuler = useAuth().hasPermission("operations_annuler");
  const annuler = async (a) => {
    const motif = await demander({ title: `Annuler ${a.numero}`, message: `${dt(a.montant)} DT sortent du reste à payer. Possible seulement sans règlement.`, label: "Motif de l'annulation", variant: "danger" });
    if (!motif) return;
    try {
      if (tiers === "client") await annulerAncienSoldeClient(tiersId, a._id, motif);
      else await annulerAncienSoldeFournisseur(a._id, motif);
      onDone?.(`${a.numero} annulé`);
    } catch (e) { onError?.(errMsg(e)); }
  };
  const actions = (a) => canPay && a.statut === "valide" && (
    <span className="d-inline-flex gap-1">
      {a.sens !== "DIMINUE" && a.reste > 0 && <IconBtn title="Régler" onClick={() => onRegler?.(a)}><FaHandHoldingUsd /></IconBtn>}
      {peutAnnuler && !(a.montantRegle > 0) && <IconBtn title="Annuler" tone="danger" onClick={() => annuler(a)}><FaTimes /></IconBtn>}
    </span>
  );
  const valides = rows.filter((a) => a.statut === "valide");
  const signe = (a) => (a.sens === "DIMINUE" ? -a.montant : a.montant);
  return (
    <>
      <div className="at-hint mb-2">Soldes d'avant SAFITECK et crédits sans facture : ils comptent dans le reste à payer, le relevé et les échéances, sans vente, achat, stock ni chiffre d'affaires.</div>
      <TableauCompte
        rows={rows} vide={tiers === "client" ? "Aucune ancienne créance" : "Aucune ancienne dette"}
        cols={[
          ["Date d'origine", (a) => jour(a.dateOrigine)], ["N°", (a) => <b>{a.numero}</b>], ["Type", (a) => `${a.libelleType}${a.sens === "DIMINUE" ? " (diminution)" : ""}`],
          ["Réf. externe", (a) => a.referenceExterne || "—"], ["Motif", (a) => <>{a.motif}{a.observation && <div className="small text-muted">{a.observation}</div>}</>],
          ["Montant", (a) => dt(signe(a)), 1], ["Réglé", (a) => dt(a.montantRegle), 1], ["Reste", (a) => <b style={{ color: a.reste > 0 ? "var(--danger)" : undefined }}>{dt(a.reste)}</b>, 1],
          ["Échéance", (a) => jour(a.dateEcheance)], ["Par", (a) => a.par || "—"],
          ["Statut", (a) => (a.statut === "annule" ? <span className="text-muted">Annulé{a.motifAnnulation ? ` : ${a.motifAnnulation}` : ""}</span> : a.reste > 0 ? "À régler" : a.sens === "DIMINUE" ? "Appliquée" : "Soldé")],
          ["", actions],
        ]}
        total={["Total", "", "", "", "", dt(valides.reduce((s, a) => s + Math.round(signe(a) * 1000), 0) / 1000), dt(somme(valides, "montantRegle")), dt(somme(valides, "reste")), "", "", "", ""]}
      />
    </>
  );
};
