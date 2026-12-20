import { useState } from "react";
import { Link } from "react-router-dom";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  PieChart, Pie, Cell, BarChart, Bar,
} from "recharts";
import { useStatistiques } from "../../../hooks/useStatistiques";
import KpiGrid from "../../../components/statistiques/KpiGrid";
import KpiCard from "../../../components/statistiques/KpiCard";
import ChartCard from "../../../components/statistiques/ChartCard";
import "../../../styles/atelier.css";
import Pagination from "../../../components/common/Pagination";
import { usePagination } from "../../../utils/pagination";

// ✅ Marge par catégorie / marque / modèle / état (appareils remis au client, prix d'achat connu)
const AXES = [
  ["par_categorie", "Catégorie"], ["par_marque", "Marque"], ["par_appareil", "Modèle"], ["par_etat", "État"],
];
const MargePar = ({ data }) => {
  const [axe, setAxe] = useState("par_categorie");
  const lignes = (data?.[axe] || []).filter((l) => l.vendus > 0 || l.sans_cout > 0)
    .sort((x, y) => (y.marge || 0) - (x.marge || 0));
  return (
    <div className="card-modern" style={{ marginTop: 12, padding: 0, overflowX: "auto" }}>
      <div className="d-flex flex-wrap align-items-center gap-2" style={{ padding: "12px 14px 6px" }}>
        <strong style={{ fontSize: 14, marginRight: 6 }}>📊 Marge par</strong>
        {AXES.map(([k, l]) => (
          <button key={k} type="button" onClick={() => setAxe(k)}
            className={`btn-modern btn-sm ${axe === k ? "btn-modern-primary" : "btn-modern-outline"}`}>{l}</button>
        ))}
      </div>
      {!lignes.length ? (
        <div style={{ padding: "10px 14px 14px", color: "var(--gray-500)", fontSize: 13 }}>Aucun appareil remis au client sur la période.</div>
      ) : (
        <table className="at-table">
          <thead>
            <tr>
              <th>{AXES.find(([k]) => k === axe)[1]}</th>
              <th className="text-end">Vendus</th><th className="text-end">CA vendu</th>
              <th className="text-end">Coût</th><th className="text-end">Marge</th><th className="text-end">Taux</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.nom}>
                <td>{l.nom}{l.sans_cout > 0 && <span className="vo-sous" title="Ventes sans prix d'achat saisi : coût 0"> · {l.sans_cout} sans prix d'achat</span>}</td>
                <td className="text-end at-num">{fmt(l.vendus)}</td>
                <td className="text-end at-num">{fmt(l.ca_vendu)}</td>
                <td className="text-end at-num">{fmt(l.cout)}</td>
                <td className="text-end at-num" style={{ fontWeight: 700, color: l.marge >= 0 ? "var(--success)" : "var(--danger)" }}>{fmt(l.marge)}</td>
                <td className="text-end at-num">{l.taux_marge} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

// ============================================================
// ✅ Statistiques — Vente occasion
//  période : ventes créées (CA), encaissements, appareils remis au client
//  situation actuelle : réservés, reste à encaisser, échéances dépassées
// ============================================================
const PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];
const MODES = { ESPECES: "Espèces", CARTE: "Carte", CHEQUE: "Chèque", VIREMENT: "Virement" };
const fmt = (n) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(n || 0);
const tooltipStyle = { borderRadius: "8px", border: "none", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" };
const grille = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(320px, 100%), 1fr))", gap: "20px", marginBottom: "20px" };

const Barres = ({ data, dataKey = "ca", unite = " DT", couleur = "var(--primary, #3b82f6)" }) => (
  <ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, left: 10, bottom: 0 }}>
      <XAxis type="number" hide />
      <YAxis dataKey="nom" type="category" width={120} tick={{ fontSize: 11, fill: "var(--gray-600)" }} axisLine={false} tickLine={false} />
      <Tooltip cursor={{ fill: "transparent" }} contentStyle={tooltipStyle}
        formatter={(value, _n, p) => [`${fmt(value)}${unite}`, `${p.payload.nb} vente(s)`]} />
      <Bar dataKey={dataKey} fill={couleur} radius={[0, 4, 4, 0]} barSize={20} />
    </BarChart>
  </ResponsiveContainer>
);

