import React, { useState } from "react";
import { useStatistiques } from "../../../hooks/useStatistiques";
import { useStatistiquesContext } from "../../../context/StatistiquesContext";
import KpiGrid from "../../../components/statistiques/KpiGrid";
import StatCard from "../../../components/common/StatCard";
import ChartCard from "../../../components/statistiques/ChartCard";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine,
} from "recharts";
import {
  FaMoneyBillWave, FaCogs, FaUserTie, FaChartLine, FaReceipt, FaCoins,
  FaChevronRight, FaChevronDown, FaFileCsv, FaInfoCircle, FaCheckCircle, FaMobileAlt,
} from "react-icons/fa";

// ============================================================
// ✅ BÉNÉFICE DÉTAILLÉ PAR FAMILLE (et catégories)
// - Marge directe : CA − pièces consommées − commissions (données réelles)
// - Bénéfice     : CA − quote-part des dépenses réparation + diverses
//                  (réparties au prorata du CA) → total = onglet Bénéfices
// ============================================================

const fmt = (n) =>
  new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(n || 0);
const tone = (n) => ((n || 0) >= 0 ? "#10b981" : "#ef4444");

const COLONNES = [
  { key: "nb_reparations", label: "Nb", money: false },
  { key: "ca", label: "CA HT" },
  { key: "part_ca", label: "Part CA", suffix: " %", money: false },
  { key: "encaisse", label: "Encaissé TTC" },
  { key: "reste", label: "Reste" },
  { key: "cout_pieces", label: "Coût pièces" },
  { key: "commissions", label: "Commissions" },
  { key: "marge_directe", label: "Marge directe", signed: true },
  { key: "depenses_directes", label: "Dép. de la famille" },
  { key: "depenses_generales", label: "Dép. générales (qp)" },
  // ✅ Primes sur bénéfice (Rémunération) : déduites du bénéfice de leur source
  { key: "primes", label: "Primes", primes: true },
  { key: "benefice", label: "Bénéfice", signed: true, strong: true },
  { key: "taux_benefice", label: "Taux", suffix: " %", money: false, signed: true },
  // ✅ Réparations clôturées sur la période (sorties réparées et payées)
  { key: "nb_cloturees", label: "Nb clôt.", money: false, cloture: true },
  { key: "ca_cloture", label: "Revenu clôturé HT", cloture: true },
  { key: "benefice_cloture", label: "Net clôturé", signed: true, strong: true, cloture: true },
];

/** Colonnes « clôturé » : fond distinct, séparateur avant la première. */
const cloCls = (c) => (c.cloture ? (c.key === "nb_cloturees" ? "bf-clo bf-clo-debut" : "bf-clo") : undefined);

const cell = (row, c) => {
  const v = row[c.key];
  if (v === null || v === undefined) return <span style={{ color: "var(--gray-400)" }}>—</span>;
  const text = c.money === false ? `${fmt(v)}${c.suffix || ""}` : fmt(v);
  return (
    <span style={{
      color: c.signed ? tone(v) : undefined,
      fontWeight: c.strong ? 800 : undefined,
    }}>
      {text}
    </span>
  );
};

/** Familles affichées : réparations + vente occasion (famille à part). */
const famillesDe = (data) => [...(data?.familles || []), data?.famille_occasion].filter(Boolean);

