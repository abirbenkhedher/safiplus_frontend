import { useEffect, useMemo, useState } from "react";
import { FaFileExcel, FaSitemap, FaChevronRight, FaChevronDown } from "react-icons/fa";
import { getStatsCatalogue, telechargerStatsCatalogue } from "../../api/catalogue";
import { Page, PageHeader, Alert, Kpi, PeriodeFilter } from "../../components/atelier/ui";
import { usePeriode, tnd, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ §2.3 lot 2 — VENTES PAR CATALOGUE
//   Tableau dépliable : Chargeurs → Type C → Inkax → articles.
//   Vendus (nets des retours), CA HT, marge, stock, couverture en jours,
//   alerte « à recommander ». Même règle de comptage que le rapport commercial.
// ============================================================
const nb = (v) => (Number.isInteger(v) ? v : Number(v || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 }));

const Couverture = ({ x, alerteJours }) => {
  if (x.couverture === null) return <span className="at-muted">{x.stock > 0 ? "aucune vente" : "—"}</span>;
  return (
    <span style={{ color: x.alerte ? "#dc2626" : undefined, fontWeight: x.alerte ? 700 : undefined }} title={`${x.parJour} par jour`}>
      {nb(x.couverture)} j{x.alerte && <span className="badge-modern badge-modern-danger ms-1" title={`Moins de ${alerteJours} jours de stock`}>À recommander</span>}
    </span>
  );
};

const StatsCatalogue = () => {
  const [range, setRange] = usePeriode("stats-catalogue");
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState(null);
  const [ouverts, setOuverts] = useState(() => new Set());
  useEffect(() => {
    getStatsCatalogue({ from: range.from, to: range.to }).then((x) => setR(x.data.data)).catch((e) => setMsg(errMsg(e)));
  }, [range]);

  const enfants = useMemo(() => {
    const m = new Map();
    (r?.noeuds || []).forEach((n) => {
      const k = String(n.parent || "racine");
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(n);
    });
    return m;
  }, [r]);
  const articlesDe = useMemo(() => {
    const m = new Map();
    (r?.articles || []).forEach((a) => {
      const k = String(a.catalogue || "aucun");
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(a);
    });
    return m;
  }, [r]);
  const avecAtelier = (r?.total?.atelier || 0) !== 0;
  const basculer = (k) => setOuverts((s) => { const x = new Set(s); if (x.has(k)) x.delete(k); else x.add(k); return x; });
  const toutDeplier = () => setOuverts(new Set(["aucun", ...(r?.noeuds || []).map((n) => String(n._id))]));

  const cellules = (x) => (
    <>
      <td className="text-end"><b>{nb(x.vendus)}</b></td>
      {avecAtelier && <td className="text-end">{nb(x.atelier) || "—"}</td>}
      <td className="text-end">{tnd(x.caHT)}</td>
      <td className="text-end">{tnd(x.marge)}{x.tauxMarge !== null && <span className="at-muted" style={{ fontSize: 11 }}> ({x.tauxMarge} %)</span>}</td>
      <td className="text-end">{nb(x.stock)}</td>
      <td className="text-end"><Couverture x={x} alerteJours={r.alerteJours} /></td>
    </>
  );
  const lignesArticles = (cle, prof) => (ouverts.has(cle) ? (articlesDe.get(cle) || []) : []).map((a) => (
    <tr key={`a-${a._id}`} style={{ background: "var(--gray-50)" }}>
      <td style={{ paddingLeft: 12 + prof * 22 }}>
        • {a.nom} {a.reference && <span className="at-muted" style={{ fontFamily: "monospace", fontSize: 11.5 }}>{a.reference}</span>}
      </td>
      {cellules(a)}
    </tr>
  ));
  const lignesNoeuds = (parent, prof) => (enfants.get(String(parent || "racine")) || []).flatMap((n) => {
    const k = String(n._id);
    const ouvert = ouverts.has(k);
    return [
      <tr key={k} style={{ cursor: "pointer", fontWeight: prof === 0 ? 700 : 500 }} onClick={() => basculer(k)}>
        <td style={{ paddingLeft: 12 + prof * 22 }}>
          {ouvert ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />} {n.nom}
          <span className="at-muted" style={{ fontSize: 11, fontWeight: 400 }}> · {n.articles} article(s)</span>
        </td>
        {cellules(n)}
      </tr>,
      ...(ouvert ? [...lignesNoeuds(n._id, prof + 1), ...lignesArticles(k, prof + 1)] : []),
    ];
  });

  return (
    <Page>
      <PageHeader icon={<FaSitemap />} title="Ventes par catalogue" subtitle="Ce qui se vend, ce qui rapporte, ce qu'il reste en stock : cliquez sur une ligne pour descendre dans le catalogue">
        <button type="button" className="btn-modern btn-modern-outline" onClick={() => telechargerStatsCatalogue({ from: range.from, to: range.to }).catch((e) => setMsg(errMsg(e)))}><FaFileExcel /> Excel</button>
      </PageHeader>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange} />
      {r && (
        <>
          <div className="row g-3 mb-3">
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Articles vendus" value={nb(r.total.vendus)} hint={`${r.periode.jours} jour(s)`} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="success" label="CA HT articles" value={tnd(r.total.caHT)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="success" label="Marge" value={tnd(r.total.marge)} hint={r.total.tauxMarge !== null ? `${r.total.tauxMarge} %` : undefined} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="danger" label="À recommander" value={(r.articles || []).filter((a) => a.alerte).length} hint={`moins de ${r.alerteJours} jours de stock`} /></div>
          </div>
          <div className="d-flex justify-content-end gap-2 mb-2">
            <button type="button" className="at-link" onClick={toutDeplier}>Tout déplier</button>
            <button type="button" className="at-link" onClick={() => setOuverts(new Set())}>Tout replier</button>
          </div>
          <div className="card-modern at-table-wrap">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{r.niveaux.join(" › ")}</th><th className="text-end">Vendus</th>{avecAtelier && <th className="text-end" title="Pièces utilisées en réparation">Atelier</th>}
                  <th className="text-end">CA HT</th><th className="text-end">Marge</th><th className="text-end">Stock</th><th className="text-end">Couverture</th>
                </tr>
              </thead>
              <tbody>
                {lignesNoeuds(null, 0)}
                {r.nonClasses.articles > 0 && (
                  <>
                    <tr style={{ cursor: "pointer", fontWeight: 700 }} onClick={() => basculer("aucun")}>
                      <td>{ouverts.has("aucun") ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />} Non classés <span className="at-muted" style={{ fontSize: 11, fontWeight: 400 }}> · {r.nonClasses.articles} article(s)</span></td>
                      {cellules(r.nonClasses)}
                    </tr>
                    {lignesArticles("aucun", 1)}
                  </>
                )}
                <tr style={{ fontWeight: 800, borderTop: "2px solid var(--gray-300)" }}><td>TOTAL</td>{cellules(r.total)}</tr>
              </tbody>
            </table>
          </div>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
            Vendus = factures et tickets de la période, moins les retours (un BL compte quand il est facturé). Couverture = stock ÷ (ventes + atelier) par jour.
            Les ventes passées suivent le classement actuel de l'article.
          </div>
        </>
      )}
    </Page>
  );
};

export default StatsCatalogue;
