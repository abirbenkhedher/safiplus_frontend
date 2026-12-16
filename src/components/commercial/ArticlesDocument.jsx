// ✅ Articles d'un document (listes de ventes / achats) : référence + désignation, quantité
const ArticlesDocument = ({ articles = [], max = 4 }) => {
  if (!articles.length) return <span className="at-muted">—</span>;
  const vus = articles.slice(0, max);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 340, fontSize: 12.5, lineHeight: 1.3 }}>
      {vus.map((a, i) => (
        <div key={i}>
          {a.reference && <b>{a.reference}</b>}{a.reference && a.designation ? " · " : ""}{a.designation}
          {Number(a.quantite) !== 1 ? <span className="at-muted"> ×{a.quantite}</span> : null}
        </div>
      ))}
      {articles.length > max && <div className="at-muted">+ {articles.length - max} autre(s)</div>}
    </div>
  );
};

export default ArticlesDocument;
