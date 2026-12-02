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
        </KpiGrid>
      </div>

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
                {echues.map((e) => (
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
          </div>
        )}
      </div>
    </div>
  );
};

export default VentesOccasionTab;
