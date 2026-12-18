import { useEffect, useState } from "react";
import { FaReceipt, FaFileExcel } from "react-icons/fa";
import { getEtatTva, telechargerEtatTva } from "../../api/caisse";
import { Page, PageHeader, Alert, Card, Table, Kpi, PeriodeFilter } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ §2.7 ÉTAT TVA — séparé des statistiques commerciales, réservé au droit « etat_tva »
//   TVA collectée (factures + tickets − avoirs), déductible (factures d'achat validées),
//   nette, ventilation par taux, détail des documents, export Excel.
// ============================================================
const LIB = { FACTURE: "Facture", TICKET: "Ticket", AVOIR: "Avoir" };

const EtatTva = () => {
  const [range, setRange] = usePeriode("etat-tva");
  const [e, setE] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    getEtatTva({ from: range.from, to: range.to }).then((x) => setE(x.data.data)).catch((err) => setMsg(errMsg(err)));
  }, [range]);

  return (
    <Page>
      <PageHeader icon={<FaReceipt />} title="État TVA" subtitle="TVA collectée, déductible et nette de la période, par taux — à rapprocher avec votre comptable">
        <button className="btn-modern btn-modern-primary" onClick={() => telechargerEtatTva({ from: range.from, to: range.to }).catch((err) => setMsg(errMsg(err)))}><FaFileExcel /> Exporter en Excel</button>
      </PageHeader>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange} />
      {e && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-4"><Kpi tone="primary" label="TVA collectée" value={tnd(e.collectee)} hint="factures + tickets − avoirs" /></div>
            <div className="col-6 col-lg-4"><Kpi tone="success" label="TVA déductible" value={tnd(e.deductible)} hint={`${e.achats?.nombre || 0} facture(s) d'achat validée(s)`} /></div>
            <div className="col-12 col-lg-4"><Kpi tone="warning" label="TVA nette à payer" value={tnd(e.nette)} hint="collectée − déductible" /></div>
          </div>
          <Card title="Ventilation par taux" className="mb-3">
            <Table rows={e.parTaux} rowKey={(t) => t.taux} empty="Aucune TVA sur la période" cols={[
              { label: "Taux", render: (t) => `${t.taux} %` },
              { label: "Base collectée HT", right: true, render: (t) => tnd(t.baseCollectee) },
              { label: "Collectée", right: true, render: (t) => tnd(t.collectee) },
              { label: "Base déductible HT", right: true, render: (t) => tnd(t.baseDeductible) },
              { label: "Déductible", right: true, render: (t) => tnd(t.deductible) },
              { label: "Nette", right: true, render: (t) => <b>{tnd(t.nette)}</b> },
            ]} />
          </Card>
          <div className="row g-3">
            <div className="col-12 col-xl-7">
              <Card title="Ventes (TVA collectée)">
                <Table rows={e.documents} rowKey={(d) => `${d.type}-${d.numero}`} empty="Aucune vente" cols={[
                  { label: "Document", render: (d) => <><b>{d.numero}</b> <span className="at-muted">{LIB[d.type] || d.type}</span></> },
                  { label: "Date", render: (d) => dateFr(d.date) },
                  { label: "Client", render: (d) => d.client || "—" },
                  { label: "HT", right: true, render: (d) => tnd(d.signe * d.ht) },
                  { label: "TVA", right: true, render: (d) => tnd(d.signe * d.tva) },
                ]} />
              </Card>
            </div>
            <div className="col-12 col-xl-5">
              <Card title="Achats (TVA déductible)">
                <Table rows={e.achatsDetail} rowKey={(a) => a.numero} empty="Aucune facture d'achat" cols={[
                  { label: "N°", render: (a) => <b>{a.numero}</b> },
                  { label: "Date", render: (a) => dateFr(a.date) },
                  { label: "Fournisseur", render: (a) => a.fournisseur || "—" },
                  { label: "TVA", right: true, render: (a) => tnd(a.tva) },
                ]} />
              </Card>
            </div>
          </div>
        </>
      )}
    </Page>
  );
};

export default EtatTva;
