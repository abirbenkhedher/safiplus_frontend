import React, { useState } from "react";
import { useStatistiques } from "../../../hooks/useStatistiques";
import { useStatistiquesContext } from "../../../context/StatistiquesContext";
import KpiGrid from "../../../components/statistiques/KpiGrid";
import StatCard from "../../../components/common/StatCard";
import ChartCard from "../../../components/statistiques/ChartCard";
import ReparesNonLivres from "../../../components/statistiques/ReparesNonLivres";
import RepartitionDepensesModal from "../../../components/statistiques/RepartitionDepensesModal";
import { useAuth } from "../../../context/AuthContext";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine,
} from "recharts";
import {
  FaMoneyBillWave, FaCogs, FaUserTie, FaChartLine, FaReceipt, FaCoins,
  FaChevronRight, FaChevronDown, FaFileCsv, FaInfoCircle, FaCheckCircle, FaMobileAlt,
} from "react-icons/fa";

// ============================================================
// ✅ BÉNÉFICE DÉTAILLÉ PAR FAMILLE (et catégories)
//  marge directe = CA − pièces ; bénéfice net = marge − charges hors commissions ;
//  net clôturé = même calcul sur les réparations clôturées ;
//  bénéfice final (clôturé) = net (clôturé) − primes et commissions (imputables)
// ============================================================

const fmt = (n) =>
  new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(n || 0);
const tone = (n) => ((n || 0) >= 0 ? "#10b981" : "#ef4444");

const COLONNES = [
  { key: "nb_reparations", label: "Nb", money: false },
  { key: "ca", label: "CA réalisé HT" },
  { key: "cout_pieces", label: "Coût pièces" },
  { key: "marge_directe", label: "Marge directe", signed: true },
  { key: "charges_hors_commissions", label: "Charges hors comm." },
  { key: "benefice", label: "Bénéfice net", signed: true, strong: true },
  { key: "taux_benefice", label: "Taux net", suffix: " %", money: false, signed: true },
  // ✅ Réparations clôturées sur la période (réalisées, livrées, entièrement payées)
  { key: "nb_cloturees", label: "Nb clôt.", money: false, groupe: "clo", debut: true },
  { key: "ca_cloture", label: "CA clôturé HT", groupe: "clo" },
  { key: "benefice_cloture", label: "Net clôturé", signed: true, strong: true, groupe: "clo" },
  { key: "taux_benefice_cloture", label: "Taux net clôt.", suffix: " %", money: false, signed: true, groupe: "clo" },
  // ✅ Après primes et commissions (charges et commissions distinctes : pas de double déduction)
  { key: "primes_commissions", label: "Primes et commissions", groupe: "fin", debut: true },
  { key: "benefice_final", label: "Bénéfice final", signed: true, strong: true, groupe: "fin" },
  { key: "taux_benefice_final", label: "Taux final", suffix: " %", money: false, signed: true, groupe: "fin" },
  { key: "primes_commissions_cloture", label: "Comm. imputées clôt.", groupe: "fin" },
  { key: "benefice_final_cloture", label: "Final clôturé", signed: true, strong: true, groupe: "fin" },
  { key: "taux_benefice_final_cloture", label: "Taux final clôt.", suffix: " %", money: false, signed: true, groupe: "fin" },
];

