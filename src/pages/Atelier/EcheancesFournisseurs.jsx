import { useEffect, useState } from "react";
import { FaFileExcel } from "react-icons/fa";
import { getEcheancesFournisseurs, exporterEcheancesFournisseurs, getFournisseurs } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { Alert, Table, Kpi } from "../../components/atelier/ui";
import ActionsTitreFournisseur from "../../components/commercial/ActionsTitreFournisseur";
import CompteFournisseur from "./CompteFournisseur";
import { tnd, dateFr, errMsg } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";

// ============================================================
// ✅ Cahier V1.9 §16 — Tableau des dettes et échéances fournisseurs
//   Crédits libres, traites et chèques non débités, engagement total, avances, retards,
//   dettes sans échéance ; sorties prévues aujourd'hui, 7 / 30 jours et par mois (les crédits
//   sans date restent hors des prévisions datées). Filtres : fournisseur, banque, compte,
//   boutique, type, statut, échéance du / au.
// ============================================================
const VIDE = { fournisseur: "", boutique: "", banque: "", compteBancaire: "", type: "", statut: "", du: "", au: "" };
const TYPES = [["", "Tous les types"], ["CREDIT", "Crédit libre (factures)"], ["TRAITE", "Traites"], ["CHEQUE", "Chèques"], ["ANCIEN", "Anciens soldes (sans facture)"]];
const STATUTS = [["", "Tous les statuts"], ["echu", "Échus"], ["aujourdhui", "À échéance aujourd'hui"], ["a_venir", "À venir"], ["sans_echeance", "Sans échéance"], ["emis", "Titres émis, pas encore remis"], ["remis", "Titres remis au fournisseur"]];
const TON = { echu: "danger", aujourdhui: "warning", a_venir: "primary", sans_echeance: "gray" };
const MOIS = (k) => { const [a, m] = k.split("-"); return new Date(Number(a), Number(m) - 1, 1).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); };

