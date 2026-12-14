import { useEffect, useState } from "react";
import { getAvoirsFournisseur } from "../../api/atelier";
import { Alert, Table, PeriodeFilter } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ Achats › « Retours & avoirs » — comme Ventes › « Retours & remboursements » :
// articles rendus au fournisseur (sortis du stock) et avoirs (remise après coup).
// Ils se créent depuis la facture d'achat : « Retour / remboursement ».
// ============================================================
const AvoirsFournisseur = ({ onOuvrirFacture }) => {
  const [range, setRange] = usePeriode("achats-avoirs");
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    getAvoirsFournisseur({ from: range.from, to: range.to }).then((r) => setRows(r.data.data || [])).catch((e) => setMsg({ text: errMsg(e) }));
  }, [range]);
  return (
    <>
      <Alert msg={msg?.text} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange} />
      <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
        Vous rendez un article au fournisseur ou il vous accorde une remise : ouvrez sa facture d'achat, puis « Retour / remboursement ».
      </div>
      <Table rows={rows} empty="Aucun retour ni avoir sur cette période" cols={[
        { label: "N°", render: (a) => <b>{a.numero}</b> },
        { label: "Date", render: (a) => dateFr(a.date) },
        { label: "Fournisseur", render: (a) => a.fournisseurRef?.nom || a.fournisseur || "—" },
        { label: "Type", render: (a) => (a.nature === "retour" ? "↩ Retour d'articles (sortis du stock)" : "Avoir (sans retour d'articles)") },
        { label: "Facture", render: (a) => (a.facture
          ? <button type="button" className="at-link" onClick={() => onOuvrirFacture?.(a.facture._id)}>{a.facture.numero}{a.facture.factureNumero ? ` (${a.facture.factureNumero})` : ""}</button>
          : "—") },
        { label: "Motif", render: (a) => a.motif },
        { label: "Montant TTC", right: true, render: (a) => <b>{tnd(a.montant)}</b> },
      ]} />
    </>
  );
};

export default AvoirsFournisseur;