const exportCSV = (data, period) => {
  const head = ["Famille", "Catégorie", ...COLONNES.map((c) => c.label)];
  const lines = [head];
  const num = (v) => (v === null || v === undefined ? "" : String(v).replace(".", ","));
  famillesDe(data).forEach((f) => {
    lines.push([f.famille, "(total famille)", ...COLONNES.map((c) => num(f[c.key]))]);
    f.categories.forEach((c) => lines.push([f.famille, c.categorie, ...COLONNES.map((k) => num(c[k.key]))]));
  });
  if (data?.totaux) lines.push([data?.totaux_avec_occasion ? "TOTAL RÉPARATIONS" : "TOTAL", "", ...COLONNES.map((c) => num(data.totaux[c.key]))]);
  if (data?.totaux_avec_occasion) lines.push(["TOTAL ATELIER + OCCASION", "", ...COLONNES.map((c) => num(data.totaux_avec_occasion[c.key]))]);
  const csv = lines.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `benefice-familles_${period.from}_${period.to}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
};

const BeneficeFamillesTab = () => {
  const { data, loading, error } = useStatistiques("beneficeFamilles");
  const { period } = useStatistiquesContext();
  const [ouvertes, setOuvertes] = useState({});
  const t = data?.totaux;
  const occ = data?.famille_occasion;
  const tAll = data?.totaux_avec_occasion;
  const familles = famillesDe(data);
  const primes = data?.primes;
  const avecPrimes = (primes?.nb || 0) > 0;
  const cols = avecPrimes ? COLONNES : COLONNES.filter((c) => !c.primes);
  const totalPrimes = (primes?.familles || 0) + (primes?.occasion || 0) + (primes?.total || 0);

  const toggle = (nom) => setOuvertes((o) => ({ ...o, [nom]: !o[nom] }));

  const kpis = [
    { icon: <FaMoneyBillWave />, label: "CA HT", value: t?.ca, sub: `${t?.nb_reparations || 0} réparation(s)`, color: "#4361ee" },
    { icon: <FaCogs />, label: "Coût pièces", value: t?.cout_pieces, sub: "pièces consommées", color: "#f59e0b" },
    { icon: <FaUserTie />, label: "Commissions", value: t?.commissions, sub: "réparateurs", color: "#8b5cf6" },
    { icon: <FaChartLine />, label: "Marge directe", value: t?.marge_directe, sub: `${t?.taux_marge_directe || 0} % du CA`, color: tone(t?.marge_directe) },
    { icon: <FaReceipt />, label: "Dépenses", value: t?.depenses_total, sub: `famille : ${fmt(t?.depenses_directes)} · générales : ${fmt(t?.depenses_generales)}`, color: "#ef4444" },
    { icon: <FaCoins />, label: "Bénéfice net", value: t?.benefice, sub: `${t?.taux_benefice || 0} % du CA`, color: tone(t?.benefice) },
    { icon: <FaCheckCircle />, label: "Revenu clôturé HT", value: t?.ca_cloture, sub: `${t?.nb_cloturees || 0} réparation(s) clôturée(s)`, color: "#0ea5e9" },
    { icon: <FaCoins />, label: "Net clôturé", value: t?.benefice_cloture, sub: `${t?.taux_benefice_cloture || 0} % du revenu clôturé`, color: tone(t?.benefice_cloture) },
    // ✅ Vente occasion (famille à part) et total de l'atelier
    occ && { icon: <FaMobileAlt />, label: "Bénéfice occasion", value: occ.benefice, sub: `${occ.nb_reparations} appareil(s) vendu(s) · marge ${fmt(occ.marge_directe)} DT`, color: tone(occ.benefice) },
    avecPrimes && { icon: <FaUserTie />, label: "Primes sur bénéfice", value: totalPrimes, sub: `familles ${fmt(primes.familles)} · occasion ${fmt(primes.occasion)} · total ${fmt(primes.total)}`, color: "#d97706" },
    tAll && { icon: <FaCoins />, label: occ ? "Bénéfice atelier + occasion" : "Bénéfice total", value: tAll.benefice, sub: `${tAll.taux_benefice || 0} % du CA total (${fmt(tAll.ca)} DT)`, color: tone(tAll.benefice) },
  ].filter(Boolean);

  const chartData = familles.map((f) => ({
    famille: f.famille, CA: f.ca, Dépenses: f.depenses_total, Bénéfice: f.benefice,
  }));
  const sansCout = t?.pieces_sans_cout || 0;

  return (
    <div className="bf-tab">
      <KpiGrid>
        {kpis.map((k) => (
          <StatCard
            key={k.label}
            icon={k.icon}
            label={k.label}
            color={k.color}
            bg={`${k.color}1a`}
            value={loading ? "—" : `${fmt(k.value)} DT`}
            valueColor={k.label.startsWith("Bénéfice") || k.label.startsWith("Marge") || k.label.startsWith("Net") ? k.color : undefined}
            hint={k.sub}
          />
        ))}
      </KpiGrid>

      <div className="bf-note">
        <FaInfoCircle style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong>Marge directe</strong> = CA − coût des pièces consommées − commissions (données réelles de chaque réparation).{" "}
          <strong>Bénéfice</strong> = CA − quote-part des dépenses réparation et diverses
          ({fmt(data?.depenses_a_repartir?.total)} DT), réparties{" "}
          {data?.cle_repartition === "nb_reparations" ? "au nombre de réparations" : "au prorata du CA"} :
          le total est égal au bénéfice net de l'onglet « Bénéfices ».{" "}
          <strong>Revenu clôturé / Net clôturé</strong> : même calcul sur les réparations <em>clôturées</em> pendant la
          période (sorties réparées et payées), quelle que soit leur date de réception.
          {sansCout > 0 && (
            <> ⚠️ {sansCout} pièce(s) sans coût enregistré : coût pièces sous-estimé.</>
          )}
          {occ && (
            <>
              <br />📱 <strong>VENTE OCCASION</strong> : appareils <em>remis au client</em> pendant la période.
              « Coût pièces » = coût des appareils (achat + frais) ; « Dép. de la famille » = dépenses de l'occasion
              (publicité, transport…). Les dépenses générales de l'atelier restent sur les réparations.
              {occ.nb_sans_cout > 0 && <> ⚠️ {occ.nb_sans_cout} vente(s) sans prix d'achat ({fmt(occ.ca_sans_cout)} DT) : hors calcul, à compléter dans la vente.</>}
            </>
          )}
        </div>
      </div>

      <div style={{ marginBottom: "24px" }}>
        <ChartCard
          title="📊 CA / Dépenses / Bénéfice par famille"
          loading={loading} error={error}
          empty={!chartData.length}
          height={320}
        >
          <ResponsiveContainer>
            <BarChart data={chartData} margin={{ left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="famille" fontSize={11} interval={0} />
              <YAxis fontSize={11} tickFormatter={(v) => fmt(v)} />
              <Tooltip formatter={(v) => `${fmt(v)} DT`} />
              <Legend />
              <ReferenceLine y={0} stroke="#9ca3af" />
              <Bar dataKey="CA" fill="#4361ee" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Dépenses" fill="#ef4444" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bénéfice" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="card-modern bf-card">
        <div className="bf-card-head">
          <h3>🗂️ Détail par famille</h3>
          <button
            type="button"
            className="btn-modern btn-modern-outline btn-sm"
            disabled={!familles.length}
            onClick={() => exportCSV(data, period)}
          >
            <FaFileCsv /> Exporter (CSV)
          </button>
        </div>

        {loading ? (
          <div className="bf-empty">Chargement...</div>
        ) : error ? (
          <div className="bf-empty" style={{ color: "var(--danger)" }}>⚠️ {error}</div>
        ) : !familles.length ? (
          <div className="bf-empty">Aucune réparation sur la période</div>
        ) : (
          <div className="bf-scroll">
            <table className="bf-table">
              <thead>
                <tr>
                  <th className="bf-sticky">Famille / catégorie</th>
                  {cols.map((c) => <th key={c.key} className={cloCls(c)}>{c.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {familles.map((f) => {
                  const open = !!ouvertes[f.famille];
                  return (
                    <React.Fragment key={f.famille}>
                      <tr className={`bf-row-fam${f.occasion ? " bf-row-occ" : ""}`} onClick={() => toggle(f.famille)}>
                        <td className="bf-sticky">
                          <button type="button" className="bf-toggle" aria-expanded={open}
                            aria-label={`${open ? "Masquer" : "Afficher"} les catégories de ${f.famille}`}>
                            {open ? <FaChevronDown /> : <FaChevronRight />}
                          </button>
                          <strong>{f.occasion ? "📱 " : ""}{f.famille}</strong>
                          <span className="bf-count">{f.categories.length} cat.</span>
                        </td>
                        {cols.map((c) => <td key={c.key} className={cloCls(c)}>{cell(f, c)}</td>)}
                      </tr>
                      {open && f.categories.map((c) => (
                        <tr key={`${f.famille}-${c.categorie}`} className="bf-row-cat">
                          <td className="bf-sticky">{c.categorie}</td>
                          {cols.map((col) => <td key={col.key} className={cloCls(col)}>{cell(c, col)}</td>)}
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className="bf-sticky">{tAll ? "Total réparations" : "Total"}</td>
                  {cols.map((c) => <td key={c.key} className={cloCls(c)}>{cell(t, c)}</td>)}
                </tr>
                {(primes?.total || 0) > 0 && (
                  <tr>
                    <td className="bf-sticky">Primes sur bénéfice total</td>
                    {cols.map((c) => (
                      <td key={c.key} className={cloCls(c)}>
                        {c.primes ? fmt(primes.total) : ["benefice", "benefice_cloture"].includes(c.key) ? <span style={{ color: tone(-1) }}>−{fmt(primes.total)}</span> : ""}
                      </td>
                    ))}
                  </tr>
                )}
                {tAll && (
                  <tr className="bf-total-all">
                    <td className="bf-sticky">{occ ? "Total atelier + occasion" : "Total général"}</td>
                    {cols.map((c) => <td key={c.key} className={cloCls(c)}>{cell(tAll, c)}</td>)}
                  </tr>
                )}
              </tfoot>
            </table>
          </div>
        )}
      </div>

      <style>{`
        .bf-note {
          display: flex; gap: 10px; font-size: 12.5px; line-height: 1.5; color: var(--gray-600);
          background: var(--gray-50); border: 1px solid var(--gray-200); border-radius: 12px;
          padding: 12px 14px; margin-bottom: 24px;
        }
        .bf-card { padding: 20px; }
        .bf-card-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 14px; }
        .bf-card-head h3 { font-size: 15px; font-weight: 700; margin: 0; color: var(--gray-800); }
        .bf-empty { text-align: center; padding: 24px; color: var(--gray-500); font-size: 13px; }
        .bf-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .bf-table { width: 100%; border-collapse: collapse; font-size: 12.5px; min-width: 1100px; }
        .bf-table th, .bf-table td { padding: 9px 10px; text-align: right; white-space: nowrap; border-bottom: 1px solid var(--gray-100); font-variant-numeric: tabular-nums; }
        .bf-table th { font-size: 10.5px; text-transform: uppercase; letter-spacing: .4px; color: var(--gray-500); background: var(--gray-50); font-weight: 700; }
        .bf-table .bf-sticky { text-align: left; position: sticky; left: 0; background: var(--white, #fff); z-index: 1; min-width: 190px; }
        .bf-table th.bf-sticky { background: var(--gray-50); }
        .bf-row-fam { cursor: pointer; }
        .bf-row-fam:hover td { background: var(--gray-50); }
        .bf-row-cat td { color: var(--gray-600); background: var(--gray-50); }
        .bf-row-cat .bf-sticky { padding-left: 40px; background: var(--gray-50); }
        .bf-toggle { border: none; background: transparent; color: var(--gray-500); padding: 0 8px 0 0; cursor: pointer; font-size: 11px; }
        .bf-count { margin-left: 8px; font-size: 10.5px; color: var(--gray-500); font-weight: 600; }
        .bf-table tfoot td { font-weight: 800; border-top: 2px solid var(--gray-200); background: var(--gray-50); }
        .bf-row-occ td { border-top: 2px dashed rgba(139,92,246,0.35); }
        .bf-row-occ .bf-sticky strong { color: #7c3aed; }
        .bf-table tfoot .bf-total-all td { border-top: 1px solid var(--gray-200); color: var(--gray-900); }
        .bf-table th.bf-clo { color: #0284c7; background: rgba(14,165,233,0.08); }
        .bf-table td.bf-clo { background: rgba(14,165,233,0.04); }
        .bf-table .bf-clo-debut { border-left: 2px solid rgba(14,165,233,0.35); }
        [data-theme="dark"] .bf-table .bf-sticky { background: #1a1d27; }
        [data-theme="dark"] .bf-table th, [data-theme="dark"] .bf-table th.bf-sticky,
        [data-theme="dark"] .bf-note, [data-theme="dark"] .bf-row-cat td,
        [data-theme="dark"] .bf-row-cat .bf-sticky, [data-theme="dark"] .bf-table tfoot td { background: #222633; }
      `}</style>
    </div>
  );
};

export default BeneficeFamillesTab;