/** Groupes « clôturé » et « final » : fond distinct, séparateur avant la première colonne. */
const cloCls = (c) => (c.groupe ? `bf-${c.groupe}${c.debut ? " bf-clo-debut" : ""}` : undefined);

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
  const { data, loading, error, refetch } = useStatistiques("beneficeFamilles");
  const { isAdmin } = useAuth();
  const [reglage, setReglage] = useState(false);
  const { period } = useStatistiquesContext();
  const [ouvertes, setOuvertes] = useState({});
  const t = data?.totaux;
  const occ = data?.famille_occasion;
  const tAll = data?.totaux_avec_occasion;
  const familles = famillesDe(data);
  const primes = data?.primes;
  const cols = COLONNES;
  const fin = tAll || t; // total général (atelier + occasion, primes sur total comprises)

  const toggle = (nom) => setOuvertes((o) => ({ ...o, [nom]: !o[nom] }));

  const kpis = [
    { icon: <FaMoneyBillWave />, label: "CA réalisé HT", value: fin?.ca, sub: `${fin?.nb_reparations || 0} réparation(s) / vente(s)`, color: "#4361ee" },
    { icon: <FaCogs />, label: "Coût pièces", value: fin?.cout_pieces, sub: "pièces consommées, appareils vendus", color: "#f59e0b" },
    { icon: <FaChartLine />, label: "Marge directe", value: fin?.marge_directe, sub: `${fin?.taux_marge_directe || 0} % du CA`, color: tone(fin?.marge_directe) },
    { icon: <FaReceipt />, label: "Charges hors commissions", value: fin?.charges_hors_commissions, sub: `famille : ${fmt(fin?.depenses_directes)} · générales : ${fmt(fin?.depenses_generales)}`, color: "#ef4444" },
    { icon: <FaCoins />, label: "Bénéfice net", value: fin?.benefice, sub: `${fin?.taux_benefice || 0} % du CA`, color: tone(fin?.benefice) },
    { icon: <FaCheckCircle />, label: "Net clôturé", value: fin?.benefice_cloture, sub: `${fin?.taux_benefice_cloture || 0} % · ${fin?.nb_cloturees || 0} clôturée(s)`, color: tone(fin?.benefice_cloture) },
    { icon: <FaUserTie />, label: "Primes et commissions", value: fin?.primes_commissions, sub: `commissions ${fmt((fin?.commissions || 0) + (fin?.commissions_benefice || 0))} · primes ${fmt(fin?.primes)}`, color: "#8b5cf6" },
    { icon: <FaCoins />, label: "Bénéfice final", value: fin?.benefice_final, sub: `${fin?.taux_benefice_final || 0} % du CA`, color: tone(fin?.benefice_final) },
    { icon: <FaCheckCircle />, label: "Bénéfice final clôturé", value: fin?.benefice_final_cloture, sub: `${fin?.taux_benefice_final_cloture || 0} % du CA clôturé`, color: tone(fin?.benefice_final_cloture) },
    occ && { icon: <FaMobileAlt />, label: "Bénéfice final occasion", value: occ.benefice_final, sub: `${occ.nb_reparations} appareil(s) vendu(s) · marge ${fmt(occ.marge_directe)} DT`, color: tone(occ.benefice_final) },
  ].filter(Boolean);

  const chartData = familles.map((f) => ({
    famille: f.famille, CA: f.ca, Charges: f.charges_hors_commissions, "Primes et commissions": f.primes_commissions, "Bénéfice final": f.benefice_final,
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
          <strong>CA réalisé</strong> = réparations passées en « Sortie réparée » pendant la période (date de livraison),
          payées ou non (crédit et paiement partiel inclus) ; une réparation terminée mais pas encore livrée n'y entre pas.{" "}
          <strong>Marge directe</strong> = CA − coût des pièces consommées.{" "}
          <strong>Charges hors commissions</strong> = dépenses de la famille + part des dépenses générales
          ({fmt(data?.depenses_a_repartir?.total)} DT, réparties {({ nb_reparations: "au nombre de réparations", egal: "à parts égales entre les familles actives", fixe: "selon les pourcentages fixés" })[data?.cle_repartition] || "au prorata du CA"}
          {isAdmin() && (<>{" — "}<button type="button" className="bf-lien" onClick={() => setReglage(true)}>modifier la répartition</button></>)}).{" "}
          <strong>Dépenses d'un dossier</strong> : comptées avec le dossier (livraison → net, paiement complet → net clôturé) ; perte constatée → au mois du constat.{" "}
          <strong>Bénéfice net</strong> = marge directe − charges.{" "}
          <strong>Net clôturé</strong> : même calcul sur les réparations <em>clôturées</em> pendant la période
          (réalisées, livrées et entièrement payées : reste 0), quelle que soit leur date de réception, avec les seules <strong>dépenses imputables</strong> :
          charges de la famille × CA clôturé ÷ CA réalisé (ex. 2 000 DT de charges, 8 000 clôturés sur 10 000 réalisés → 1 600 DT).{" "}
          <strong>Primes et commissions</strong> = commissions des réparations (pièces, interventions) + commissions sur bénéfice
          + primes sur bénéfice ; <strong>Bénéfice final</strong> = net − primes et commissions ;{" "}
          <strong>Final clôturé</strong> = net clôturé − commissions imputables aux réparations clôturées.
          Charges et commissions sont distinctes : rien n'est déduit deux fois.
          {sansCout > 0 && (
            <> ⚠️ {sansCout} pièce(s) sans coût enregistré : coût pièces sous-estimé.</>
          )}
          {occ && (
            <>
              <br />📱 <strong>VENTE OCCASION</strong> : bénéfice net = appareils <em>remis au client</em> pendant la période ; net clôturé = ventes remises <em>et soldées</em> (reste 0) pendant la période.
              « Coût pièces » = coût des appareils (achat + frais) ; « Dép. de la famille » = dépenses de l'occasion
              (publicité, transport…). Les dépenses générales de l'atelier restent sur les réparations.
              {occ.nb_sans_cout > 0 && <> ⚠️ {occ.nb_sans_cout} vente(s) sans prix d'achat saisi ({fmt(occ.ca_sans_cout)} DT) : comptée(s) avec un coût 0.</>}
            </>
          )}
        </div>
      </div>

      <div style={{ marginBottom: "24px" }}>
        <ChartCard
          title="📊 CA / Charges / Commissions / Bénéfice final par famille"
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
              <Bar dataKey="Charges" fill="#ef4444" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Primes et commissions" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Bénéfice final" fill="#10b981" radius={[4, 4, 0, 0]} />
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
                        {["primes_commissions", "primes_commissions_cloture"].includes(c.key) ? fmt(primes.total)
                          : ["benefice_final", "benefice_final_cloture"].includes(c.key) ? <span style={{ color: tone(-1) }}>−{fmt(primes.total)}</span> : ""}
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

      <ReparesNonLivres data={data?.reparees_non_livrees} loading={loading} />
      {reglage && <RepartitionDepensesModal onClose={() => setReglage(false)} onSaved={() => { setReglage(false); refetch?.(); }} />}

      <style>{`
        .bf-lien { background: none; border: none; padding: 0; color: var(--primary); text-decoration: underline; cursor: pointer; font: inherit; }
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
        .bf-table th.bf-fin { color: #7c3aed; background: rgba(139,92,246,0.08); }
        .bf-table td.bf-fin { background: rgba(139,92,246,0.04); }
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
