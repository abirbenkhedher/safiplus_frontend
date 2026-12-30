import { useEffect, useMemo, useState } from "react";
import { FaCopy, FaFileInvoice, FaEye, FaSync, FaSearch, FaTrash, FaFilePdf, FaPlus } from "react-icons/fa";
import { getACopier, getCopies, creerCopies, supprimerCopie } from "../../api/copiesInternes";
import { modeLabel } from "../../api/ventes";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Alert, Kpi, PeriodeFilter, Table, IconBtn, Tabs } from "../../components/atelier/ui";
import { ClientPicker } from "../../components/commercial/commun";
import CopieInterneView, { VraieVenteView, enregistrerPdfCopies } from "../../components/commercial/CopieInterneView";
import CopieManuelleModal from "../../components/commercial/CopieManuelleModal";
import { usePeriode, tnd, dateFr, errMsg } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { confirmer } from "../../utils/dialog";

// ============================================================
// ✅ COPIES INTERNES DE FACTURES — à l'écran seulement
//   Administrateur : onglet « À copier » (cocher des factures, factures de tickets, tickets,
//   BL → copies avec leur propre compteur FA) + onglet « Copies » (badge COPIE, lien vers la
//   vraie vente, suppression).
//   Employé (droit « copies_internes ») : la page s'appelle « Factures » et ne montre que
//   les copies, sans aucun lien vers les vraies ventes.
//   Ctrl+P sur la page imprime une page vide (classe ecran-seulement). PDF : administrateur seulement,
//   depuis le détail, toujours avec la mention « Copie interne — document sans valeur de facture » en bas de page.
// ============================================================
const TYPES = { FACTURE: "Facture", FACTURE_TICKETS: "Facture de tickets", TICKET: "Ticket", BL: "Bon de livraison" };
const ETATS = { a_copier: ["warning", "À copier"], copie: ["success", "Copiée"], lie: ["gray", "Déjà dans une copie"] };

