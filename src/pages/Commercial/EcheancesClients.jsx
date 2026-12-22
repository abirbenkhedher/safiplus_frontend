import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaFileExcel } from "react-icons/fa";
import { getEcheancesClients, exporterEcheancesClients } from "../../api/ventes";
import { useAuth } from "../../context/AuthContext";
import { Alert, Table, Kpi } from "../../components/atelier/ui";
import { tnd, dateFr, errMsg } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { ClientPicker } from "../../components/commercial/commun";

// ============================================================
// ✅ Cahier V1.9 §10 — Tableau des créances et échéances clients
//   Crédit libre, traites et chèques à encaisser, créance totale, avances, échu, sans échéance ;
//   encaissements prévus aujourd'hui, 7 / 30 jours et par mois (les crédits sans date restent à
//   part). Filtres : client, boutique, vendeur, caissier, banque, type, statut, échéance du / au.
// ============================================================
const VIDE = { client: "", clientLabel: "", boutique: "", vendeur: "", caissier: "", banque: "", type: "", statut: "", du: "", au: "" };
const TYPES = [["", "Tous les types"], ["CREDIT", "Crédit libre (factures, tickets)"], ["TRAITE", "Traites"], ["CHEQUE", "Chèques"], ["REPARATION", "Réparations non facturées"], ["OCCASION", "Tranches occasion"], ["ANCIEN", "Anciens soldes (sans facture)"]];
const STATUTS = [["", "Tous les statuts"], ["echu", "Échus"], ["aujourdhui", "À échéance aujourd'hui"], ["a_venir", "À venir"], ["sans_echeance", "Sans échéance"], ["en_portefeuille", "Titres en portefeuille"], ["remis_banque", "Titres remis à la banque"]];
const TON = { echu: "danger", aujourdhui: "warning", a_venir: "primary", sans_echeance: "gray" };
const MOIS = (k) => { const [a, m] = k.split("-"); return new Date(Number(a), Number(m) - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); };

