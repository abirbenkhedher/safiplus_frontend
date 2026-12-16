import { useEffect, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { FaFileInvoiceDollar, FaPlus, FaTools, FaEye, FaCheckCircle, FaUndo, FaMoneyBillWave, FaExclamationTriangle } from "react-icons/fa";
import { getDocuments, getDocument, getParametresVente, getSynthese, getNombreAValider, TYPES_DOC } from "../../api/ventes";
import { imprimerDocument } from "../../components/commercial/imprimer";
import { useAuth } from "../../context/AuthContext";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { Page, PageHeader, Alert, Table, PeriodeFilter, IconBtn, Kpi, Tabs } from "../../components/atelier/ui";
import { usePeriode, tnd, dateFr, errMsg, userName } from "../../utils/atelier";
import { StatutDoc, PaiementBadge } from "../../components/commercial/commun";

import DocumentEditor from "../../components/commercial/DocumentEditor";
import DocumentView from "../../components/commercial/DocumentView";
import FacturerModal from "../../components/commercial/FacturerModal";

// ============================================================
// ✅ Gestion commerciale : devis, bons de livraison, factures, avoirs
// ============================================================
// ✅ Mode simple (défaut) : Factures, Devis, Tickets, Retours. Mode complet (Paramètres) : + BC et BL.
// ✅ Ordre voulu : Tickets de caisse (onglet par défaut), Factures, Devis, (BC, BL), Retours & remboursements
const ONGLETS = [["TICKET", "Tickets de caisse"], ["FACTURE", "Factures"], ["DEVIS", "Devis"], ["BC", "Bons de commande"], ["BL", "Bons de livraison"], ["AVOIR", "Retours & remboursements"]];
const DEFAUT = "TICKET";
const MODE_COMPLET_SEULEMENT = ["BC", "BL"];
const STATUTS = {
  FACTURE: [["brouillon", "Brouillon"], ["valide", "Finalisée"]],
  AVOIR: [["brouillon", "Brouillon"], ["valide", "Finalisé"]],
  TICKET: [["valide", "Finalisé"]],
  DEVIS: [["brouillon", "Brouillon"], ["valide", "Finalisé"], ["accepte", "Accepté"], ["refuse", "Refusé"], ["transforme", "Transformé"], ["annule", "Annulé"]],
  BL: [["brouillon", "Brouillon"], ["valide", "Finalisé"], ["transforme", "Facturé"], ["annule", "Annulé"]],
  BC: [["brouillon", "Brouillon"], ["valide", "Finalisé"], ["transforme", "Livré / facturé"], ["annule", "Annulé"]],
};

const Ventes = () => {
  const { hasPermission, hasModule } = useAuth();
  const canWrite = hasPermission("ventes");
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  // Lien direct vers un document sans type (anciens liens) = facture ; sinon onglet par défaut
  const [type, setTypeRaw] = useState(ONGLETS.some(([k]) => k === sp.get("type")) ? sp.get("type") : (sp.get("doc") ? "FACTURE" : DEFAUT));
  const setType = (t) => { setTypeRaw(t); setStatut(""); setPaiement(""); setSp(t === DEFAUT ? {} : { type: t }, { replace: true }); };
  const [range, setRange] = usePeriode("ventes");
  const [statut, setStatut] = useFiltreMemoire("ventes:statut", "");
  const [paiement, setPaiement] = useFiltreMemoire("ventes:paiement", "");
  const [search, setSearch] = useFiltreMemoire("ventes:search", "");
  const [rows, setRows] = useState([]);
  const [synthese, setSynthese] = useState(null);
  const [params, setParams] = useState(null);
  const [msg, setMsg] = useState(null);
  const [edit, setEditRaw] = useState(null);
  const [viewId, setViewId] = useState(() => sp.get("doc")); // lien direct depuis un dossier de réparation
  // ✅ Lien direct « Nouvelle facture » (menu) : /ventes?nouveau=FACTURE
  useEffect(() => {
    const n = sp.get("nouveau");
    if (!n || !canWrite || !["FACTURE", "DEVIS"].includes(n)) return;
    setSp({ type: n }, { replace: true });
    setTypeRaw(n);
    if (!blockInGlobalView()) setEditRaw({ type: n, lignes: [] });
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const [facturer, setFacturer] = useState(false);
  // ✅ Vue globale = consultation
  const setEdit = (v) => { if (v && blockInGlobalView()) return; setEditRaw(v); };

  // ✅ Brouillons par onglet (pastille jaune, comme dans le menu)
  const [brouillons, setBrouillons] = useState({});
  const load = () => {
    getNombreAValider().then((r) => setBrouillons(r.data.parType || {})).catch(() => {});
    getDocuments({ type, statut: statut || undefined, paiement: paiement || undefined, from: range.from, to: range.to, search: search.trim() || undefined })
      .then((r) => setRows(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
    getSynthese({ from: range.from, to: range.to }).then((r) => setSynthese(r.data.data)).catch(() => setSynthese(null));
  };
  useEffect(() => { load(); }, [type, statut, paiement, range]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { getParametresVente().then((r) => setParams(r.data.data)).catch(() => {}); }, []);

  // ✅ Validé depuis le formulaire : imprimé tout de suite ; brouillon : ouvert pour la suite
  const ouvrirApresEnregistrement = async (d, info = {}) => {
    setEditRaw(null);
    setMsg({ type: "success", text: info.valide ? `${d.numero} finalisé(e)` : "Brouillon enregistré" });
    load();
    if (info.valide) {
      try { imprimerDocument((await getDocument(d._id)).data.data, params); } catch { /* impression facultative */ }
    }
    setViewId(d._id);
  };
  const label = TYPES_DOC[type];
  const modeComplet = !!params?.commerce?.modeComplet;
  // L'onglet affiché reste visible (lien direct vers un BC / BL en mode simple)
  const onglets = ONGLETS.filter(([k]) => modeComplet || !MODE_COMPLET_SEULEMENT.includes(k) || k === type);

  // ✅ Ticket / facture remboursé en totalité (« Annuler le ticket ») : barré ; en partie : badge
  const annule = (r) => ["TICKET", "FACTURE"].includes(r.type) && r.statut === "valide" && Number(r.netAPayer) > 0 && Number(r.montantAvoirs || 0) >= Number(r.netAPayer) - 0.0005;
  const retourPartiel = (r) => ["TICKET", "FACTURE"].includes(r.type) && !annule(r) && Number(r.montantAvoirs || 0) > 0;
  const cols = [
    { label: "N°", render: (r) => (
      <div>
        <b>{r.numero || <span className="at-muted">brouillon</span>}</b>
        {r.type === "AVOIR" && <div className="at-muted" style={{ fontSize: 11.5 }}>{r.nature === "retour" ? "↩ Retour produit (revient en stock)" : "Remboursement (sans retour en stock)"}</div>}
      </div>
    ) },
    { label: "Date", render: (r) => dateFr(r.date) },
    { label: "Client", render: (r) => r.clientSnapshot?.nom || r.client?.nom || "—" },
    // ✅ Commercial (commissions) ; le caissier / créateur s'affiche dessous s'il est différent
    { label: "Commercial", render: (r) => {
      const c = userName(r.commercial || r.createdBy);
      const by = userName(r.createdBy);
      return <span>{c || "—"}{by && by !== c && <div className="at-muted" style={{ fontSize: 11.5 }}>saisi par {by}</div>}</span>;
    } },
  ];
  // ✅ Tickets de caisse : articles vendus avec leur référence (désignation si pas de référence)
  if (type === "TICKET") {
    cols.splice(3, 0, {
      label: "Articles (réf.)", render: (r) => (
        <div className="d-flex flex-wrap gap-1" style={{ maxWidth: 320 }}>
          {(r.articles || []).map((a, i) => (
            <span key={i} className="at-chip" title={a.designation} style={{ fontSize: 11.5 }}>
              {a.reference || a.designation}{Number(a.quantite) !== 1 ? ` ×${a.quantite}` : ""}
            </span>
          ))}
        </div>
      ),
    });
  }
  // ✅ Total TTC ; « Net à payer » seulement sur les factures (TTC + timbre fiscal), ailleurs il est égal au TTC
  const ttc = (r) => r.totalTTC ?? (Number(r.totalHT) || 0) + (Number(r.totalTVA) || 0);
  if (type === "FACTURE") {
    cols.push(
      { label: "Total TTC", right: true, render: (r) => tnd(ttc(r)) },
      { label: "Net à payer", right: true, render: (r) => <b>{tnd(r.netAPayer)}</b> },
    );
  } else {
    cols.push({ label: type === "AVOIR" ? "Montant TTC" : "Total TTC", right: true, render: (r) => <b>{tnd(r.netAPayer ?? ttc(r))}</b> });
  }
  if (type === "FACTURE" || type === "TICKET") {
    cols.push({ label: "Reste", right: true, render: (r) => (r.paiement ? <span style={{ color: r.paiement.reste > 0 ? "#ef4444" : undefined }}>{tnd(r.paiement.reste)}</span> : "—") });
  }
  cols.push(
    { label: "Statut", render: (r) => (
      <div className="d-flex gap-1 flex-wrap">
        {annule(r)
          ? <span className="badge-modern badge-modern-danger" title="Toutes les lignes ont été remboursées (voir Retours & remboursements)">Annulé (remboursé)</span>
          : <><StatutDoc statut={r.statut} type={r.type} partiel={r.transformePartiel} solde={!!r.soldeLe} /><PaiementBadge paiement={r.paiement} /></>}
        {retourPartiel(r) && <span className="badge-modern badge-modern-warning" title={`Remboursé : ${tnd(r.montantAvoirs)}`}>Retour partiel</span>}
      </div>
    ) },
    { label: "", render: (r) => <div className="at-actions"><IconBtn title="Ouvrir" onClick={() => setViewId(r._id)}><FaEye /></IconBtn></div> },
  );

  return (
    <Page>
      <PageHeader icon={<FaFileInvoiceDollar />} title="Ventes" subtitle={modeComplet ? "Devis, commandes, livraisons, factures et retours" : "Devis, factures, tickets et retours"}>
        {canWrite && (
          <>
            {hasModule("atelier") && (
              <button className="btn-modern btn-modern-outline" onClick={() => { if (!blockInGlobalView()) setFacturer(true); }}><FaTools /> Facturer des réparations</button>
            )}
            {type === "TICKET" && (
              <Link className="btn-modern btn-modern-primary" to="/comptoir"><FaPlus /> Vente comptoir</Link>
            )}
            {!["AVOIR", "TICKET"].includes(type) && (
              <button className="btn-modern btn-modern-primary" onClick={() => setEdit({ type, lignes: [] })}><FaPlus /> {type === "FACTURE" ? "Nouvelle facture" : `Nouveau ${label.label.toLowerCase()}`}</button>
            )}
          </>
        )}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />

      {synthese && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi icon={<FaCheckCircle />} tone="primary" label="Facturé TTC (période)" value={tnd(synthese.factures.ttc)} hint={`${synthese.factures.nombre} facture(s) · comptoir ${tnd(synthese.tickets?.ttc || 0)}`} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaUndo />} tone="warning" label="Remboursements (période)" value={tnd(synthese.avoirs.ttc)} hint={`CA net HT ${tnd(synthese.caNetHT)}`} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaMoneyBillWave />} tone="success" label="Encaissé (période)" value={tnd(synthese.encaissements.net)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaExclamationTriangle />} tone="danger" label="Reste à encaisser (clients)" value={tnd(synthese.creancesClients)} /></div>
        </div>
      )}

      <Tabs value={type} onChange={setType} tabs={onglets.map(([k, l]) => [k, brouillons[k] > 0 ? (
        <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          {l}
          <span className="nav-link-badge" style={{ marginLeft: 0 }} title={`${brouillons[k]} brouillon(s) à finaliser`}>{brouillons[k]}</span>
        </span>
      ) : l])} />
      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Statut</label>
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option>
            {STATUTS[type].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {type === "FACTURE" && (
          <div>
            <label className="form-label">Paiement</label>
            <select className="form-control-modern" value={paiement} onChange={(e) => setPaiement(e.target.value)}>
              <option value="">Tous</option><option value="impaye">À encaisser</option>
              <option value="non_paye">Non payées</option><option value="partiel">Partiellement payées</option><option value="paye">Payées</option>
            </select>
          </div>
        )}
        <div style={{ flex: 1, minWidth: 180 }}>
          <label className="form-label">Recherche</label>
          <input className="form-control-modern" placeholder="N°, client, désignation, référence…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </PeriodeFilter>
      {type === "AVOIR" && <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>Un client rapporte un article : ouvrez sa facture ou son ticket, puis « Retour / Échange » (bon ou défectueux, remboursement ou autre article). Au comptoir : même bouton.</div>}
      {type === "BC" && <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>Bon de commande client : ni stock ni argent. Une fois finalisé, transformez-le en bon de livraison ou en facture.</div>}

      <Table rows={rows} cols={cols} rowClassName={(r) => (annule(r) ? "at-tr-annule" : "")} empty={`Aucun(e) ${label.label.toLowerCase()} sur cette période`}
        emptyGuide={type === "TICKET"
          ? { texte: "Les tickets sont créés par la vente au comptoir.", action: canWrite ? { label: "Vente comptoir", onClick: () => navigate("/comptoir") } : null, video: "vente-comptant" }
          : ["FACTURE", "DEVIS"].includes(type)
            ? {
              texte: type === "DEVIS" ? "Un devis accepté se transforme en facture en un clic (« Créer la facture »)." : "Une facture pour un client : articles du stock ou lignes libres, puis impression ou PDF.",
              action: canWrite ? { label: type === "DEVIS" ? "Nouveau devis" : "Nouvelle facture", onClick: () => setEdit({ type, lignes: [] }) } : null,
              video: "page-ventes",
            }
            : null} />

      {edit && (
        <DocumentEditor
          key={edit._id || "nouveau"}
          doc={edit}
          params={params}
          onClose={() => setEditRaw(null)}
          onSaved={ouvrirApresEnregistrement}
        />
      )}
      {viewId && (
        <DocumentView
          key={viewId}
          id={viewId}
          params={params}
          onClose={() => { setViewId(null); load(); }}
          onChanged={load}
          onOpen={(id) => setViewId(id)}
          onEdit={(d) => { setViewId(null); setEdit(d); }}
        />
      )}
      {facturer && (
        <FacturerModal
          onClose={() => setFacturer(false)}
          onCreated={(d) => { setFacturer(false); load(); setEdit(d); }}
        />
      )}
    </Page>
  );
};

export default Ventes;
