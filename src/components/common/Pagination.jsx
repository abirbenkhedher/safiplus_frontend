import { TAILLES_PAGE, TOUS } from "../../utils/pagination";
import { FaAngleDoubleLeft, FaAngleLeft, FaAngleRight, FaAngleDoubleRight } from "react-icons/fa";

// ============================================================
// ✅ PAGINATION COMMUNE à tous les tableaux (même aspect que DataTable)
// « Lignes par page » 20 / 50 / 100 / Tous · « 1-20 sur 345 » · ⏮ ‹ › ⏭
// Le découpage : usePagination (utils/pagination.js).
// ============================================================
const Bouton = ({ onClick, disabled, title, children }) => (
  <button type="button" className="pg-btn" onClick={onClick} disabled={disabled} title={title} aria-label={title}>{children}</button>
);

const Pagination = ({ pagination: p }) => {
  if (!p || p.total === 0) return null;
  const debut = p.parPage === TOUS ? 1 : (p.page - 1) * p.parPage + 1;
  const fin = p.parPage === TOUS ? p.total : Math.min(p.page * p.parPage, p.total);
  return (
    <div className="pg-barre">
      <label className="pg-taille">
        <span>Lignes par page :</span>
        <select value={p.parPage} onChange={(e) => p.setParPage(e.target.value === TOUS ? TOUS : Number(e.target.value))}>
          {TAILLES_PAGE.map((n) => <option key={n} value={n}>{n}</option>)}
          <option value={TOUS}>Tous</option>
        </select>
      </label>
      <span className="pg-info">{debut}-{fin} sur {p.total}</span>
      <div className="pg-nav">
        <Bouton onClick={() => p.setPage(1)} disabled={p.page <= 1} title="Première page"><FaAngleDoubleLeft /></Bouton>
        <Bouton onClick={() => p.setPage(p.page - 1)} disabled={p.page <= 1} title="Page précédente"><FaAngleLeft /></Bouton>
        <Bouton onClick={() => p.setPage(p.page + 1)} disabled={p.page >= p.nbPages} title="Page suivante"><FaAngleRight /></Bouton>
        <Bouton onClick={() => p.setPage(p.nbPages)} disabled={p.page >= p.nbPages} title="Dernière page"><FaAngleDoubleRight /></Bouton>
      </div>
    </div>
  );
};

export default Pagination;
