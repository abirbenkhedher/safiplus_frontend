import { useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaFileInvoice, FaEye, FaFileExcel, FaSync } from "react-icons/fa";
import {
  getTicketsAFacturer, apercuFacturationTickets, genererFacturationTickets, getLotsFacturation,
  getRapprochementTickets, telechargerRapprochementTickets,
} from "../../api/ventes";
import { getSessionsCaisse } from "../../api/caisse";
import { Alert, Kpi, PeriodeFilter, FormModal, Table } from "../../components/atelier/ui";
import { ClientPicker } from "../../components/commercial/commun";
import { usePeriode, tnd, dateFr, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ §2.5 FACTURATION DES TICKETS (clôture de facturation, indépendante de la caisse)
//   Modes : une facture par ticket | par client et période | par journée et boutique
//   (client passager) | sélection manuelle. Aperçu avant validation. Aucun nouveau CA,
//   stock, encaissement ni créance. Historique des lots + rapprochement + export comptable.
// ============================================================
const MODES = [
  ["individuel", "Une facture par ticket"],
  ["client", "Une facture par client sur la période"],
  ["journee", "Une facture par journée et boutique (client passager)"],
  ["selection", "Une facture pour les tickets cochés"],
];
const ETATS = {
  non_facture: ["warning", "Non facturé"], individuel: ["success", "Facturé individuellement"], regroupe: ["success", "Facturé par regroupement"],
  retourne: ["gray", "Annulé / retourné"], hors_delai: ["danger", "Hors délai"],
};

const FacturationTickets = () => {
  const [range, setRange] = usePeriode("facturation-tickets");
  const [client, setClient] = useState({ id: "", label: "" });
  const [caisse, setCaisse] = useState("");
  const [sessions, setSessions] = useState([]);
  const [statut, setStatut] = useFiltreMemoire("facturation-tickets:statut", "non_facture");
  const [data, setData] = useState(null);
  const [coches, setCoches] = useState(new Set());
  const [mode, setMode] = useState("client");
  const [clientFacturation, setClientFacturation] = useState({ id: "", label: "" });
  const [apercu, setApercu] = useState(null);
  const [lots, setLots] = useState([]);
  const [rappro, setRappro] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const filtres = { from: range.from, to: range.to, client: client.id || undefined, caisse: caisse || undefined };
  const charger = () => {
    getTicketsAFacturer({ ...filtres, statut: statut || undefined }).then((r) => {
      setData(r.data.data);
      setCoches(new Set(r.data.data.tickets.filter((t) => t.etat === "non_facture").map((t) => t._id)));
    }).catch((e) => setMsg({ text: errMsg(e) }));
    getLotsFacturation().then((r) => setLots(r.data.data || [])).catch(() => {});
    getRapprochementTickets({ from: range.from, to: range.to }).then((r) => setRappro(r.data.data)).catch(() => {});
  };
  useEffect(() => { charger(); }, [range, client.id, caisse, statut]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { getSessionsCaisse({ from: range.from, to: range.to }).then((r) => setSessions(r.data.data || [])).catch(() => setSessions([])); }, [range]);

  const eligibles = useMemo(() => (data?.tickets || []).filter((t) => t.etat === "non_facture"), [data]);
  const corps = () => ({
    mode, ...filtres, tickets: [...coches],
    ...(mode === "selection" && clientFacturation.id ? { clientFacturation: clientFacturation.id } : {}),
  });

  const voirApercu = async () => {
    if (!coches.size) { setMsg({ text: "Cochez au moins un ticket non facturé" }); return; }
    setBusy(true);
    try { setApercu((await apercuFacturationTickets(corps())).data.data); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };
  const valider = async () => {
    setBusy(true);
    try {
      const r = await genererFacturationTickets(corps());
      setApercu(null);
      setMsg({ type: "success", text: `${r.data.message}${r.data.data.avertissements?.length ? ` — ${r.data.data.avertissements.join(" ; ")}` : ""}` });
      charger();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const rs = data?.resume;
  const basculer = (id) => setCoches((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });

  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal", margin: 0 }}>
        Transformez des tickets de caisse en factures. Les tickets sont déjà vendus et payés : la facture ne crée <b>aucun</b> nouveau chiffre d'affaires, encaissement, créance ni mouvement de stock.
        Le client réel reste sur chaque ticket.{data?.reglages && !data.reglages.passagerAutorise && " Le regroupement « Client passager » est désactivé dans les réglages."}
      </div>

      <PeriodeFilter range={range} onChange={setRange}>
        <div style={{ minWidth: 220 }}>
          <label className="form-label">Client</label>
          <ClientPicker value={client.id} label={client.label} onChange={(id, label) => setClient({ id: id || "", label: label || "" })} />
        </div>
        <div>
          <label className="form-label">Caisse</label>
          <select className="form-control-modern" value={caisse} onChange={(e) => setCaisse(e.target.value)}>
            <option value="">Toutes</option>
            {sessions.map((x) => <option key={x._id} value={x._id}>{x.numero} · {dateFr(x.ouvertureLe)}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Statut</label>
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option>
            <option value="non_facture">Non facturés</option>
            <option value="facture">Facturés</option>
            <option value="retourne">Annulés / retournés</option>
            <option value="hors_delai">Hors délai</option>
          </select>
        </div>
      </PeriodeFilter>

      {rs && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi tone="warning" label="Non facturés" value={rs.non_facture.nombre} hint={tnd(rs.non_facture.ttc)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="success" label="Facturés individuellement" value={rs.individuel.nombre} hint={tnd(rs.individuel.ttc)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="success" label="Facturés par regroupement" value={rs.regroupe.nombre} hint={tnd(rs.regroupe.ttc)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="gray" label="Annulés / retournés" value={rs.retourne.nombre} hint={tnd(rs.retourne.ttc)} /></div>
        </div>
      )}

      {/* Mode + action */}
      <div className="card-modern p-3 mb-3">
        <div className="d-flex flex-wrap gap-3 align-items-center">
          {MODES.map(([v, l]) => (
            <label key={v} className="d-flex align-items-center gap-2" style={{ cursor: "pointer", fontSize: 14 }}>
              <input type="radio" name="mode" checked={mode === v} onChange={() => setMode(v)} /> {l}
            </label>
          ))}
        </div>
        {mode === "selection" && (
          <div className="mt-2" style={{ maxWidth: 360 }}>
            <label className="form-label">Client de facturation (facultatif)</label>
            <ClientPicker value={clientFacturation.id} label={clientFacturation.label} onChange={(id, label) => setClientFacturation({ id: id || "", label: label || "" })} />
            <div className="at-hint" style={{ fontStyle: "normal" }}>Vide : le client des tickets s'ils ont tous le même, sinon « Client passager ». Un client identifié (matricule fiscal) garde toujours sa propre facture.</div>
          </div>
        )}
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
          <span className="at-muted">{coches.size} ticket(s) coché(s) sur {eligibles.length} non facturé(s)</span>
          <div className="d-flex gap-2">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={charger}><FaSync /> Actualiser</button>
            <button type="button" className="btn-modern btn-modern-primary" disabled={busy || !coches.size} onClick={voirApercu}><FaEye /> Aperçu</button>
          </div>
        </div>
      </div>

      <Table rows={data?.tickets || []} empty="Aucun ticket pour ces filtres" cols={[
        { label: "", render: (t) => (t.etat === "non_facture" ? <input type="checkbox" checked={coches.has(t._id)} onChange={() => basculer(t._id)} /> : null) },
        { label: "Ticket", render: (t) => <b>{t.numero}</b> },
        { label: "Date", render: (t) => dateFr(t.date) },
        { label: "Client", render: (t) => <>{t.client?.nom || t.clientSnapshot?.nom || "—"}{t.client?.matriculeFiscal && <span className="at-muted" style={{ fontSize: 11 }}> · MF {t.client.matriculeFiscal}</span>}</> },
        { label: "HT", right: true, render: (t) => tnd(t.totalHT) },
        { label: "TTC", right: true, render: (t) => <b>{tnd(t.netAPayer)}</b> },
        { label: "Statut", render: (t) => { const [c, l] = ETATS[t.etat] || ["gray", t.etat]; return <span className={`badge-modern badge-modern-${c}`}>{l}</span>; } },
        { label: "Facture", render: (t) => t.facturation?.facture?.numero || "—" },
      ]} />

      {/* Historique des clôtures de facturation */}
      <div className="at-card-title mt-4">Historique des clôtures de facturation</div>
      <Table rows={lots} empty="Aucun lot de facturation" cols={[
        { label: "Lot", render: (l) => <b>{l.numero}</b> },
        { label: "Le", render: (l) => dateFr(l.createdAt) },
        { label: "Mode", render: (l) => (MODES.find(([v]) => v === l.mode) || [])[1] || l.mode },
        { label: "Ventes", render: (l) => (l.du ? `${dateFr(l.du)}${dateFr(l.au) !== dateFr(l.du) ? ` → ${dateFr(l.au)}` : ""}` : "—") },
        { label: "Tickets", right: true, render: (l) => l.nombreTickets },
        { label: "Factures", render: (l) => (l.factures || []).map((f) => `${f.numero}${f.statut === "annule" ? " (annulée)" : ""}`).join(", ") },
        { label: "TTC", right: true, render: (l) => tnd(l.totalTTC) },
        { label: "", render: (l) => (l.statut === "annule" ? <span className="badge-modern badge-modern-gray">Annulé</span> : null) },
      ]} />

      {/* Rapprochement */}
      {rappro && (
        <div className="card-modern p-3 mt-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div className="at-card-title" style={{ margin: 0 }}>Rapprochement de la période</div>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => telechargerRapprochementTickets({ from: range.from, to: range.to }).catch((e) => setMsg({ text: errMsg(e) }))}><FaFileExcel /> Export comptable</button>
          </div>
          <table className="at-table">
            <thead><tr><th>Rubrique</th><th className="text-end">Nombre</th><th className="text-end">HT</th><th className="text-end">TVA</th><th className="text-end">TTC</th></tr></thead>
            <tbody>
              {[["Factures", rappro.factures], ["Tickets", rappro.tickets], ["Avoirs (à déduire)", rappro.avoirs]].map(([n, b]) => (
                <tr key={n}><td>{n}</td><td className="text-end">{b.nombre}</td><td className="text-end">{tnd(b.ht)}</td><td className="text-end">{tnd(b.tva)}</td><td className="text-end">{tnd(b.ttc)}</td></tr>
              ))}
              <tr style={{ fontWeight: 800 }}><td>Ventes de la période (chaque vente une seule fois)</td><td /><td className="text-end">{tnd(rappro.ventes.ht)}</td><td className="text-end">{tnd(rappro.ventes.tva)}</td><td className="text-end">{tnd(rappro.ventes.ttc)}</td></tr>
              {[["dont tickets facturés", rappro.ticketsFactures], ["dont tickets non facturés (à comptabiliser et déclarer)", rappro.ticketsNonFactures], ["Tickets annulés / retournés", rappro.ticketsRetournes]].map(([n, b]) => (
                <tr key={n} className="at-muted"><td>{n}</td><td className="text-end">{b.nombre}</td><td className="text-end">{tnd(b.ht)}</td><td className="text-end">{tnd(b.tva)}</td><td className="text-end">{tnd(b.ttc)}</td></tr>
              ))}
              <tr className="at-muted"><td>Factures de tickets (information : non ajoutées aux ventes)</td><td className="text-end">{rappro.facturesTickets.nombre}</td><td className="text-end">{tnd(rappro.facturesTickets.ht)}</td><td className="text-end">{tnd(rappro.facturesTickets.tva)}</td><td className="text-end">{tnd(rappro.facturesTickets.ttc)}</td></tr>
            </tbody>
          </table>
          <div className="mt-2" style={{ fontSize: 13 }}>
            Contrôle : {rappro.controle.ok
              ? <span style={{ color: "#059669", fontWeight: 700 }}>✓ chaque ticket facturé a sa facture, aucune vente comptée deux fois</span>
              : <span style={{ color: "#dc2626", fontWeight: 700 }}>⚠ {rappro.controle.facturesManquantes} ticket(s) facturé(s) sans facture valide</span>}
          </div>
          <div className="at-hint mt-1" style={{ fontStyle: "normal" }}>Le nombre de factures peut varier sans modifier le chiffre d'affaires réel. Faites valider les conditions de regroupement et de délai par votre comptable.</div>
        </div>
      )}

      {/* Aperçu avant validation */}
      {apercu && (
        <FormModal show size="xl" title={`Aperçu : ${apercu.factures.length} facture(s)`} submitLabel={<><FaFileInvoice /> Valider la facturation</>} busy={busy} onClose={() => setApercu(null)} onSubmit={valider}>
          {apercu.avertissements?.map((a, i) => <div key={i} className="at-alert at-alert-warning">{a}</div>)}
          {apercu.factures.length === 0 ? <div className="at-muted">Aucune facture à créer.</div> : (
            <table className="at-table">
              <thead><tr><th>Facturé à</th><th>Tickets</th><th>Ventes</th><th className="text-end">HT</th><th className="text-end">TVA</th><th className="text-end">TTC</th></tr></thead>
              <tbody>
                {apercu.factures.map((f, i) => (
                  <tr key={i}>
                    <td><b>{f.client.nom}</b>{f.client.matriculeFiscal && <div className="at-muted" style={{ fontSize: 11 }}>MF {f.client.matriculeFiscal}</div>}</td>
                    <td style={{ fontSize: 12.5 }}>{f.tickets.map((t) => `${t.numero}${t.client && f.client.passager ? ` (${t.client})` : ""}`).join(", ")}</td>
                    <td>{dateFr(f.du)}{dateFr(f.au) !== dateFr(f.du) ? ` → ${dateFr(f.au)}` : ""}</td>
                    <td className="text-end">{tnd(f.ht)}</td><td className="text-end">{tnd(f.tva)}</td><td className="text-end"><b>{tnd(f.ttc)}</b></td>
                  </tr>
                ))}
                {apercu.total && (
                  <tr style={{ fontWeight: 800 }}><td colSpan={3}>Total</td><td className="text-end">{tnd(apercu.total.ht)}</td><td className="text-end">{tnd(apercu.total.tva)}</td><td className="text-end">{tnd(apercu.total.ttc)}</td></tr>
                )}
              </tbody>
            </table>
          )}
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Numéros définitifs dans la série des factures, date de facture = aujourd'hui, date de vente conservée. Les tickets deviennent « facturés » et ne pourront plus être repris.</div>
        </FormModal>
      )}
    </>
  );
};

export default FacturationTickets;
