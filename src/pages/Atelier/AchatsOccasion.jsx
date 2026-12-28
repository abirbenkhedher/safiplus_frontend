import { useEffect, useMemo, useState } from "react";
import { FaPlus, FaMobileAlt, FaEye, FaBoxOpen, FaMoneyBillWave, FaCheckCircle } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { getAchatsAppareilsOccasion } from "../../api/ventesOccasion";
import { Page, PageHeader, Alert, Table, PeriodeFilter, IconBtn, Kpi } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, errMsg } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import AchatAppareilModal from "../../components/venteOccasion/AchatAppareilModal";
import FicheAppareilOccasion from "../../components/venteOccasion/FicheAppareilOccasion";

// ============================================================
// ✅ ACHATS → APPAREILS D'OCCASION (2026-12-28)
//   Les appareils d'occasion s'achètent un par un (vendeur particulier, IMEI, état) :
//   même achat que dans Pièces & stock, mais retrouvé ici avec les autres achats.
// ============================================================
const ETATS = { stock: "En stock", vendu: "Vendu", annule: "Achat annulé" };
const etatDe = (a) => (a.annuleLe ? "annule" : a.vente ? "vendu" : a.enStock ? "stock" : "vendu");

const AchatsOccasion = () => {
  const { hasPermission, isAdmin } = useAuth();
  const peutAcheter = hasPermission("stock");
  const [range, setRange] = usePeriode("achats-occasion");
  const [etat, setEtat] = useFiltreMemoire("achats-occasion:etat", "");
  const [search, setSearch] = useFiltreMemoire("achats-occasion:search", "");
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  const [achat, setAchat] = useState(false);
  const [fiche, setFiche] = useState(null);

  const load = () => getAchatsAppareilsOccasion({ du: range.from || undefined, au: range.to || undefined })
    .then((r) => setRows(r.data.data || [])).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, [range]); // eslint-disable-line react-hooks/exhaustive-deps

  const affichees = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((a) => (!etat || etatDe(a) === etat)
      && (!q || `${a.appareil} ${a.reference || ""} ${a.numeroSerie || ""} ${a.vendeur?.nom || ""} ${a.vendeur?.telephone || ""}`.toLowerCase().includes(q)));
  }, [rows, etat, search]);
  const actifs = affichees.filter((a) => !a.annuleLe);
  const paye = actifs.reduce((s, a) => s + Number(a.prixAchat || 0), 0);
  const frais = actifs.reduce((s, a) => s + Number(a.fraisTotal || 0), 0);
  const enStock = actifs.filter((a) => etatDe(a) === "stock");

  const cols = [
    { label: "Date d'achat", render: (a) => dateFr(a.dateAchat || a.createdAt) },
    { label: "Appareil", render: (a) => <><b>{a.appareil}</b>{a.reference ? <span className="at-muted"> · {a.reference}</span> : null}</> },
    { label: "IMEI / n° série", render: (a) => a.numeroSerie || "—" },
    { label: "État", render: (a) => a.etat || "—" },
    { label: "Vendeur", render: (a) => (a.vendeur?.nom ? <>{a.vendeur.nom}{a.vendeur.telephone ? <span className="at-muted"> · {a.vendeur.telephone}</span> : null}</> : "—") },
    { label: "Prix payé", right: true, render: (a) => <b>{tnd(a.prixAchat)}</b> },
    { label: "Frais", right: true, render: (a) => (Number(a.fraisTotal) ? tnd(a.fraisTotal) : "—") },
    { label: "Coût total", right: true, render: (a) => tnd(a.cout) },
    { label: "Statut", render: (a) => { const e = etatDe(a); return <span className={`badge-modern ${e === "stock" ? "badge-modern-success" : e === "annule" ? "badge-modern-danger" : "badge-modern-primary"}`}>{ETATS[e]}</span>; } },
    { label: "", render: (a) => <div className="at-actions"><IconBtn title="Ouvrir la fiche (frais, modification, annulation)" onClick={() => setFiche(a._id)}><FaEye /></IconBtn></div> },
  ];

  return (
    <Page>
      <PageHeader icon={<FaMobileAlt />} title="Appareils d'occasion achetés"
        subtitle="Téléphones et PC achetés un par un (vendeur, IMEI, état). Ils se vendent ensuite par « Vente occasion », au coût exact.">
        {peutAcheter && <button type="button" className="btn-modern btn-modern-primary" onClick={() => setAchat(true)}><FaPlus /> Acheter un appareil</button>}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaCheckCircle />} tone="primary" label="Appareils achetés" value={actifs.length} hint="période (hors achats annulés)" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaMoneyBillWave />} tone="warning" label="Payé aux vendeurs" value={tnd(paye)} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaMoneyBillWave />} tone="gray" label="Frais ajoutés" value={tnd(frais)} hint="réparation, pièces…" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaBoxOpen />} tone="success" label="Encore en stock" value={enStock.length} hint={enStock.length ? `coût ${tnd(enStock.reduce((s, a) => s + Number(a.cout || 0), 0))}` : undefined} /></div>
      </div>
      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Statut</label>
          <select className="form-control-modern" value={etat} onChange={(e) => setEtat(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(ETATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div style={{ flex: 1, minWidth: 180 }}>
          <label className="form-label">Recherche</label>
          <input className="form-control-modern" placeholder="Appareil, IMEI, vendeur, téléphone…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </PeriodeFilter>
      <Table rows={affichees} cols={cols} empty="Aucun appareil d'occasion acheté sur cette période"
        emptyGuide={peutAcheter ? { texte: "Achetez un téléphone ou un PC à un particulier : il entre en stock avec son prix d'achat, puis se vend par « Vente occasion ».", action: { label: "Acheter un appareil", onClick: () => setAchat(true) } } : undefined} />

      {achat && (
        <AchatAppareilModal onClose={() => setAchat(false)}
          onSaved={(a) => { setAchat(false); load(); setMsg({ type: "success", text: `${a?.appareil || "Appareil"} entré en stock (réf. ${a?.reference || "—"}). Vendez-le depuis « Vente occasion ».` }); }} />
      )}
      {fiche && <FicheAppareilOccasion id={fiche} isAdmin={isAdmin()} onClose={() => setFiche(null)} onChange={() => load()} />}
    </Page>
  );
};

export default AchatsOccasion;
