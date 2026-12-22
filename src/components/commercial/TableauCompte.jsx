import BoutonOuvrir from "../common/BoutonOuvrir";

// ============================================================
// ✅ Petit tableau des onglets d'un compte (client / fournisseur) :
//   cols = [[titre, rendu(ligne), aDroite?]], total facultatif, double-clic facultatif.
// ============================================================
const TableauCompte = ({ cols, rows, vide = "Aucune ligne", onOpen, total }) => (
  <div className="at-table-wrap" style={{ overflowX: "auto" }}>
    <table className="at-table">
      <thead><tr>{cols.map(([t, , d], i) => <th key={i} className={d ? "text-end" : undefined}>{t}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={cols.length} className="at-empty">{vide}</td></tr>}
        {rows.map((r, i) => (
          <tr key={r._id || i} onDoubleClick={onOpen ? () => onOpen(r) : undefined} style={{ cursor: onOpen ? "pointer" : undefined, opacity: ["annule", "Annulé", "Annulée"].includes(r.statut) ? 0.55 : 1 }}>
            {cols.map(([, f, d], j) => <td key={j} className={d ? "text-end at-num" : undefined}>{j === 0 && onOpen && <BoutonOuvrir onClick={() => onOpen(r)} titre="Ouvrir" />}{f(r)}</td>)}
          </tr>
        ))}
      </tbody>
      {total && rows.length > 0 && <tfoot><tr style={{ fontWeight: 800, background: "var(--gray-50)" }}>{total.map((v, i) => <td key={i} className={i > 0 && v !== "" ? "text-end at-num" : undefined}>{v}</td>)}</tr></tfoot>}
    </table>
  </div>
);

export default TableauCompte;
