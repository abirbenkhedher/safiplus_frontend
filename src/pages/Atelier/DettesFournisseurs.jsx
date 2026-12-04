import { useEffect, useState } from "react";
import { FaMoneyBillWave, FaEye, FaBan, FaHandHoldingUsd, FaTruck } from "react-icons/fa";
import { getDettesFournisseurs, getDetteFournisseur, annulerReglementFournisseur } from "../../api/atelier";
import { Alert, Table, FormModal, IconBtn, Kpi } from "../../components/atelier/ui";
import { tnd, dateFr, errMsg, askMotif } from "../../utils/atelier";
import ReglementFournisseurModal from "./ReglementFournisseurModal";
import { MODES_FOURNISSEUR } from "./modesFournisseur";

// ============================================================
// ✅ « Ce que je dois aux fournisseurs » : factures d'achat à crédit non réglées,
//    paiements (répartis sur les plus anciennes), avoirs et retours.
// ============================================================
const modeLabel = (m) => (MODES_FOURNISSEUR.find(([v]) => v === m) || [m, m])[1];

const DettesFournisseurs = () => {
  const [data, setData] = useState(null);
  const [detail, setDetail] = useState(null);
  const [payer, setPayer] = useState(null); // { fournisseur, montantMax, facture?, remboursement? }
  const [msg, setMsg] = useState(null);

  const load = () => getDettesFournisseurs().then((r) => setData(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  const ouvrir = (id) => getDetteFournisseur(id).then((r) => setDetail(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, []);
  const apres = (texte) => { setMsg({ type: "success", text: texte }); load(); if (detail) ouvrir(detail.fournisseur._id); };

  const liste = data?.fournisseurs || [];
  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4"><Kpi icon={<FaMoneyBillWave />} tone="danger" label="Total à payer" value={tnd(data?.total || 0)} hint={`${liste.filter((x) => x.solde > 0).length} fournisseur(s)`} /></div>
        <div className="col-6 col-md-4"><Kpi icon={<FaHandHoldingUsd />} tone="success" label="Crédits chez les fournisseurs" value={tnd(liste.reduce((s, x) => s + (x.credit || 0), 0))} /></div>
      </div>
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        Une facture d'achat cochée « À payer plus tard » apparaît ici jusqu'à son paiement. Les factures payées comptant n'y figurent pas.
      </div>
      <Table rows={liste} rowKey={(r) => r.fournisseur._id} empty="Vous ne devez rien à vos fournisseurs"
        cols={[
          { label: "Fournisseur", render: (r) => <b>{r.fournisseur.nom}</b> },
          { label: "Téléphone", render: (r) => r.fournisseur.telephone || "—" },
          { label: "Factures impayées", right: true, render: (r) => r.nbImpayees },
          { label: "Plus ancienne", render: (r) => (r.plusAncienne ? dateFr(r.plusAncienne) : "—") },
          { label: "Je dois", right: true, render: (r) => <b style={{ color: r.solde > 0 ? "#dc2626" : "#059669" }}>{r.solde < 0 ? `Crédit ${tnd(-r.solde)}` : tnd(r.solde)}</b> },
          {
            label: "", render: (r) => (
              <div className="at-actions">
                <IconBtn title="Détail" onClick={() => ouvrir(r.fournisseur._id)}><FaEye /></IconBtn>
                {r.solde > 0 && <IconBtn title="Payer" tone="success" onClick={() => setPayer({ fournisseur: r.fournisseur, montantMax: r.aPayer })}><FaMoneyBillWave /></IconBtn>}
              </div>
            ),
          },
        ]} />

      {detail && (
        <FormModal show size="xl" title={`${detail.fournisseur.nom} — ${detail.solde < 0 ? `crédit ${tnd(-detail.solde)}` : `je dois ${tnd(detail.solde)}`}`} onClose={() => setDetail(null)}>
          <div className="d-flex gap-2 flex-wrap mb-3">
            {detail.aPayer > 0 && (
              <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setPayer({ fournisseur: detail.fournisseur, montantMax: detail.aPayer })}><FaMoneyBillWave /> Payer</button>
            )}
            {detail.credit > 0 && (
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setPayer({ fournisseur: detail.fournisseur, montantMax: detail.credit, remboursement: true })}><FaHandHoldingUsd /> Argent rendu par le fournisseur</button>
            )}
          </div>
          <div className="at-card-title">Factures d'achat</div>
          <Table rows={detail.factures} empty="Aucune facture validée"
            cols={[
              { label: "N°", render: (f) => <b>{f.numero}</b> },
              { label: "Réf. fournisseur", render: (f) => f.factureNumero || "—" },
              { label: "Date", render: (f) => dateFr(f.dateDepense) },
              { label: "Montant", right: true, render: (f) => tnd(f.montant) },
              { label: "Avoirs", right: true, render: (f) => (f.montantAvoirs ? tnd(f.montantAvoirs) : "—") },
              { label: "Payé", right: true, render: (f) => (f.paiement.aCredit ? tnd(f.paiement.regle) : <span className="at-muted">comptant</span>) },
              { label: "Reste", right: true, render: (f) => <b style={{ color: f.paiement.reste > 0 ? "#dc2626" : undefined }}>{f.paiement.reste < 0 ? `crédit ${tnd(-f.paiement.reste)}` : tnd(f.paiement.reste)}</b> },
              {
                label: "", render: (f) => (f.paiement.aCredit && f.paiement.reste > 0
                  ? <IconBtn title="Payer cette facture" tone="success" onClick={() => setPayer({ fournisseur: detail.fournisseur, montantMax: f.paiement.reste, facture: f })}><FaMoneyBillWave /></IconBtn>
                  : null),
              },
            ]} />
          <div className="at-card-title mt-4">Paiements</div>
          <Table rows={detail.reglements} empty="Aucun paiement"
            cols={[
              { label: "N°", render: (r) => <b>{r.numero}</b> },
              { label: "Date", render: (r) => dateFr(r.date) },
              { label: "Type", render: (r) => (r.sens === "REMBOURSEMENT" ? "Argent reçu" : "Paiement") },
              { label: "Mode", render: (r) => `${modeLabel(r.mode)}${r.reference ? ` · ${r.reference}` : ""}` },
              { label: "Factures", render: (r) => (r.affectations || []).map((a) => a.depense?.numero).filter(Boolean).join(", ") || "—" },
              { label: "Montant", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
              {
                label: "", render: (r) => (r.statut === "annule"
                  ? <span className="badge-modern badge-modern-danger" title={r.motifAnnulation}>Annulé</span>
                  : <IconBtn title="Annuler (chèque rejeté, erreur…)" tone="danger" onClick={async () => {
                    const m = await askMotif("Motif d'annulation :");
                    if (m) { try { await annulerReglementFournisseur(r._id, m); apres(`${r.numero} annulé`); } catch (e) { setMsg({ text: errMsg(e) }); } }
                  }}><FaBan /></IconBtn>),
              },
            ]} />
          {detail.avoirs.length > 0 && (
            <>
              <div className="at-card-title mt-4"><FaTruck /> Retours et avoirs</div>
              <Table rows={detail.avoirs} cols={[
                { label: "N°", render: (a) => <b>{a.numero}</b> },
                { label: "Date", render: (a) => dateFr(a.date) },
                { label: "Type", render: (a) => (a.nature === "retour" ? "Retour d'articles" : "Avoir") },
                { label: "Facture", render: (a) => a.facture?.numero || "—" },
                { label: "Motif", render: (a) => a.motif },
                { label: "Montant", right: true, render: (a) => <b>{tnd(a.montant)}</b> },
              ]} />
            </>
          )}
        </FormModal>
      )}

      {payer && (
        <ReglementFournisseurModal {...payer} onClose={() => setPayer(null)}
          onSaved={(r) => { setPayer(null); apres(`${r.numero} enregistré : ${tnd(r.montant)}`); }} />
      )}
    </>
  );
};

export default DettesFournisseurs;
