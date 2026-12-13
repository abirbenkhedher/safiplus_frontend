import { useStatistiques } from "../../../hooks/useStatistiques";
import KpiGrid from "../../../components/statistiques/KpiGrid";
import StatCard from "../../../components/common/StatCard";
import ChartCard from "../../../components/statistiques/ChartCard";
import ReparesNonLivres from "../../../components/statistiques/ReparesNonLivres";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import {
  FaMoneyBillWave, FaTools, FaTruck, FaCoins, FaChartLine, FaPercent,
  FaFileInvoice, FaCogs, FaUserTie, FaCheckCircle, FaMobileAlt,
} from "react-icons/fa";

const fmt = (n) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n || 0);

const COLORS = ["#4361ee", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4"];
const DEP_COLORS = ["#ef4444", "#f97316", "#f59e0b", "#eab308", "#84cc16"];

const BeneficeTab = () => {
  const { data, loading, error } = useStatistiques("benefice");

  const kpis = [
    {
      icon: <FaMoneyBillWave />, label: "CA réalisé HT",
      value: `${fmt(data?.ca_total)} DT`,
      variation: data?.variations?.ca_total,
      subtitle: `TTC : ${fmt(data?.ca_ttc)} DT · TVA : ${fmt(data?.tva_collectee)} DT`,
      color: "#4361ee", bg: "rgba(67,97,238,0.1)",
    },
    {
      // ✅ Pièces achetées pour le stock : comptées à leur coût d'achat quand elles
      //    sont consommées dans un dossier de réparation (pas à l'achat)
      icon: <FaCogs />, label: "Coût des pièces",
      value: `${fmt(data?.cout_pieces)} DT`,
      subtitle: `achats stock de la période : ${fmt(data?.achats_stock_periode)} DT`,
      color: "#f97316", bg: "rgba(249,115,22,0.1)",
    },
    {
      icon: <FaUserTie />, label: "Commissions",
      value: `${fmt(data?.commissions)} DT`,
      subtitle: "réparateurs",
      color: "#8b5cf6", bg: "rgba(139,92,246,0.1)",
    },
    {
      icon: <FaTools />, label: "Dép. Réparation",
      value: `${fmt(data?.depenses_reparation)} DT`,
      subtitle: data?.depenses_dossiers
        ? `${data?.nb_dep_reparation || 0} facture(s) · dont ${fmt(data.depenses_dossiers)} DT liés à des dossiers (livrés ou perte)`
        : `${data?.nb_dep_reparation || 0} facture(s)`,
      color: "#f59e0b", bg: "rgba(245,158,11,0.1)",
    },
    {
      icon: <FaTruck />, label: "Dép. Diverse",
      value: `${fmt(data?.depenses_diverse)} DT`,
      subtitle: `${data?.nb_dep_diverse || 0} dépense(s)`,
      color: "#ef4444", bg: "rgba(239,68,68,0.1)",
    },
    {
      icon: <FaFileInvoice />, label: "Achats hors stock",
      value: `${fmt(data?.achats_hors_stock)} DT`,
      subtitle: "lignes libres des factures d'achat",
      color: "#e11d48", bg: "rgba(225,29,72,0.1)",
    },
    {
      icon: <FaCoins />, label: "Bénéfice Net",
      value: `${fmt(data?.benefice_net)} DT`,
      ...(data?.primes_familles ? { subtitle: `après primes sur bénéfice ${fmt(data.primes_familles)} DT` } : {}),
      variation: data?.variations?.benefice_net,
      color: (data?.benefice_net || 0) >= 0 ? "#10b981" : "#ef4444",
      bg: (data?.benefice_net || 0) >= 0 ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
    },
    {
      icon: <FaChartLine />, label: "Marge Brute",
      value: `${fmt(data?.marge_brute)} DT`,
      color: "#06b6d4", bg: "rgba(6,182,212,0.1)",
    },
    {
      icon: <FaPercent />, label: "Taux Marge Nette",
      value: `${data?.taux_marge_nette || 0} %`,
      color: "#8b5cf6", bg: "rgba(139,92,246,0.1)",
    },
  ];

  // ✅ Réparations CLÔTURÉES sur la période (sorties réparées et payées)
  const cl = data?.cloture;
  const kpisCloture = [
    {
      icon: <FaCheckCircle />, label: "Revenu clôturé HT",
      value: `${fmt(cl?.revenu)} DT`,
      variation: cl?.variations?.revenu,
      subtitle: `${cl?.nb_reparations || 0} réparation(s) clôturée(s) · TTC : ${fmt(cl?.revenu_ttc)} DT`,
      color: "#0ea5e9", bg: "rgba(14,165,233,0.1)",
    },
    {
      icon: <FaCogs />, label: "Pièces + commissions",
      value: `${fmt((cl?.cout_pieces || 0) + (cl?.commissions || 0))} DT`,
      subtitle: `pièces ${fmt(cl?.cout_pieces)} · commissions ${fmt(cl?.commissions)} · dépenses ${fmt(cl?.depenses_total)}`,
      color: "#f97316", bg: "rgba(249,115,22,0.1)",
    },
    {
      icon: <FaCoins />, label: "Bénéfice clôturé",
      value: `${fmt(cl?.benefice)} DT`,
      variation: cl?.variations?.benefice,
      subtitle: `${cl?.taux_marge_nette || 0} % du revenu clôturé`,
      color: (cl?.benefice || 0) >= 0 ? "#10b981" : "#ef4444",
      bg: (cl?.benefice || 0) >= 0 ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)",
    },
  ];

  // ✅ Vente occasion (appareils remis au client) et bénéfice total de l'atelier
  const oc = data?.occasion;
  const avecOccasion = oc && (oc.nb > 0 || oc.nb_sans_cout > 0 || oc.depenses !== 0 || (data?.primes || 0) > 0);
  const ton = (n) => ((n || 0) >= 0 ? ["#10b981", "rgba(16,185,129,0.1)"] : ["#ef4444", "rgba(239,68,68,0.1)"]);
  const kpisOccasion = avecOccasion ? [
    {
      icon: <FaMobileAlt />, label: "Marge occasion",
      value: `${fmt(oc.marge)} DT`,
      subtitle: `${oc.nb} appareil(s) vendu(s) · CA ${fmt(oc.ca)} − coût ${fmt(oc.cout_appareils + oc.frais_apres_vente)} (${oc.taux_marge} %)`,
      color: "#7c3aed", bg: "rgba(139,92,246,0.1)",
    },
    {
      icon: <FaCoins />, label: "Bénéfice occasion",
      value: `${fmt(oc.benefice)} DT`,
      subtitle: `marge − dépenses de l'occasion ${fmt(oc.depenses)} DT${oc.primes ? ` − primes ${fmt(oc.primes)} DT` : ""}`,
      color: ton(oc.benefice)[0], bg: ton(oc.benefice)[1],
    },
    {
      icon: <FaCoins />, label: "Bénéfice atelier + occasion",
      value: `${fmt(data?.benefice_total_avec_occasion)} DT`,
      subtitle: `réparations ${fmt(data?.benefice_net)} + occasion ${fmt(oc.benefice)}${data?.primes_total ? ` − primes sur total ${fmt(data.primes_total)}` : ""} · CA total ${fmt(data?.ca_total_avec_occasion)} DT`,
      color: ton(data?.benefice_total_avec_occasion)[0], bg: ton(data?.benefice_total_avec_occasion)[1],
    },
  ] : [];

  const pieData = data
    ? [
        { name: "Pièces", value: data.cout_pieces },
        { name: "Commissions", value: data.commissions },
        { name: "Dép. Réparation", value: data.depenses_reparation },
        { name: "Dép. Diverse", value: data.depenses_diverse + (data.achats_hors_stock || 0) },
        { name: "Bénéfice Net", value: Math.max(data.benefice_net, 0) },
      ]
    : [];

  return (
    <div>
      <p className="text-muted small mb-2">
        <strong>CA réalisé</strong> : réparations passées en « Sortie réparée » pendant la période (date de livraison),
        payées ou non. Une réparation terminée mais pas encore livrée n'y entre pas.
      </p>
      <KpiGrid cols={3}>
        {kpis.map((k, i) => (
          <KpiCard key={i} {...k} loading={loading} />
        ))}
      </KpiGrid>

      <div className="bn-cloture-head">
        <h3>✅ Réparations clôturées sur la période</h3>
        <p>
          Réparations <strong>sorties réparées et entièrement payées</strong> pendant la période (date de clôture),
          quelle que soit leur date de réception. Bénéfice clôturé = revenu clôturé − pièces et commissions de ces
          réparations − dépenses imputables (charges de chaque famille × CA clôturé ÷ CA réalisé).
        </p>
      </div>
      <KpiGrid cols={3}>
        {kpisCloture.map((k, i) => (
          <KpiCard key={i} {...k} loading={loading} />
        ))}
      </KpiGrid>
      <ReparesNonLivres data={data?.reparees_non_livrees} loading={loading} />
      {avecOccasion && (
        <>
          <div className="bn-cloture-head">
            <h3>📱 Vente occasion et bénéfice total</h3>
            <p>
              Appareils d'occasion <strong>remis au client</strong> pendant la période : prix − coût de l'appareil
              (achat + frais) − frais après vente, puis − dépenses de l'occasion. Les chiffres des réparations
              ci-dessus ne changent pas.
              {oc.nb_sans_cout > 0 && <> ⚠️ {oc.nb_sans_cout} vente(s) sans prix d'achat saisi ({fmt(oc.ca_sans_cout)} DT) : comptée(s) avec un coût 0.</>}
            </p>
          </div>
          <KpiGrid cols={3}>
            {kpisOccasion.map((k, i) => (
              <KpiCard key={i} {...k} loading={loading} />
            ))}
          </KpiGrid>
        </>
      )}
      <style>{`
        .bn-cloture-head { margin: 8px 0 12px; }
        .bn-cloture-head h3 { font-size: 15px; font-weight: 700; margin: 0 0 4px; color: var(--gray-800); }
        .bn-cloture-head p { font-size: 12.5px; line-height: 1.5; color: var(--gray-600); margin: 0; }
      `}</style>

      {/* Évolution */}
      <div style={{ marginBottom: "24px" }}>
        <ChartCard
          title="📈 Évolution CA / Dépenses / Bénéfice"
          loading={loading} error={error}
          empty={!data?.evolution?.length}
          height={320}
        >
          <ResponsiveContainer>
            <AreaChart data={data?.evolution || []}>
              <defs>
                <linearGradient id="gCA" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4361ee" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#4361ee" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gDep" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gBen" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="date" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v) => `${v} DT`} />
              <Tooltip formatter={(v) => `${fmt(v)} DT`} />
              <Legend />
              <Area type="monotone" dataKey="ca" name="CA" stroke="#4361ee"
                fill="url(#gCA)" strokeWidth={2} />
              <Area type="monotone" dataKey="depenses" name="Dépenses" stroke="#ef4444"
                fill="url(#gDep)" strokeWidth={2} />
              <Area type="monotone" dataKey="benefice" name="Bénéfice" stroke="#10b981"
                fill="url(#gBen)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Répartition + Top 5 Dépenses */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: "20px", marginBottom: "24px" }}>
        <ChartCard
          title="🧩 Répartition CA / Dépenses / Bénéfice"
          loading={loading} error={error}
          empty={!pieData.length || data?.ca_total === 0}
          height={300}
        >
          <ResponsiveContainer>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                outerRadius={90} innerRadius={50} paddingAngle={2}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                {pieData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i]} />
                ))}
              </Pie>
              <Tooltip formatter={(v) => `${fmt(v)} DT`} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* ✅ Top 5 Dépenses — Dép diverse affiche sa CATÉGORIE */}
        <ChartCard
          title="💸 Top 5 Dépenses (les plus grosses)"
          loading={loading} error={error}
          empty={!data?.top_depenses?.length}
          height={300}
        >
          {data?.top_depenses?.length ? (
            <div style={{
              display: "flex", flexDirection: "column",
              gap: "8px", height: "100%", overflowY: "auto",
              paddingRight: "4px",
            }}>
              {data.top_depenses.map((d, i) => {
                const isRepa = d.type === "REPARATION";
                // ✅ Libellé principal :
                //   - Réparation → fournisseur (sinon n° facture, sinon numéro)
                //   - Diverse     → catégorie (sinon motif, sinon numéro)
                const mainLabel = isRepa
                  ? (d.fournisseur !== "—" && d.fournisseur) ||
                    d.factureNumero ||
                    d.numero || "—"
                  : (d.categorieDiverse !== "—" && d.categorieDiverse) ||
                    d.motifDiverse ||
                    d.numero || "—";

                return (
                  <div key={i} style={{
                    display: "flex", alignItems: "center", gap: "10px",
                    padding: "10px 12px", background: "var(--gray-50)",
                    borderRadius: "10px",
                    border: "1px solid var(--gray-200)",
                  }}>
                    <div style={{
                      width: "26px", height: "26px", borderRadius: "7px",
                      background: DEP_COLORS[i] || "#ef4444",
                      color: "white", fontWeight: "700",
                      display: "flex", alignItems: "center",
                      justifyContent: "center", fontSize: "11px",
                      flexShrink: 0,
                    }}>
                      {i + 1}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {/* ✅ Ligne principale : fournisseur OU catégorie */}
                      <div style={{
                        fontWeight: "600", fontSize: "12.5px",
                        color: "var(--gray-800)",
                        overflow: "hidden", textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}>
                        {mainLabel}
                      </div>

                      {/* Ligne secondaire : type + date + facture + motif/catégorie */}
                      <div style={{
                        fontSize: "10.5px", color: "var(--gray-500)",
                        display: "flex", gap: "6px", flexWrap: "wrap",
                        marginTop: "2px", alignItems: "center",
                      }}>
                        <span style={{
                          padding: "1px 5px", borderRadius: "4px",
                          background: isRepa
                            ? "rgba(67,97,238,0.12)"
                            : "rgba(245,158,11,0.15)",
                          color: isRepa ? "#4361ee" : "#f59e0b",
                          fontWeight: "600",
                        }}>
                          {isRepa ? "Répa" : "Diverse"}
                        </span>
                        <span style={{ fontWeight: "600", color: "var(--gray-600)" }}>
                          {d.famille || "Générale"}
                        </span>
                        <span>
                          {new Date(d.dateDepense).toLocaleDateString("fr-FR")}
                        </span>
                        {d.factureNumero && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                            <FaFileInvoice size={8} /> {d.factureNumero}
                          </span>
                        )}
                        {/* ✅ Pour les dépenses diverses, on affiche la catégorie en sous-titre si elle n'est pas déjà le titre principal */}
                        {!isRepa && d.categorieDiverse !== "—" && d.motifDiverse && (
                          <span style={{
                            fontStyle: "italic",
                            color: "var(--gray-500)",
                            overflow: "hidden", textOverflow: "ellipsis",
                            whiteSpace: "nowrap", maxWidth: "100%",
                          }}>
                            · {d.motifDiverse}
                          </span>
                        )}
                        {/* ✅ Pour les dépenses de réparation, afficher la catégorie diverse (si remplie) est inutile, mais on peut garder le motif */}
                        {isRepa && d.motifDiverse && (
                          <span style={{
                            fontStyle: "italic",
                            color: "var(--gray-500)",
                            overflow: "hidden", textOverflow: "ellipsis",
                            whiteSpace: "nowrap", maxWidth: "100%",
                          }}>
                            · {d.motifDiverse}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{
                      fontSize: "13px", fontWeight: "800",
                      color: "#ef4444", flexShrink: 0,
                    }}>
                      {fmt(d.montant)} DT
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </ChartCard>
      </div>

      {/* ✅ Dépenses par famille (réparation + diverses + achats hors stock) */}
      <div className="card-modern" style={{ padding: "20px", marginBottom: "24px" }}>
        <h3 style={{ fontSize: "15px", fontWeight: "700", marginBottom: "4px" }}>
          🗂️ Dépenses par famille
        </h3>
        <p style={{ fontSize: "12px", color: "var(--gray-500)", margin: "0 0 12px" }}>
          « Générale » = dépense sans famille, répartie au prorata du CA dans « Bénéfice détaillé ».
        </p>
        {!data?.depenses_par_famille?.length ? (
          <div style={{ textAlign: "center", padding: "16px", color: "var(--gray-500)", fontSize: "13px" }}>
            Aucune dépense sur la période
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="table" style={{ fontSize: "13px", marginBottom: 0, minWidth: "520px" }}>
              <thead>
                <tr>
                  <th>Famille</th>
                  <th style={{ textAlign: "right" }}>Réparation</th>
                  <th style={{ textAlign: "right" }}>Diverses</th>
                  <th style={{ textAlign: "right" }}>Achats hors stock</th>
                  <th style={{ textAlign: "right" }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.depenses_par_famille.map((f) => (
                  <tr key={f.famille}>
                    <td style={{ fontWeight: 600, wordBreak: "break-word" }}>
                      <span className={`badge-modern ${f.generale ? "badge-modern-gray" : "badge-modern-primary"}`}>{f.famille}</span>
                    </td>
                    <td style={{ textAlign: "right" }}>{fmt(f.reparation)} DT</td>
                    <td style={{ textAlign: "right" }}>{fmt(f.diverse)} DT</td>
                    <td style={{ textAlign: "right" }}>{fmt(f.achats_hors_stock)} DT</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{fmt(f.total)} DT</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Top réparations rentables */}
      <div className="card-modern" style={{ padding: "20px" }}>
        <h3 style={{ fontSize: "15px", fontWeight: "700", marginBottom: "16px" }}>
          🏆 Top 5 Réparations les Plus Rentables
        </h3>
        {loading ? (
          <div style={{ textAlign: "center", padding: "20px", color: "var(--gray-500)" }}>
            Chargement...
          </div>
        ) : !data?.top_rentables?.length ? (
          <div style={{ textAlign: "center", padding: "20px", color: "var(--gray-500)" }}>
            Aucune donnée
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {data.top_rentables.map((r, i) => (
              <div key={i} style={{
                display: "flex", alignItems: "center", gap: "12px",
                padding: "10px 14px", background: "var(--gray-50)",
                borderRadius: "10px", border: "1px solid var(--gray-200)",
              }}>
                <div style={{
                  width: "28px", height: "28px", borderRadius: "8px",
                  background: COLORS[i], color: "white", fontWeight: "700",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: "12px", flexShrink: 0,
                }}>
                  {i + 1}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: "600", fontSize: "13px",
                    color: "var(--gray-800)", fontFamily: "monospace" }}>
                    {r.numero || "—"}
                  </div>
                  <div style={{ fontSize: "11.5px", color: "var(--gray-500)" }}>
                    {r.marque} · {r.categorie}
                  </div>
                </div>
                <div style={{ fontSize: "14px", fontWeight: "700", color: "#10b981" }}>
                  {fmt(r.prix)} DT
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// ✅ KPI : même carte que le reste de l'application
const KpiCard = ({ loading, value, subtitle, ...rest }) => (
  <StatCard {...rest} value={loading ? "—" : value} hint={subtitle} />
);


export default BeneficeTab;