const EcheancesFournisseurs = () => {
  const { orgBoutiques = [], hasAnyPermission } = useAuth();
  const canPay = hasAnyPermission(["achats", "depenses"]);
  const [f, setF] = useFiltreMemoire("achats:echeances-fournisseurs", VIDE);
  const [data, setData] = useState(null);
  const [fournisseurs, setFournisseurs] = useState([]);
  const [msg, setMsg] = useState(null);
  const [version, setVersion] = useState(0);
  const [compte, setCompte] = useState(null);
  const maj = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  const cle = JSON.stringify(params);

  useEffect(() => { getFournisseurs().then((r) => setFournisseurs(r.data.data || [])).catch(() => {}); }, []);
  useEffect(() => {
    let actif = true;
    getEcheancesFournisseurs(JSON.parse(cle)).then((r) => { if (actif) setData(r.data.data); }).catch((e) => { if (actif) setMsg({ text: errMsg(e) }); });
    return () => { actif = false; };
  }, [cle, version]);

  const k = data?.kpis;
  const p = data?.previsions;
  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="d-flex flex-wrap gap-2 align-items-end mb-2">
        <select className="form-control-modern" style={{ maxWidth: 230 }} value={f.fournisseur} onChange={(e) => maj("fournisseur", e.target.value)} aria-label="Fournisseur">
          <option value="">Tous les fournisseurs</option>
          {fournisseurs.map((x) => <option key={x._id} value={x._id}>{x.reference ? `${x.reference} · ` : ""}{x.nom}</option>)}
        </select>
        {orgBoutiques.length > 1 && (
          <select className="form-control-modern" style={{ maxWidth: 190 }} value={f.boutique} onChange={(e) => maj("boutique", e.target.value)} aria-label="Boutique">
            <option value="">Boutique connectée</option>
            {orgBoutiques.map((b) => <option key={b._id} value={b._id}>{b.nom}</option>)}
            <option value="toutes">Toutes les boutiques</option>
          </select>
        )}
        <select className="form-control-modern" style={{ maxWidth: 190 }} value={f.type} onChange={(e) => maj("type", e.target.value)} aria-label="Type">{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="form-control-modern" style={{ maxWidth: 220 }} value={f.statut} onChange={(e) => maj("statut", e.target.value)} aria-label="Statut">{STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <input className="form-control-modern" style={{ maxWidth: 130 }} placeholder="Banque" value={f.banque} onChange={(e) => maj("banque", e.target.value)} />
        <input className="form-control-modern" style={{ maxWidth: 150 }} placeholder="Compte bancaire" value={f.compteBancaire} onChange={(e) => maj("compteBancaire", e.target.value)} />
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Échéance du</label><input type="date" className="form-control-modern" value={f.du} onChange={(e) => maj("du", e.target.value)} /></div>
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>au</label><input type="date" className="form-control-modern" value={f.au} onChange={(e) => maj("au", e.target.value)} /></div>
        {Object.keys(params).length > 0 && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setF(VIDE)}>Effacer</button>}
        <button type="button" className="btn-modern btn-modern-outline" onClick={() => exporterEcheancesFournisseurs(params).catch((e) => setMsg({ text: errMsg(e) }))}><FaFileExcel /> Excel</button>
      </div>
      {(f.du || f.au) && <div className="at-hint mb-2">Avec une période d'échéance, les dettes sans échéance ne sont pas affichées.</div>}
      {k && (
        <>
          <div className="row g-3 mb-2">
            <div className="col-6 col-lg-3"><Kpi tone="danger" label="Crédits libres" value={tnd(k.creditLibre)} hint={`${k.nbFournisseurs} fournisseur(s)`} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Traites non débitées" value={tnd(k.traites)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Chèques non débités" value={tnd(k.cheques)} /></div>
            <div className="col-6 col-lg-3"><Kpi label="Engagement total" value={tnd(k.engagementTotal)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="danger" label="En retard" value={tnd(k.echu)} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="warning" label="Sans échéance" value={tnd(k.sansEcheance)} hint="Hors prévisions datées" /></div>
            <div className="col-6 col-lg-3"><Kpi tone="success" label="Avances aux fournisseurs" value={tnd(k.avance)} /></div>
          </div>
          <div className="card-modern mb-3" style={{ padding: 12 }}>
            <b style={{ fontSize: 14 }}>Sorties prévues</b>
            <div className="d-flex flex-wrap gap-4 mt-1 mb-2">
              <span>Aujourd'hui : <b>{tnd(p.aujourdhui)}</b></span><span>7 prochains jours : <b>{tnd(p.j7)}</b></span><span>30 prochains jours : <b>{tnd(p.j30)}</b></span>
            </div>
            {p.parMois.length > 0 && (
              <div className="at-table-wrap" style={{ overflowX: "auto" }}>
                <table className="at-table">
                  <thead><tr><th>Période</th><th className="text-end">Traites</th><th className="text-end">Chèques</th><th className="text-end">Crédits datés</th><th className="text-end">Prévision</th></tr></thead>
                  <tbody>{p.parMois.map((m) => <tr key={m.mois}><td style={{ textTransform: "capitalize" }}>{MOIS(m.mois)}</td><td className="text-end at-num">{tnd(m.traites)}</td><td className="text-end at-num">{tnd(m.cheques)}</td><td className="text-end at-num">{tnd(m.credit)}</td><td className="text-end at-num"><b>{tnd(m.montant)}</b></td></tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
      {data?.tronque && <div className="at-hint mb-2">Plus de 5 000 lignes : seules les 5 000 premières sont affichées (les totaux comptent tout).</div>}
      <Table tableId="achats-echeances-fournisseurs" rows={data?.lignes || []} rowKey={(r) => `${r.type}-${r._id}`} empty="Aucune dette ni échéance pour ces filtres"
        onRowDoubleClick={(r) => setCompte(r.fournisseur)}
        cols={[
          { label: "Échéance", render: (r) => (r.date ? <b style={{ color: r.statut === "echu" ? "var(--danger)" : undefined }}>{dateFr(r.date)}</b> : <span className="text-muted">Sans échéance</span>) },
          { label: "Type", render: (r) => r.libelleType },
          { label: "N°", render: (r) => <b>{r.numero || "—"}</b> },
          { label: "Factures", render: (r) => (r.documents || []).join(", ") || "—" },
          { label: "Fournisseur", render: (r) => <button type="button" className="at-link" onClick={() => setCompte(r.fournisseur)}>{r.fournisseurNom || "—"}</button> },
          { label: "Boutique", render: (r) => r.boutiqueNom || "—" },
          { label: "Banque", render: (r) => r.banque || "—" },
          { label: "Compte", render: (r) => r.compteBancaire || "—" },
          { label: "Montant", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
          { label: "Statut", render: (r) => <span><span className={`badge-modern badge-modern-${TON[r.statut] || "gray"}`}>{r.libelleStatut}</span>{r.libelleEtat && <span className="text-muted small"> · {r.libelleEtat}</span>}</span> },
          canPay && { label: "", render: (r) => ["TRAITE", "CHEQUE"].includes(r.type) && <ActionsTitreFournisseur titre={{ ...r, statut: "valide" }} onDone={(t) => { setMsg({ type: "success", text: t }); setVersion((v) => v + 1); }} onError={(t) => setMsg({ text: t })} /> },
        ]} />
      {compte && <CompteFournisseur fournisseurId={compte} onClose={() => setCompte(null)} onChange={() => setVersion((v) => v + 1)} />}
    </>
  );
};

export default EcheancesFournisseurs;