/** Liste des copies (admin et employé). */
const ListeCopies = ({ admin, recharger }) => {
  const [range, setRange] = usePeriode("registre-factures");
  const [client, setClient] = useState({ id: "", label: "" });
  const [q, setQ] = useState("");
  const [recherche, setRecherche] = useState("");
  const [copies, setCopies] = useState(null);
  const [ouverte, setOuverte] = useState(null);
  const [vente, setVente] = useState(null);
  const [msg, setMsg] = useState(null);
  const [coches, setCoches] = useState(new Set()); // copies cochées pour le PDF (admin)
  const [pdfBusy, setPdfBusy] = useState(false);
  const basculer = (x) => setCoches((s) => { const n = new Set(s); if (n.has(x)) n.delete(x); else n.add(x); return n; });
  const toutCoche = (copies || []).length > 0 && (copies || []).every((c) => coches.has(c._id));
  const pdf = async () => {
    setPdfBusy(true);
    try {
      if (!(await enregistrerPdfCopies([...coches]))) setMsg({ text: "Le navigateur a bloqué la fenêtre : autorisez les fenêtres pour ce site" });
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setPdfBusy(false);
  };

  const supprimer = async (c) => {
    const ok = await confirmer({
      title: "Supprimer la copie",
      message: c.manuelle ? `La copie ${c.numero} est supprimée.` : `La copie ${c.numero} est supprimée. La vraie vente n'est pas touchée et pourra être copiée de nouveau (avec un nouveau numéro).`,
      variant: "danger", confirmText: "Supprimer",
    });
    if (!ok) return;
    try { const r = await supprimerCopie(c._id); setMsg({ type: "success", text: r.data.message }); charger(); } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  const charger = () => getCopies({ from: range.from, to: range.to, client: client.id || undefined, q: recherche || undefined })
    .then((r) => { setCopies(r.data.data || []); setCoches(new Set()); }).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { charger(); }, [range, client.id, recherche, recharger]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = (copies || []).reduce((s, c) => s + Number(c.netAPayer || 0), 0);
  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange}>
        <div style={{ minWidth: 220 }}>
          <label className="form-label">Client</label>
          <ClientPicker value={client.id} label={client.label} onChange={(id, label) => setClient({ id: id || "", label: label || "" })} />
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setRecherche(q.trim()); }}>
          <label className="form-label">Rechercher</label>
          <div className="d-flex gap-1">
            <input className="form-control-modern" value={q} placeholder={admin ? "N° de copie ou vrai n°, client" : "N°, client"} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn-modern btn-modern-outline btn-sm" aria-label="Rechercher"><FaSearch /></button>
          </div>
        </form>
      </PeriodeFilter>
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi label="Factures" value={(copies || []).length} /></div>
        <div className="col-6 col-lg-3"><Kpi tone="success" label="Total net à payer" value={tnd(total)} /></div>
      </div>
      {admin && (
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <span className="at-muted">{coches.size} copie(s) cochée(s)</span>
          <div className="d-flex gap-2 flex-wrap">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={!(copies || []).length}
              onClick={() => setCoches(toutCoche ? new Set() : new Set((copies || []).map((c) => c._id)))}>{toutCoche ? "Tout décocher" : "Tout cocher"}</button>
            <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={pdfBusy || !coches.size} onClick={pdf}
              title={`Un seul fichier PDF, une copie par page, avec la mention « Copie interne — document sans valeur de facture » en bas de chaque page`}>
              <FaFilePdf /> {pdfBusy ? "Préparation…" : `Enregistrer en PDF (${coches.size})`}
            </button>
          </div>
        </div>
      )}
      <Table tableId={admin ? "copies-internes-admin" : "registre-factures"} rows={copies || []} empty="Aucune facture pour ces filtres" onRowDoubleClick={(c) => setOuverte(c._id)} cols={[
        ...(admin ? [{ label: "", fixe: true, render: (c) => <input type="checkbox" aria-label={`Cocher ${c.numero}`} checked={coches.has(c._id)} onChange={() => basculer(c._id)} /> }] : []),
        { label: "N°", fixe: true, render: (c) => <><b>{c.numero}</b>{admin && <span className="badge-modern badge-modern-warning ms-2" style={{ fontSize: 10 }}>COPIE</span>}</> },
        { label: "Date", render: (c) => dateFr(c.date) },
        { label: "Client", render: (c) => c.clientSnapshot?.nom || "—" },
        ...(admin ? [{ label: "Vraie vente", render: (c) => ((c.sources || []).length ? (c.sources || []).map((s, i) => (
          <span key={String(s.document)}>{i > 0 && ", "}<button type="button" className="at-link" title="Ouvrir la vraie vente" onClick={() => setVente(String(s.document))}>{s.numero}</button></span>
        )) : c.manuelle ? <span className="badge-modern badge-modern-gray">Sans vente</span> : "—") }] : []),
        { label: "Total HT", right: true, render: (c) => tnd(c.totalHT) },
        { label: "TVA", right: true, render: (c) => tnd(c.totalTVA) },
        { label: "Net à payer", right: true, render: (c) => <b>{tnd(c.netAPayer)}</b> },
        { label: "Paiement", render: (c) => (c.modePaiement ? modeLabel(c.modePaiement) : "—") },
        { label: "", render: (c) => (
          <span className="d-flex gap-1">
            <IconBtn title="Voir" onClick={() => setOuverte(c._id)}><FaEye /></IconBtn>
            {admin && <IconBtn title="Supprimer la copie" onClick={() => supprimer(c)}><FaTrash /></IconBtn>}
          </span>
        ) },
      ]} />
      {ouverte && <CopieInterneView key={ouverte} id={ouverte} onClose={() => setOuverte(null)} onChanged={charger} />}
      {vente && <VraieVenteView id={vente} onClose={() => setVente(null)} />}
    </>
  );
};