const VentesOccasionTab = () => {
  const { data, loading, error, refetch } = useStatistiques("ventesOccasion");
  const pgEchues = usePagination(data?.echeances_depassees);

  if (error) {
    return (
      <div className="card-modern" style={{ textAlign: "center", padding: "40px" }}>
        <p style={{ color: "var(--danger)" }}>⚠️ {error}</p>
        <button onClick={refetch} className="btn-modern btn-modern-primary" style={{ marginTop: "16px" }}>Réessayer</button>
      </div>
    );
  }

  const v = data?.variations || {};
  const a = data?.actuel || {};
  const b = data?.benefice || null; // ✅ bénéfice (coût exact des appareils)
  const echues = data?.echeances_depassees || [];
  const modes = (data?.par_mode || []).filter((x) => x.montant > 0).map((x) => ({ ...x, nom: MODES[x.mode] || x.mode }));

  return (
    <div>
      <KpiGrid>
        <KpiCard icon="📱" label="Chiffre d'affaires occasion" value={fmt(data?.ca)} suffix=" DT" variation={v.ca}
          subtitle={`${fmt(data?.nb_ventes)} vente(s) · panier moyen ${fmt(data?.panier_moyen)} DT`} />
        <KpiCard icon="💵" label="Encaissé sur la période" value={fmt(data?.encaisse)} suffix=" DT" variation={v.encaisse}
          subtitle="Acomptes + tranches − remboursements" />
        <KpiCard icon="🤝" label="Remis au client" value={fmt(data?.nb_vendus)} variation={v.nb_vendus} subtitle="Passés en « Vendu »" />
        <KpiCard icon="🚫" label="Annulées" value={fmt(data?.annulees?.nb)} subtitle={`${fmt(data?.annulees?.rembourse)} DT rendus`} />
      </KpiGrid>

      <div style={{ margin: "12px 0 20px" }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gray-500)", textTransform: "uppercase", margin: "0 0 8px 2px" }}>
          Situation aujourd'hui
        </div>
        <KpiGrid>
          <KpiCard icon="📦" label="Réservés en cours" value={fmt(a.reserves)} subtitle="Appareils gardés au magasin" />
          <KpiCard icon="⏳" label="Reste à encaisser" value={fmt(a.reste_a_encaisser)} suffix=" DT" subtitle="Toutes ventes ouvertes" />
          <KpiCard icon="⚠️" label="Échéances dépassées" value={fmt(a.echeances_depassees)} subtitle={`${fmt(a.montant_echu)} DT en retard`} />
          {b && <KpiCard icon="🗃️" label="Appareils en stock" value={fmt(b.stock?.nb)} subtitle={`valeur ${fmt(b.stock?.valeur)} DT (coût)`} />}
        </KpiGrid>
      </div>

      {/* ✅ Bénéfice : ventes remises au client dans la période */}
      {b && (
        <div style={{ margin: "0 0 20px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--gray-500)", textTransform: "uppercase", margin: "0 0 8px 2px" }}>
            Bénéfice (appareils remis au client sur la période)
          </div>
          <KpiGrid>
            <KpiCard icon="🧾" label="Chiffre d'affaires vendu" value={fmt(b.ca_vendu)} suffix=" DT" subtitle={`${fmt(b.nb_vendues)} appareil(s) remis`} />
            <KpiCard icon="📥" label="Coût des appareils" value={fmt(b.cout_appareils)} suffix=" DT"
              subtitle={`achat + frais${b.frais_apres_vente ? ` · ${fmt(b.frais_apres_vente)} DT frais après vente` : ""}`} />
            <KpiCard icon="📊" label="Marge brute" value={fmt(b.marge_brute)} suffix=" DT" subtitle="Prix − coût − frais" />
            <KpiCard icon="📣" label="Dépenses occasion" value={fmt(b.depenses_generales)} suffix=" DT"
              subtitle={`${fmt(b.nb_depenses_generales)} dépense(s) : publicité, transport…`} />
            <KpiCard icon="💰" label="Bénéfice net occasion" value={fmt(b.benefice_net)} suffix=" DT" subtitle="Marge brute − dépenses occasion" />
          </KpiGrid>
          {b.nb_sans_cout > 0 && (
            <div className="card-modern" style={{ marginTop: 10, padding: "10px 14px", borderLeft: "3px solid var(--warning, #f59e0b)", fontSize: 13 }}>
              ℹ️ {b.nb_sans_cout} vente(s) sans prix d'achat saisi ({fmt(b.ca_sans_cout)} DT) : comptée(s) avec un coût 0 (tout le prix est bénéfice).
              {" "}Pour un bénéfice exact, saisissez leur prix d'achat dans <Link to="/ventes-occasion">Vente occasion</Link>.
            </div>
          )}
          <MargePar data={data} />
          {b.ventes?.length > 0 && (
            <div className="card-modern" style={{ marginTop: 12, padding: 0, overflowX: "auto" }}>
              <table className="at-table">
                <thead>
                  <tr><th>Vente</th><th>Client</th><th>Appareil</th><th>Remis le</th><th className="text-end">Prix</th><th className="text-end">Coût</th><th className="text-end">Frais</th><th className="text-end">Marge</th></tr>
                </thead>
                <tbody>
                  {b.ventes.map((x) => (
                    <tr key={x.vente}>
                      <td style={{ fontFamily: "monospace", fontSize: 12 }}><Link to={`/ventes-occasion?voir=${x.vente}`}>{x.numero}</Link></td>
                      <td>{x.client}</td><td>{x.appareil}</td>
                      <td>{new Date(x.dateVente).toLocaleDateString("fr-FR")}</td>
                      <td className="text-end at-num">{fmt(x.prix)}</td>
                      <td className="text-end at-num">{x.cout === null ? <span className="badge-modern badge-modern-warning">?</span> : fmt(x.cout)}</td>
                      <td className="text-end at-num">{x.frais ? fmt(x.frais) : "—"}</td>
                      <td className="text-end at-num" style={{ fontWeight: 700, color: x.marge === null ? undefined : x.marge >= 0 ? "var(--success)" : "var(--danger)" }}>
                        {x.marge === null ? "—" : fmt(x.marge)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div style={{ marginBottom: "20px" }}>
        <ChartCard title="📈 Ventes occasion et encaissements" loading={loading} empty={!data?.evolution?.length} height={300}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data?.evolution} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--gray-200)" />
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: "var(--gray-500)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "var(--gray-500)" }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [`${fmt(value)} DT`, name]} />
              <Legend />
              <Line type="monotone" dataKey="ca" name="Ventes (prix)" stroke="var(--primary, #3b82f6)" strokeWidth={3} dot={false} />
              <Line type="monotone" dataKey="encaisse" name="Encaissé" stroke="var(--success, #10b981)" strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div style={grille}>
        <ChartCard title="🏷️ Par catégorie" loading={loading} empty={!data?.par_categorie?.length} height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data?.par_categorie} dataKey="ca" nameKey="nom" cx="50%" cy="45%" innerRadius={45} outerRadius={75} paddingAngle={4}>
                {data?.par_categorie?.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(value, _n, p) => [`${fmt(value)} DT · ${p.payload.nb} vente(s)`, p.payload.nom]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="💳 Encaissé par mode" loading={loading} empty={!modes.length} height={260}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={modes}
                dataKey="montant" nameKey="nom" cx="50%" cy="45%" innerRadius={45} outerRadius={75} paddingAngle={4}>
                {modes.map((_, i) => <Cell key={i} fill={PALETTE[(i + 1) % PALETTE.length]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [`${fmt(value)} DT`, name]} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div style={grille}>
        <ChartCard title="📱 Top appareils vendus (CA)" loading={loading} empty={!data?.par_appareil?.length} height={300}>
          <Barres data={data?.par_appareil} />
        </ChartCard>
        <ChartCard title="🏭 Top marques (CA)" loading={loading} empty={!data?.par_marque?.length} height={300}>
          <Barres data={data?.par_marque} couleur="#8b5cf6" />
        </ChartCard>
        <ChartCard title="✨ Ventes par état" loading={loading} empty={!data?.par_etat?.length} height={300}>
          <Barres data={data?.par_etat} dataKey="nb" unite=" vente(s)" couleur="#f59e0b" />
        </ChartCard>
      </div>

      <div className="card-modern" style={{ padding: 20 }}>
        <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: "var(--gray-800)" }}>
          ⚠️ Échéances dépassées non payées ({echues.length})
        </h3>
        {echues.length === 0 ? (
          <p style={{ color: "var(--gray-500)", margin: 0 }}>Aucune échéance en retard. 👍</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="at-table">
              <thead>
                <tr><th>N°</th><th>Client</th><th>Appareil</th><th>Échéance</th><th className="text-end">Retard</th><th className="text-end">Dû</th></tr>
              </thead>
              <tbody>
                {pgEchues.visibles.map((e) => (
                  <tr key={`${e.vente}-${e.date}`}>
                    <td><Link to={`/ventes-occasion?encaisser=${e.vente}`} style={{ fontFamily: "monospace", fontWeight: 700 }}>{e.numero}</Link></td>
                    <td>{e.client}{e.telephone && <div style={{ fontSize: 11.5, color: "var(--gray-500)" }}>{e.telephone}</div>}</td>
                    <td>{e.appareil}</td>
                    <td>{new Date(e.date).toLocaleDateString("fr-FR")}</td>
                    <td className="text-end" style={{ color: "var(--danger)", fontWeight: 700 }}>{e.jours} j</td>
                    <td className="text-end at-num"><b>{fmt(e.du)} DT</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination pagination={pgEchues} />
          </div>
        )}
      </div>
    </div>
  );
};

export default VentesOccasionTab;
