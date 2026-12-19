import { useEffect, useState } from "react";
import { FaHistory, FaEye, FaArrowRight, FaArrowLeft } from "react-icons/fa";
import apiClient from "../../api/client";
import { Card, Table, Tabs, PeriodeFilter, FormModal, IconBtn, Alert } from "./ui";
import { tnd, errMsg, usePeriode } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";

// ============================================================
// ✅ Historique des inventaires et des transferts (onglet Transferts / inventaire)
// ============================================================
const heure = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");
const signe = (n) => (n > 0 ? `+${n}` : String(n));

const HistoriqueStock = ({ version = 0 }) => {
  const [onglet, setOnglet] = useFiltreMemoire("historiqueStock:onglet", "inventaires");
  const [range, setRange] = usePeriode("historiqueStock");
  const [sens, setSens] = useFiltreMemoire("historiqueStock:sens", "");
  const [search, setSearch] = useFiltreMemoire("historiqueStock:search", "");
  const [rows, setRows] = useState([]);
  const [vue, setVue] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const url = onglet === "transferts" ? "/stock/historique/transferts" : "/stock/historique/inventaires";
      apiClient.get(url, { params: { from: range.from, to: range.to, sens: sens || undefined, search: search.trim() || undefined } })
        .then((r) => { setRows(r.data.data || []); setErr(null); })
        .catch((e) => { setRows([]); setErr(errMsg(e)); });
    }, 250);
    return () => clearTimeout(t);
  }, [onglet, range, sens, search, version]);

  const colsInventaires = [
    { label: "Date", render: (x) => heure(x.date) },
    { label: "Par", render: (x) => x.par || "—" },
    { label: "Motif", render: (x) => <>{x.motif}{x.ancien && <div className="at-muted" style={{ fontSize: 11.5 }}>ancien inventaire : écarts seulement</div>}</> },
    { label: "Articles comptés", right: true, render: (x) => x.nbArticles },
    { label: "Écarts", right: true, render: (x) => (x.nbEcarts ? <b>{x.nbEcarts}</b> : "0") },
    { label: "Valeur des écarts (coût HT)", right: true, render: (x) => <b style={{ color: x.valeurEcarts < 0 ? "#dc2626" : x.valeurEcarts > 0 ? "#047857" : undefined }}>{tnd(x.valeurEcarts)}</b> },
    { label: "", id: "voir", render: (x) => <IconBtn title="Détail de l'inventaire" onClick={() => setVue(x)}><FaEye /></IconBtn> },
  ];
  const colsTransferts = [
    { label: "Date", render: (x) => heure(x.date) },
    { label: "Sens", render: (x) => (x.sens === "envoye"
      ? <span className="badge-modern badge-modern-warning"><FaArrowRight /> Envoyé</span>
      : <span className="badge-modern badge-modern-success"><FaArrowLeft /> Reçu</span>) },
    { label: "Boutique", render: (x) => x.autreBoutique || "—" },
    { label: "Bon", render: (x) => (x.bon ? <b>{x.bon}</b> : "—") },
    { label: "Référence", render: (x) => (x.reference ? <b>{x.reference}</b> : "—") },
    { label: "Désignation", render: (x) => x.designation },
    { label: "Qté", right: true, render: (x) => <b>{x.quantite}</b> },
    { label: "Stock avant → après", right: true, render: (x) => `${x.avant} → ${x.apres}` },
    { label: "Valeur (coût HT)", right: true, render: (x) => tnd(x.valeur) },
    { label: "Par", render: (x) => x.par || "—" },
  ];

  return (
    <Card title="Historique" icon={<FaHistory />} style={{ marginTop: 16 }}>
      <Tabs value={onglet} onChange={setOnglet} tabs={[["inventaires", "Inventaires"], ["transferts", "Transferts"]]} />
      <PeriodeFilter range={range} onChange={setRange}>
        {onglet === "transferts" && (
          <>
            <div>
              <label className="form-label">Sens</label>
              <select className="form-control-modern" value={sens} onChange={(e) => setSens(e.target.value)}>
                <option value="">Envoyés et reçus</option><option value="envoye">Envoyés</option><option value="recu">Reçus</option>
              </select>
            </div>
            <div style={{ flex: "1 1 200px" }}>
              <label className="form-label">Recherche</label>
              <input className="form-control-modern" placeholder="Référence, article, boutique, personne…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </>
        )}
      </PeriodeFilter>
      <Alert msg={err} onClose={() => setErr(null)} />
      <Table tableId={`historique-${onglet}`} rows={rows} empty={onglet === "transferts" ? "Aucun transfert sur cette période" : "Aucun inventaire sur cette période"}
        cols={onglet === "transferts" ? colsTransferts : colsInventaires} />

      {vue && (
        <FormModal show size="xl" title={`Inventaire du ${heure(vue.date)}${vue.par ? ` — ${vue.par}` : ""}`} onClose={() => setVue(null)}>
          <div className="mb-2 at-muted">
            {vue.motif} · {vue.nbArticles} article(s) compté(s) · {vue.nbEcarts} écart(s) · valeur <b>{tnd(vue.valeurEcarts)}</b> HT
            {vue.ancien && " · ancien inventaire : seuls les écarts ont été gardés"}
          </div>
          <Table choixColonnes={false} rows={vue.lignes} empty="Aucune ligne" cols={[
            { label: "Référence", render: (l) => (l.reference ? <b>{l.reference}</b> : "—") },
            { label: "Désignation", render: (l) => l.designation },
            { label: "Stock théorique", right: true, render: (l) => l.avant },
            { label: "Compté", right: true, render: (l) => <b>{l.compte}</b> },
            { label: "Écart", right: true, render: (l) => (l.ecart ? <span className={`badge-modern badge-modern-${l.ecart > 0 ? "success" : "danger"}`}>{signe(l.ecart)}</span> : "0") },
            { label: "Coût u. HT", right: true, render: (l) => (l.ecart ? tnd(l.coutUnitaire) : "—") },
            { label: "Valeur", right: true, render: (l) => (l.ecart ? <b>{tnd(l.valeur)}</b> : "—") },
          ]} />
        </FormModal>
      )}
    </Card>
  );
};

export default HistoriqueStock;