const EcheancesClients = () => {
  const navigate = useNavigate();
  const { orgBoutiques = [] } = useAuth();
  const [f, setF] = useFiltreMemoire("reglements:echeances-clients", VIDE);
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState(null);
  const maj = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const params = Object.fromEntries(Object.entries(f).filter(([k, v]) => v && k !== "clientLabel"));
  const cle = JSON.stringify(params);

  useEffect(() => {
    let actif = true;
    getEcheancesClients(JSON.parse(cle))
      .then((r) => { if (actif) { setData(r.data.data); setErreur(null); } })
      .catch((e) => { if (actif) setErreur(errMsg(e)); });
    return () => { actif = false; };
  }, [cle]);

  const k = data?.kpis;
  const p = data?.previsions;
  const filtre = Object.keys(params).length > 0;

  return (
    <>
      <Alert msg={erreur} onClose={() => setErreur(null)} />
      <div className="d-flex flex-wrap gap-2 align-items-end mb-2">
        <div style={{ minWidth: 220 }}><ClientPicker value={f.client} label={f.clientLabel} onChange={(id, label) => setF((x) => ({ ...x, client: id || "", clientLabel: id ? label : "" }))} /></div>
        {orgBoutiques.length > 1 && (
          <select className="form-control-modern" style={{ maxWidth: 200 }} value={f.boutique} onChange={(e) => maj("boutique", e.target.value)} aria-label="Boutique">
            <option value="">Boutique connectée</option>
            {orgBoutiques.map((b) => <option key={b._id} value={b._id}>{b.nom}</option>)}
            <option value="toutes">Toutes les boutiques</option>
          </select>
        )}
        <select className="form-control-modern" style={{ maxWidth: 210 }} value={f.type} onChange={(e) => maj("type", e.target.value)} aria-label="Type">
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="form-control-modern" style={{ maxWidth: 210 }} value={f.statut} onChange={(e) => maj("statut", e.target.value)} aria-label="Statut">
          {STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="form-control-modern" style={{ maxWidth: 170 }} value={f.vendeur} onChange={(e) => maj("vendeur", e.target.value)} aria-label="Vendeur">
          <option value="">Tous les vendeurs</option>
          {(data?.vendeurs || []).map((u) => <option key={u._id} value={u._id}>{u.nom}</option>)}
        </select>
        <select className="form-control-modern" style={{ maxWidth: 170 }} value={f.caissier} onChange={(e) => maj("caissier", e.target.value)} aria-label="Caissier">
          <option value="">Tous les caissiers</option>
          {(data?.caissiers || []).map((u) => <option key={u._id} value={u._id}>{u.nom}</option>)}
        </select>
        <input className="form-control-modern" style={{ maxWidth: 140 }} placeholder="Banque" value={f.banque} onChange={(e) => maj("banque", e.target.value)} />
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Échéance du</label><input type="date" className="form-control-modern" value={f.du} onChange={(e) => maj("du", e.target.value)} /></div>
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>au</label><input type="date" className="form-control-modern" value={f.au} onChange={(e) => maj("au", e.target.value)} /></div>
        {filtre && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setF(VIDE)}>Effacer</button>}
        <button type="button" className="btn-modern btn-modern-outline" onClick={() => exporterEcheancesClients(params).catch((e) => setErreur(errMsg(e)))}><FaFileExcel /> Excel</button>
      </div>
      {(f.du || f.au) && <div className="at-hint mb-2">Avec une période d'échéance, les montants sans échéance ne sont pas affichés.</div>}

      {k && (
        <>
          <div className="row g-3 mb-2">
            <div className="col-6 col-lg-3"><Kpi tone="danger" label="Crédit libre" value={tnd(k.creditLibre)} hint={`${k.nbClients} client(s)`} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Traites à encaisser" value={tnd(k.traites)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Chèques à encaisser" value={tnd(k.cheques)} /></div>
            <div className="col-6 col-lg-3"><Kpi label="Créance totale" value={tnd(k.creanceTotale)} hint="Crédit libre + titres" /></div>
            <div className="col-6 col-lg-3"><Kpi tone="danger" label="Montant échu" value={tnd(k.echu)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="warning" label="Sans échéance" value={tnd(k.sansEcheance)} hint="Hors prévisions datées" /></div>
            <div className="col-6 col-lg-3"><Kpi tone="success" label="Avances disponibles" value={tnd(k.avance)} hint="Paiements reçus non affectés" /></div>
          </div>
          <div className="card-modern mb-3" style={{ padding: 12 }}>
            <b style={{ fontSize: 14 }}>Encaissements prévus</b>
            <div className="d-flex flex-wrap gap-4 mt-1 mb-2">
              <span>Aujourd'hui : <b>{tnd(p.aujourdhui)}</b></span>
              <span>7 prochains jours : <b>{tnd(p.j7)}</b></span>
              <span>30 prochains jours : <b>{tnd(p.j30)}</b></span>
            </div>
            {p.parMois.length > 0 && (
              <div className="at-table-wrap" style={{ overflowX: "auto" }}>
                <table className="at-table">
                  <thead><tr><th>Mois</th><th className="text-end">Montant prévu</th><th className="text-end">Dont traites et chèques</th><th className="text-end">Dont crédit daté</th><th className="text-end">Lignes</th></tr></thead>
                  <tbody>
                    {p.parMois.map((m) => (
                      <tr key={m.mois}><td style={{ textTransform: "capitalize" }}>{MOIS(m.mois)}</td><td className="text-end at-num"><b>{tnd(m.montant)}</b></td><td className="text-end at-num">{tnd(m.titres)}</td><td className="text-end at-num">{tnd(m.credit)}</td><td className="text-end at-num">{m.nb}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {data?.tronque && <div className="at-hint mb-2">Plus de 5 000 lignes : seules les 5 000 premières sont affichées (les totaux comptent tout). Affinez les filtres.</div>}
      <Table
        tableId="reglements-echeances-clients"
        rows={data?.lignes || []} rowKey={(r) => `${r.type}-${r._id}`} empty="Aucune créance ni échéance pour ces filtres"
        cols={[
          { label: "Échéance", render: (r) => (r.date ? <b style={{ color: r.statut === "echu" ? "var(--danger)" : undefined }}>{dateFr(r.date)}</b> : <span className="text-muted">Sans échéance</span>) },
          { label: "Type", render: (r) => r.libelleType },
          { label: "N°", render: (r) => <b>{r.numero || "—"}</b> },
          { label: "Documents", render: (r) => (r.documents || []).filter((x) => x && x !== r.numero).join(", ") || "—" },
          { label: "Client", render: (r) => <button type="button" className="at-link" onClick={() => navigate(`/clients/${r.client}`)}>{r.clientNom || "—"}</button> },
          { label: "Téléphone", render: (r) => r.clientTel || "—" },
          { label: "Boutique", render: (r) => r.boutiqueNom || "—" },
          { label: "Banque", render: (r) => r.banque || "—" },
          { label: "Vendeur", render: (r) => r.vendeur || "—" },
          { label: "Caissier", render: (r) => r.caissier || "—" },
          { label: "Montant", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
          { label: "Statut", render: (r) => <span><span className={`badge-modern badge-modern-${TON[r.statut] || "gray"}`}>{r.libelleStatut}</span>{r.libelleEtat && <span className="text-muted small"> · {r.libelleEtat}</span>}</span> },
        ]}
      />
    </>
  );
};

export default EcheancesClients;
