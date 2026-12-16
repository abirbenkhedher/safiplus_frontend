import React, { useState } from "react";
import KpiGrid from "./KpiGrid";
import StatCard from "../common/StatCard";
import { FaTools, FaHourglassHalf, FaCogs, FaChartLine, FaChevronRight, FaChevronDown } from "react-icons/fa";

// ============================================================
// ✅ RÉPARÉS NON LIVRÉS (cahier complémentaire §1.6) — indicateur indépendant
// Appareils réparés encore à l'atelier : CA potentiel, coût des pièces engagées,
// marge directe potentielle. Situation actuelle (pas de période), hors CA réalisé.
// ============================================================
const fmt = (n) =>
  new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(n || 0);
// Marge potentielle = CA − pièces − dépenses directes déjà payées pour ces dossiers
const res = (x) => x.resultat_potentiel ?? x.marge_directe;
const taux = (x) => (x.ca > 0 ? Math.round((res(x) / x.ca) * 1000) / 10 : 0);
const tone = (n) => ((n || 0) >= 0 ? "#10b981" : "#ef4444");

const ReparesNonLivres = ({ data, loading }) => {
  const [ouvertes, setOuvertes] = useState({});
  if (!loading && !data) return null;
  const d = data || {};
  const familles = d.familles || [];

  return (
    <div className="rnl">
      <div className="rnl-head">
        <h3>🛠️ Réparés non livrés <span>situation aujourd'hui</span></h3>
        <p>
          Appareils au statut « Réparé », encore à l'atelier. Ces montants sont <strong>potentiels</strong> : ils
          n'entrent dans le CA réalisé qu'à la livraison (« Sortie réparée »). Les dépenses directes déjà payées pour ces dossiers attendent aussi la livraison.
        </p>
      </div>
      <KpiGrid>
        <StatCard icon={<FaTools />} label="Appareils réparés non livrés" color="#0ea5e9" bg="#0ea5e91a"
          value={loading ? "—" : fmt(d.nb)}
          hint={d.plus_30j > 0 ? `dont ${d.plus_30j} réparé(s) depuis plus de 30 jours` : "à remettre aux clients"} />
        <StatCard icon={<FaHourglassHalf />} label="CA potentiel TTC" color="#4361ee" bg="#4361ee1a"
          value={loading ? "—" : `${fmt(d.ca_ttc ?? d.ca)} DT`}
          hint={`HT ${fmt(d.ca)} DT · déjà encaissé (acomptes) ${fmt(d.encaisse)} DT · reste ${fmt(d.reste)} DT`} />
        <StatCard icon={<FaCogs />} label="Coûts engagés" color="#f59e0b" bg="#f59e0b1a"
          value={loading ? "—" : `${fmt((d.cout_pieces || 0) + (d.depenses_engagees || 0))} DT`}
          hint={`pièces ${fmt(d.cout_pieces)} DT · dépenses directes ${fmt(d.depenses_engagees)} DT`} />
        <StatCard icon={<FaChartLine />} label="Marge potentielle" color={tone(res(d))} bg={`${tone(res(d))}1a`}
          valueColor={tone(res(d))}
          value={loading ? "—" : `${fmt(res(d))} DT`} hint={`${taux(d)} % du CA potentiel (après pièces et dépenses directes)`} />
      </KpiGrid>

      {familles.length > 0 && (
        <div className="rnl-scroll">
          <table className="rnl-table">
            <thead>
              <tr>
                <th className="rnl-left">Famille / catégorie</th>
                <th>Appareils</th><th>CA potentiel TTC</th><th>Coût pièces</th><th>Dépenses engagées</th><th>Marge potentielle</th><th>Taux</th><th>+ 30 jours</th>
              </tr>
            </thead>
            <tbody>
              {familles.map((f) => {
                const open = !!ouvertes[f.cle];
                const ligne = (x) => (
                  <>
                    <td>{fmt(x.nb)}</td><td><b>{fmt(x.ca_ttc ?? x.ca)}</b><div style={{ fontSize: 11, color: "var(--gray-500)" }}>HT {fmt(x.ca)}</div></td><td>{fmt(x.cout_pieces)}</td><td>{fmt(x.depenses_engagees)}</td>
                    <td style={{ color: tone(res(x)), fontWeight: 700 }}>{fmt(res(x))}</td>
                    <td>{fmt(taux(x))} %</td><td>{x.plus_30j || ""}</td>
                  </>
                );
                return (
                  <React.Fragment key={f.cle}>
                    <tr className="rnl-fam" onClick={() => setOuvertes((o) => ({ ...o, [f.cle]: !o[f.cle] }))}>
                      <td className="rnl-left">
                        <button type="button" className="rnl-toggle" aria-expanded={open}
                          aria-label={`${open ? "Masquer" : "Afficher"} les catégories de ${f.famille}`}>
                          {open ? <FaChevronDown /> : <FaChevronRight />}
                        </button>
                        <strong>{f.famille}</strong>
                      </td>
                      {ligne(f)}
                    </tr>
                    {open && f.categories.map((c) => (
                      <tr key={c.categorie} className="rnl-cat"><td className="rnl-left">{c.categorie}</td>{ligne(c)}</tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <style>{`
        .rnl { margin: 24px 0; }
        .rnl-head h3 { font-size: 15px; font-weight: 700; margin: 0 0 4px; color: var(--gray-800); }
        .rnl-head h3 span { font-size: 11px; font-weight: 600; color: #0284c7; background: rgba(14,165,233,0.1); border-radius: 999px; padding: 2px 8px; margin-left: 6px; }
        .rnl-head p { font-size: 12.5px; color: var(--gray-600); margin: 0 0 12px; }
        .rnl-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; margin-top: 12px; }
        .rnl-table { width: 100%; border-collapse: collapse; font-size: 12.5px; min-width: 640px; }
        .rnl-table th, .rnl-table td { padding: 8px 10px; text-align: right; white-space: nowrap; border-bottom: 1px solid var(--gray-100); font-variant-numeric: tabular-nums; }
        .rnl-table th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .4px; color: var(--gray-500); background: var(--gray-50); font-weight: 700; }
        .rnl-table .rnl-left { text-align: left; }
        .rnl-fam { cursor: pointer; }
        .rnl-fam:hover td { background: var(--gray-50); }
        .rnl-cat td { color: var(--gray-600); background: var(--gray-50); }
        .rnl-cat .rnl-left { padding-left: 36px; }
        .rnl-toggle { border: none; background: transparent; color: var(--gray-500); padding: 0 8px 0 0; cursor: pointer; font-size: 11px; }
        [data-theme="dark"] .rnl-table th, [data-theme="dark"] .rnl-cat td { background: #222633; }
      `}</style>
    </div>
  );
};

export default ReparesNonLivres;