/** Administrateur : ventes à copier (coches) et création des copies. */
const ACopier = ({ onCree }) => {
  const [range, setRange] = usePeriode("copies-internes");
  const [type, setType] = useFiltreMemoire("copies-internes:type", "");
  const [etat, setEtat] = useFiltreMemoire("copies-internes:etat", "a_copier");
  const [client, setClient] = useState({ id: "", label: "" });
  const [clients, setClients] = useFiltreMemoire("copies-internes:clients", "");
  const [clientCopie, setClientCopie] = useState({ id: "", label: "" });
  const [data, setData] = useState(null);
  const [coches, setCoches] = useState(new Set());
  const [mode, setMode] = useState("individuel");
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [vente, setVente] = useState(null); // vraie vente ouverte
  const [copieOuverte, setCopieOuverte] = useState(null);

  const charger = () => getACopier({ from: range.from, to: range.to, type: type || undefined, etat: etat || undefined, client: client.id || undefined, clients: (!client.id && clients) || undefined })
    .then((r) => { setData(r.data.data); setCoches(new Set()); }).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { charger(); }, [range, type, etat, client.id, clients]); // eslint-disable-line react-hooks/exhaustive-deps

  const eligibles = useMemo(() => (data?.documents || []).filter((d) => d.etat === "a_copier"), [data]);
  const basculer = (id) => setCoches((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const toutCoche = eligibles.length > 0 && eligibles.every((d) => coches.has(d._id));

  const copier = async () => {
    if (!coches.size) { setMsg({ text: "Cochez au moins une vente à copier" }); return; }
    const regroupe = mode === "regroupe" && coches.size > 1;
    const ok = await confirmer({
      title: "Créer les copies",
      message: (regroupe
        ? `Une seule copie regroupe les ${coches.size} ventes cochées${clientCopie.id ? ` au nom de ${clientCopie.label}` : ""}. Elle reçoit le prochain numéro FA de la série des copies.`
        : `${coches.size} copie(s) seront créées${clientCopie.id ? ` au nom de ${clientCopie.label}` : ""}, chacune avec le prochain numéro FA de la série des copies.`)
        + "\nLes vraies ventes, le chiffre d'affaires, la TVA, le stock et les soldes ne changent pas. Les copies se consultent à l'écran seulement.",
      confirmText: "Créer les copies",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await creerCopies({ documents: [...coches], mode: regroupe ? "regroupe" : "individuel", client: clientCopie.id || undefined });
      setMsg({ type: "success", text: r.data.message });
      charger();
      onCree?.();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const rs = data?.resume;
  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal", margin: 0 }}>
        Cochez des ventes déjà faites : chacune devient une copie avec <b>son propre numéro FA</b> (série à part, qui ne touche pas la vraie série).
        Une vente n'est copiée qu'une fois ; une facture de tickets dont un ticket est déjà copié (ou un BL et sa facture) ne l'est pas une deuxième fois.
        Les copies ne comptent dans aucun chiffre. Elles se consultent à l'écran ; vous seul pouvez les enregistrer en PDF, avec la mention « Copie interne » en bas de page.
      </div>
      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Type</label>
          <select className="form-control-modern" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">État</label>
          <select className="form-control-modern" value={etat} onChange={(e) => setEtat(e.target.value)}>
            <option value="">Tous</option>
            {Object.entries(ETATS).map(([v, [, l]]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Clients</label>
          <select className="form-control-modern" value={clients} disabled={!!client.id} onChange={(e) => setClients(e.target.value)}>
            <option value="">Tous</option>
            <option value="comptoir">Client comptoir seulement</option>
            <option value="nommes">Clients nommés seulement</option>
          </select>
        </div>
        <div style={{ minWidth: 220 }}>
          <label className="form-label">Un client</label>
          <ClientPicker value={client.id} label={client.label} onChange={(id, label) => setClient({ id: id || "", label: label || "" })} />
        </div>
      </PeriodeFilter>

      {rs && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi tone="warning" label="À copier" value={rs.a_copier.nombre} hint={tnd(rs.a_copier.ttc)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="success" label="Copiées" value={rs.copie.nombre} hint={tnd(rs.copie.ttc)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="gray" label="Déjà dans une copie" value={rs.lie.nombre} hint="ticket d'une facture copiée, BL d'une facture copiée…" /></div>
        </div>
      )}

      <div className="card-modern p-3 mb-3">
        <div className="d-flex flex-wrap gap-3 align-items-center">
          {[["individuel", "Une copie par vente"], ["regroupe", "Une seule copie pour toutes les ventes cochées"]].map(([v, l]) => (
            <label key={v} className="d-flex align-items-center gap-2" style={{ cursor: "pointer", fontSize: 14 }}>
              <input type="radio" name="mode-copie" checked={mode === v} onChange={() => setMode(v)} /> {l}
            </label>
          ))}
        </div>
        <div className="mt-2" style={{ maxWidth: 380 }}>
          <label className="form-label">Client de la copie (facultatif)</label>
          <ClientPicker value={clientCopie.id} label={clientCopie.label} onChange={(id, label) => setClientCopie({ id: id || "", label: label || "" })} />
          <div className="at-hint" style={{ fontStyle: "normal" }}>
            Vide : le client des ventes (ventes « Client comptoir » + un client nommé → à son nom). Choisi : la copie est à son nom ;
            seulement pour des ventes « Client comptoir » ou de ce client (jamais la vente d'un autre client).
          </div>
        </div>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
          <span className="at-muted">{coches.size} vente(s) cochée(s) sur {eligibles.length} à copier</span>
          <div className="d-flex gap-2 flex-wrap">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={!eligibles.length}
              onClick={() => setCoches(toutCoche ? new Set() : new Set(eligibles.map((d) => d._id)))}>{toutCoche ? "Tout décocher" : "Tout cocher"}</button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={charger}><FaSync /> Actualiser</button>
            <button type="button" className="btn-modern btn-modern-primary" disabled={busy || !coches.size} onClick={copier}><FaCopy /> Copier la sélection</button>
          </div>
        </div>
      </div>

      <Table tableId="copies-internes-a-copier" rows={data?.documents || []} empty="Aucune vente pour ces filtres" onRowDoubleClick={(d) => setVente(d._id)} cols={[
        { label: "", render: (d) => (d.etat === "a_copier" ? <input type="checkbox" aria-label={`Cocher ${d.numero}`} checked={coches.has(d._id)} onChange={() => basculer(d._id)} /> : null) },
        { label: "Vente", fixe: true, render: (d) => <><b>{d.numero}</b> <span className="at-muted" style={{ fontSize: 12 }}>{TYPES[d.type]}</span></> },
        { label: "Date", render: (d) => dateFr(d.date) },
        { label: "Client", render: (d) => d.clientNom || "—" },
        { label: "Total HT", right: true, render: (d) => tnd(d.totalHT) },
        { label: "Net à payer", right: true, render: (d) => <b>{tnd(d.netAPayer)}</b> },
        { label: "État", render: (d) => { const [c, l] = ETATS[d.etat] || ["gray", d.etat]; return <span className={`badge-modern badge-modern-${c}`}>{l}</span>; } },
        { label: "Copie", render: (d) => (d.copie ? <button type="button" className="at-link" title="Ouvrir la copie" onClick={() => setCopieOuverte(d.copie._id)}>{d.copie.numero}</button> : "—") },
        { label: "", render: (d) => <IconBtn title="Ouvrir la vente" onClick={() => setVente(d._id)}><FaEye /></IconBtn> },
      ]} />
      {vente && <VraieVenteView id={vente} onClose={() => setVente(null)} />}
      {copieOuverte && <CopieInterneView key={copieOuverte} id={copieOuverte} onClose={() => { setCopieOuverte(null); charger(); }} onChanged={charger} />}
    </>
  );
};

const CopiesInternes = () => {
  const { isAdmin } = useAuth();
  const admin = isAdmin();
  const [onglet, setOnglet] = useState("a_copier");
  const [recharger, setRecharger] = useState(0);
  const [saisie, setSaisie] = useState(false); // copie saisie à la main
  const [msg, setMsg] = useState(null);
  return (
    <Page>
      <div className="ecran-seulement">
        {admin ? (
          <>
            <PageHeader icon={<FaCopy />} title="Copies internes" subtitle="Copies de vos ventes avec leur propre numéro FA — vos employés les voient comme « Factures », à l'écran seulement" />
            <Alert msg={msg} type="success" onClose={() => setMsg(null)} />
            <div className="d-flex justify-content-end mb-2">
              <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setSaisie(true)}><FaPlus /> Nouvelle copie sans vente</button>
            </div>
            {saisie && <CopieManuelleModal onClose={() => setSaisie(false)}
              onCree={(texte) => { setSaisie(false); setMsg(texte); setOnglet("copies"); setRecharger((x) => x + 1); }} />}
            <div className="page-onglets">
              <Tabs tabs={[["a_copier", "À copier"], ["copies", "Copies"]]} value={onglet} onChange={setOnglet} />
            </div>
            {onglet === "a_copier" ? <ACopier onCree={() => setRecharger((x) => x + 1)} /> : <ListeCopies admin recharger={recharger} />}
          </>
        ) : (
          <>
            <PageHeader icon={<FaFileInvoice />} title="Factures" />
            <ListeCopies admin={false} />
          </>
        )}
      </div>
    </Page>
  );
};

export default CopiesInternes;
