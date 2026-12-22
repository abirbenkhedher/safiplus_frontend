import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaChevronDown, FaChevronRight, FaPrint, FaFileExcel, FaHandHoldingUsd, FaHistory } from "react-icons/fa";
import { errMsg } from "../../utils/atelier";
import { useAuth } from "../../context/AuthContext";
import { Tabs } from "../../components/atelier/ui";
import ActionsTitre from "../../components/commercial/ActionsTitre";
import { modeLabel, getCompteClient, exporterReleveClient } from "../../api/ventes";
import ReglementModal from "../../components/commercial/ReglementModal";
import BoutonOuvrir from "../../components/common/BoutonOuvrir";
import { AncienSoldeModal, OngletAnciensSoldes } from "../../components/commercial/AnciensSoldes";
import { clientLabel } from "../../components/commercial/calculs";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import "../../styles/atelier.css";

// ============================================================
// ✅ Cahier V1.9 §5 — Compte du client (fiche client)
// En-tête : achats, encaissements définitifs, avoirs, crédit libre (= « Reste à payer » de
// la liste), traites et chèques à encaisser, créance totale, avances, échu, prochaine
// échéance, dernier achat / règlement. Dessous : chaque document avec la part encaissée,
// couverte par une traite / un chèque, et le crédit libre ; flèche = articles ;
// double-clic = ouvrir l'original.
// ============================================================
const dt = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const jour = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
const heure = (d) => (d ? new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "");
const TYPES = { FACTURE: "Facture", TICKET: "Ticket", BL: "Bon de livraison", AVOIR: "Avoir", RETOUR: "Bon de retour", REPARATION: "Réparation", OCCASION: "Vente occasion", ANCIEN_SOLDE: "Ancien solde" };
const ETATS = [["", "Tous les documents"], ["Crédit libre", "Crédit libre"], ["En retard", "En retard"], ["Couvert par titre", "Couvert par titre"], ["Soldé", "Soldés"], ["À facturer", "BL à facturer"], ["Annulé", "Annulés"]];

// Petit tableau générique des onglets : colonnes [titre, rendu, droite?], total facultatif
const Tableau = ({ cols, rows, vide = "Aucune ligne", onOpen, total }) => (
  <div className="at-table-wrap" style={{ overflowX: "auto" }}>
    <table className="at-table">
      <thead><tr>{cols.map(([t, , d], i) => <th key={i} className={d ? "text-end" : undefined}>{t}</th>)}</tr></thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={cols.length} className="at-empty">{vide}</td></tr>}
        {rows.map((r, i) => (
          <tr key={r._id || i} onDoubleClick={onOpen ? () => onOpen(r) : undefined} style={{ cursor: onOpen ? "pointer" : undefined, opacity: r.statut === "annule" || r.statut === "Annulé" ? 0.55 : 1 }}>
            {cols.map(([, f, d], j) => <td key={j} className={d ? "text-end at-num" : undefined}>{j === 0 && onOpen && <BoutonOuvrir onClick={() => onOpen(r)} titre="Ouvrir" />}{f(r)}</td>)}
          </tr>
        ))}
      </tbody>
      {total && rows.length > 0 && <tfoot><tr style={{ fontWeight: 800, background: "var(--gray-50)" }}>{total.map((v, i) => <td key={i} className={i > 0 && v !== "" ? "text-end at-num" : undefined}>{v}</td>)}</tr></tfoot>}
    </table>
  </div>
);
const somme = (rows, k) => rows.reduce((s, r) => s + Math.round((Number(r[k]) || 0) * 1000), 0) / 1000;
const TON_TITRE = { en_portefeuille: "var(--primary)", remis_banque: "var(--primary)", a_echeance: "#b45309", echu: "var(--danger)", encaisse: "var(--success)", impaye: "var(--danger)", remplace: "var(--gray-500)", annule: "var(--gray-500)" };
const ONGLETS = [["documents", "Documents"], ["articles", "Articles achetés"], ["reglements", "Règlements"], ["libres", "Crédits libres"], ["traites", "Traites"], ["cheques", "Chèques"], ["avances", "Avances et acomptes"], ["retours", "Retours et avoirs"], ["anciens", "Anciens soldes"], ["echeances", "Échéances"], ["releve", "Relevé"]];
// §7 / §9 : relevé sur une période (même calcul que le serveur pour l'Excel)
const periodeReleve = (tout, du, au) => {
  const debut = du ? new Date(`${du}T00:00:00`) : null;
  const fin = au ? new Date(`${au}T23:59:59.999`) : null;
  const zero = { libre: 0, titres: 0, creance: 0 };
  const avant = debut ? tout.filter((e) => new Date(e.date) < debut) : [];
  const rows = tout.filter((e) => (!debut || new Date(e.date) >= debut) && (!fin || new Date(e.date) <= fin));
  const anterieur = avant[avant.length - 1] || zero;
  return { rows, anterieur, final: rows[rows.length - 1] || anterieur, actuel: tout[tout.length - 1] || zero };
};
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

/** Relevé imprimable (ou « Enregistrer en PDF ») : uniquement les opérations de ce client. */
const imprimerReleve = ({ client, compte, p, du, au, echeances, portee }) => {
  const w = window.open("", "_blank");
  if (!w) return;
  const solde = (l, s) => `<tr class="s"><td colspan="3">${esc(l)}</td><td class="r">${dt(s.libre)}</td><td class="r">${dt(s.titres)}</td><td class="r">${dt(s.creance)}</td></tr>`;
  const lignes = p.rows.map((e) => `<tr><td>${jour(e.date)}</td><td>${esc(e.operation)}</td><td>${esc(e.boutique)}</td><td class="r">${dt(e.libre)}</td><td class="r">${dt(e.titres)}</td><td class="r">${dt(e.creance)}</td></tr>`).join("");
  const ech = (echeances || []).map((e) => `<tr><td>${e.date ? jour(e.date) : "Sans échéance"}</td><td>${esc(e.type)}</td><td>${esc(e.numero)}</td><td>${esc((e.documents || []).join(", "))}</td><td class="r">${dt(e.montant)}</td><td>${esc(e.statut)}</td></tr>`).join("");
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>Relevé ${esc(client?.nom || "")}</title>
<style>@page{size:A4;margin:12mm}body{font-family:Arial,sans-serif;font-size:11px}table{width:100%;border-collapse:collapse;margin-bottom:12px}th,td{border:1px solid #bbb;padding:4px 5px}th{background:#f1f1f1;text-align:left}.r{text-align:right;white-space:nowrap}.s td{font-weight:bold;background:#fafafa}.k{display:flex;gap:18px;flex-wrap:wrap;margin:8px 0 12px}.k b{font-size:13px}</style></head><body>
<h2 style="margin:0 0 4px">Relevé de compte client</h2>
<p style="margin:0 0 6px"><b>${esc(client?.nom || "")}</b>${client?.code ? ` (${esc(client.code)})` : ""}${client?.phone ? ` · ${esc(client.phone)}` : ""}<br/>Période : ${du ? jour(du) : "début"} → ${au ? jour(au) : "aujourd'hui"}${portee ? ` · ${esc(portee)}` : ""} · édité le ${new Date().toLocaleDateString("fr-FR")}</p>
<div class="k"><span>Reste à payer<br/><b>${dt(compte.creditLibre)} DT</b></span><span>Traites à encaisser<br/><b>${dt(compte.traites)}</b></span><span>Chèques à encaisser<br/><b>${dt(compte.cheques)}</b></span><span>Créance totale<br/><b>${dt(compte.creanceTotale)}</b></span><span>Échu<br/><b>${dt(compte.echu)}</b></span><span>Avance<br/><b>${dt(compte.avance)}</b></span></div>
<table><thead><tr><th>Date</th><th>Opération</th><th>Boutique</th><th class="r">Crédit libre</th><th class="r">Titres</th><th class="r">Créance</th></tr></thead><tbody>
${du ? solde("Solde antérieur", p.anterieur) : ""}${lignes}${solde(du || au ? "Solde final de la période" : "Solde final", p.final)}${du || au ? solde("Solde actuel", p.actuel) : ""}</tbody></table>
${ech ? `<h3 style="margin:6px 0">Échéances à venir</h3><table><thead><tr><th>Échéance</th><th>Type</th><th>N°</th><th>Documents</th><th class="r">Montant</th><th>Statut</th></tr></thead><tbody>${ech}</tbody></table>` : ""}
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
};

const Case = ({ label, value, tone, hint }) => (
  <div className="card-modern" style={{ padding: "10px 12px", minWidth: 0 }}>
    <div style={{ fontSize: 11, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
    <div style={{ fontSize: 15.5, fontWeight: 800, color: tone || "var(--gray-900)" }}>{value}</div>
    {hint && <div style={{ fontSize: 11, color: "var(--gray-500)" }}>{hint}</div>}
  </div>
);

const CompteClient = ({ clientId, client = null, version = 0, onChange }) => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [ouverts, setOuverts] = useState(() => new Set());
  const [etat, setEtat] = useState("");
  const [nb, setNb] = useState(20);
  const [onglet, setOnglet] = useState("documents");
  const [maj, setMaj] = useState(0);
  const [note, setNote] = useState(null);
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [boutique, setBoutique] = useState(""); // §8 : "" boutique connectée, id, "toutes"
  const [reglement, setReglement] = useState(null);
  const [ancien, setAncien] = useState(false); // §14 : saisie d'une ancienne créance
  const { hasPermission } = useAuth();
  const canPay = hasPermission("reglements");

  useEffect(() => {
    let actif = true;
    getCompteClient(clientId, boutique ? { boutique } : {})
      .then((r) => { if (actif) setData(r.data.data); })
      .catch((e) => { if (actif) setErreur(errMsg(e)); });
    return () => { actif = false; };
  }, [clientId, version, maj, boutique]);

  const documents = useMemo(() => (data?.documents || []).filter((d) => !etat || d.statut === etat || (etat === "Annulé" && d.statut === "Annulé")), [data, etat]);
  if (erreur) return <div className="at-alert at-alert-danger mb-3">{erreur}</div>;
  if (!data) return null;
  const c = data.compte;
  const titres = (c.traites || 0) + (c.cheques || 0);
  const basculer = (id) => setOuverts((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const reglementsVisibles = data.reglements || [];
  const actions = (r) => canPay && r.titre && (
    <ActionsTitre titre={r} onDone={(t) => { setNote({ ok: true, text: t }); setMaj((v) => v + 1); }} onError={(t) => setNote({ ok: false, text: t })} />
  );
  const etatTitre = (r) => <span style={{ fontWeight: 700, color: TON_TITRE[r.statutTitre] }}>{r.libelleStatut}</span>;
  const colsReglement = [
    ["Date", (r) => jour(r.date)], ["N°", (r) => <b>{r.numero}</b>], ["Sens", (r) => (r.sens === "REMBOURSEMENT" ? "Remboursement" : "Encaissement")],
    ["Mode", (r) => `${modeLabel(r.mode)}${r.reference ? ` n° ${r.reference}` : ""}`], ["Montant", (r) => dt(r.montant), 1],
    ["Documents", (r) => r.documents.join(", ") || (r.avance > 0 ? "Avance" : "—")], ["Encaissé à", (r) => r.boutique || "—"], ["Vente à", (r) => (r.boutiquesVente || []).join(", ") || "—"], ["Par", (r) => r.par || "—"],
    ["Statut", (r) => (r.titre ? etatTitre(r) : r.libelleStatut)], ["", actions],
  ];
  const colsTitre = [
    ["N°", (r) => <b>{r.reference || r.numero}</b>], ["Banque", (r) => r.banque || "—"], ["Émission", (r) => jour(r.dateEmission || r.date)], ["Échéance", (r) => jour(r.dateEcheance)],
    ["Montant", (r) => dt(r.montant), 1], ["Documents", (r) => r.documents.join(", ") || "—"],
    ["Remise banque", (r) => (r.dateRemise ? `${jour(r.dateRemise)}${r.compteBancaire ? ` · ${r.compteBancaire}` : ""}` : "—")],
    ["Encaissé le", (r) => jour(r.dateEncaissement)],
    ["Statut", (r) => <>{etatTitre(r)}{r.motifRejet && <div className="small text-muted">{r.motifRejet}</div>}{r.remplacePar && <div className="small text-muted">Remplacé par {r.remplacePar}</div>}{r.remplace && <div className="small text-muted">Remplace {r.remplace}</div>}</>],
    ["Par", (r) => r.par || "—"], ["", actions],
  ];
  const nomPortee = boutique === "toutes" ? "Toutes les boutiques" : (data.parBoutique?.lignes.find((b) => b.boutique === boutique)?.nom || "");
  const imprimer = () => imprimerReleve({ client, compte: c, p: periodeReleve(data.releve || [], du, au), du, au, echeances: data.echeances, portee: nomPortee });
  const excel = () => {
    const params = { ...(du ? { du } : {}), ...(au ? { au } : {}), ...(boutique ? { boutique } : {}) };
    exporterReleveClient(clientId, params, `releve-${client?.code || client?.nom || "client"}`).catch((e) => setNote({ ok: false, text: errMsg(e) }));
  };
  const ouvrir = (d) => {
    if (d.source === "DocumentVente") navigate(`/ventes?doc=${d._id}`);
    else if (d.source === "Reparation") navigate(`/reparations/${d._id}`);
    else if (d.source === "VenteOccasion") navigate("/ventes-occasion");
    else if (d.source === "AncienSolde") setOnglet("anciens");
  };
  const fait = (ok, text) => { setNote({ ok, text }); if (ok) { setMaj((v) => v + 1); onChange?.(); } };

  return (
    <div className="card-modern mb-3" style={{ padding: 16 }}>
      <div className="d-flex flex-wrap align-items-baseline gap-2 mb-2">
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>Compte du client</h2>
        <span className="text-muted small">Reste à payer = crédit libre (traites et chèques reçus déduits)</span>
      </div>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        {data.parBoutique && (
          <select className="form-control-modern" style={{ maxWidth: 240, height: 36 }} value={boutique} onChange={(e) => setBoutique(e.target.value)} aria-label="Boutique consultée">
            <option value="">Boutique connectée</option>
            {data.parBoutique.lignes.map((b) => <option key={b.boutique} value={b.boutique}>{b.nom}</option>)}
            <option value="toutes">Toutes les boutiques</option>
          </select>
        )}
        {canPay && (
          <>
            <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => { if (!blockInGlobalView()) setReglement({ remboursement: false }); }}><FaHandHoldingUsd /> Encaisser / avance</button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setAncien(true)} title="Créance d'avant SAFITECK ou sans facture : sans vente, stock ni chiffre d'affaires"><FaHistory /> Ancien solde</button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setOnglet("traites"); }}>Traites</button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setOnglet("cheques"); }}>Chèques</button>
          </>
        )}
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimer} title="Imprimer, ou choisir « Enregistrer en PDF » dans la fenêtre d'impression"><FaPrint /> Relevé PDF / imprimer</button>
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={excel}><FaFileExcel /> Relevé Excel</button>
        {(du || au) && <span className="text-muted small">Période du relevé : {du ? jour(du) : "début"} → {au ? jour(au) : "aujourd'hui"}</span>}
      </div>
      {data.parBoutique && (
        <div className="at-table-wrap mb-3" style={{ overflowX: "auto" }}>
          <table className="at-table">
            <thead><tr><th>Boutique (de la vente)</th><th className="text-end">Crédit libre</th><th className="text-end">Traites</th><th className="text-end">Chèques</th><th className="text-end">Créance totale</th><th className="text-end">Échu</th><th className="text-end">Avance</th></tr></thead>
            <tbody>
              {data.parBoutique.lignes.map((b) => (
                <tr key={b.boutique} onClick={() => setBoutique(b.boutique)} style={{ cursor: "pointer", fontWeight: boutique === b.boutique ? 800 : undefined }} title="Voir le compte dans cette boutique">
                  <td>{b.nom}</td><td className="text-end at-num">{dt(b.creditLibre)}</td><td className="text-end at-num">{dt(b.traites)}</td><td className="text-end at-num">{dt(b.cheques)}</td><td className="text-end at-num">{dt(b.creanceTotale)}</td><td className="text-end at-num">{dt(b.echu)}</td><td className="text-end at-num">{dt(b.avance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr onClick={() => setBoutique("toutes")} style={{ cursor: "pointer", fontWeight: 800, background: "var(--gray-50)" }} title="Voir le compte de toutes les boutiques">
                <td>Total</td>{["creditLibre", "traites", "cheques", "creanceTotale", "echu", "avance"].map((k) => <td key={k} className="text-end at-num">{dt(data.parBoutique.total[k])}</td>)}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginBottom: 14 }}>
        <Case label="Reste à payer" value={`${dt(c.creditLibre)} DT`} tone={c.creditLibre > 0 ? "var(--danger)" : "var(--success)"} hint="Crédit libre" />
        <Case label="Traites à encaisser" value={dt(c.traites)} tone={c.traites > 0 ? "var(--primary)" : undefined} />
        <Case label="Chèques à encaisser" value={dt(c.cheques)} tone={c.cheques > 0 ? "var(--primary)" : undefined} />
        <Case label="Créance totale" value={dt(c.creanceTotale)} hint={titres > 0 ? "Crédit libre + titres" : undefined} />
        <Case label="Montant échu" value={dt(c.echu)} tone={c.echu > 0 ? "var(--danger)" : undefined} />
        <Case label="Prochaine échéance" value={jour(c.prochaineEcheance)} />
        <Case label="Achats" value={dt(c.achats)} />
        <Case label="Encaissements définitifs" value={dt(c.encaisse)} tone="var(--success)" />
        <Case label="Avoirs imputés" value={dt(c.avoirs)} />
        <Case label="Avances disponibles" value={dt(c.avance)} tone={c.avance > 0 ? "var(--success)" : undefined} />
        <Case label="Dernier achat" value={jour(c.dernierAchat)} />
        <Case label="Dernier règlement" value={jour(c.dernierReglement)} />
      </div>
      {c.creditLibre === 0 && titres > 0 && (
        <div className="at-hint mb-2">Rien à réclamer pour l'instant, mais {dt(titres)} DT de traites / chèques attendent leur encaissement.</div>
      )}

            <Tabs tabs={ONGLETS} value={onglet} onChange={setOnglet} />
      {note && <div className={`at-alert ${note.ok ? "at-alert-success" : "at-alert-danger"} mb-2`} style={{ marginTop: 8 }}>{note.text}</div>}
      <div style={{ height: 10 }} />
      {onglet === "documents" && (<>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <b style={{ fontSize: 14 }}>Documents</b>
        <select className="form-control-modern" style={{ maxWidth: 220, height: 36 }} value={etat} onChange={(e) => setEtat(e.target.value)}>
          {ETATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="text-muted small">Double-clic : ouvrir le document</span>
      </div>
      <div className="at-table-wrap" style={{ overflowX: "auto" }}>
        <table className="at-table">
          <thead>
            <tr>
              <th /><th>Date</th><th>Document</th><th>Boutique</th><th>Vendeur</th><th>Caissier</th>
              <th className="text-end">Total</th><th className="text-end">Encaissé</th><th className="text-end">Traites</th><th className="text-end">Chèques</th>
              <th className="text-end">Avoirs</th><th className="text-end">Crédit libre</th><th>Échéance</th><th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {documents.length === 0 && <tr><td colSpan={14} className="at-empty">Aucun document</td></tr>}
            {documents.slice(0, nb).map((d) => {
              const ouvert = ouverts.has(String(d._id));
              return (
                <Fragment key={d._id}>
                  <tr onDoubleClick={() => ouvrir(d)} style={{ cursor: "pointer", opacity: d.statut === "Annulé" ? 0.55 : 1 }} title="Double-clic : ouvrir le document">
                    <td style={{ width: 28, whiteSpace: "nowrap" }}>
                      <BoutonOuvrir onClick={() => ouvrir(d)} titre="Ouvrir le document" />
                      {d.lignes?.length > 0 && (
                        <button type="button" className="at-icon-btn" onClick={() => basculer(String(d._id))} aria-label={ouvert ? "Masquer les articles" : "Voir les articles"}>
                          {ouvert ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />}
                        </button>
                      )}
                    </td>
                    <td>{jour(d.date)} <span className="text-muted small">{heure(d.date)}</span></td>
                    <td><b>{d.numero || "—"}</b> <span className="text-muted small">{d.libelleType || TYPES[d.type] || d.type}</span>{d.motif && <div className="small text-muted">{d.motif}</div>}</td>
                    <td>{d.boutique || "—"}</td><td>{d.vendeur || "—"}</td><td>{d.caissier || "—"}</td>
                    <td className="text-end at-num">{dt(d.total)}</td>
                    <td className="text-end at-num">{dt(d.encaisse)}</td>
                    <td className="text-end at-num">{d.traites ? <b style={{ color: "var(--primary)" }}>{dt(d.traites)}</b> : "—"}</td>
                    <td className="text-end at-num">{d.cheques ? <b style={{ color: "var(--primary)" }}>{dt(d.cheques)}</b> : "—"}</td>
                    <td className="text-end at-num">{d.avoirs ? dt(d.avoirs) : "—"}</td>
                    <td className="text-end at-num"><b style={{ color: d.creditLibre > 0 ? "var(--danger)" : undefined }}>{dt(d.creditLibre)}</b></td>
                    <td>{jour(d.echeance)}</td>
                    <td><span className="small">{d.statut}</span></td>
                  </tr>
                  {ouvert && (
                    <tr>
                      <td />
                      <td colSpan={13} style={{ background: "var(--gray-50)" }}>
                        <table className="at-table" style={{ margin: 0 }}>
                          <thead><tr><th>Référence</th><th>Désignation</th><th className="text-end">Qté</th><th className="text-end">Prix unitaire</th><th className="text-end">Remise</th><th className="text-end">Total</th></tr></thead>
                          <tbody>
                            {d.lignes.map((l, i) => (
                              <tr key={i}><td>{l.reference || "—"}</td><td>{l.designation}</td><td className="text-end at-num">{l.quantite}</td><td className="text-end at-num">{dt(l.prixUnitaire)}</td><td className="text-end at-num">{l.remise || "—"}</td><td className="text-end at-num">{dt(l.total)}</td></tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          {documents.length > 0 && (
            <tfoot>
              <tr style={{ fontWeight: 800, background: "var(--gray-50)" }}>
                <td /><td colSpan={5}>Total ({documents.length} document{documents.length > 1 ? "s" : ""})</td>
                {["total", "encaisse", "traites", "cheques", "avoirs", "creditLibre"].map((k) => (
                  <td key={k} className="text-end at-num">{dt(documents.filter((d) => d.statut !== "Annulé" && d.type !== "BL").reduce((s, d) => s + Math.round((Number(d[k]) || 0) * 1000), 0) / 1000)}</td>
                ))}
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {documents.length > nb && (
        <div className="text-center mt-2">
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setNb(nb + 50)}>Afficher 50 de plus ({documents.length - nb} restant{documents.length - nb > 1 ? "s" : ""})</button>
        </div>
      )}
      </>)}
      {onglet === "articles" && (
        <Tableau
          rows={data.articles || []} vide="Aucun article acheté"
          cols={[["Référence", (a) => a.reference || "—"], ["Désignation", (a) => a.designation], ["Qté", (a) => a.quantite, 1], ["Total", (a) => dt(a.total), 1], ["Documents", (a) => a.documents, 1], ["Dernier achat", (a) => jour(a.dernier)]]}
          total={["Total", "", somme(data.articles || [], "quantite"), dt(somme(data.articles || [], "total")), "", ""]}
        />
      )}
      {onglet === "reglements" && (
        <Tableau
          rows={reglementsVisibles} vide="Aucun règlement"
          cols={colsReglement}
          total={["Total valide", "", "", "", dt(somme(reglementsVisibles.filter((r) => r.statut === "valide" && r.sens !== "REMBOURSEMENT"), "montant")), "", "", "", "", "", ""]}
        />
      )}
      {(onglet === "traites" || onglet === "cheques") && (() => {
        const rows = reglementsVisibles.filter((r) => r.titre && r.mode === (onglet === "traites" ? "TRAITE" : "CHEQUE"));
        return (
          <Tableau
            rows={rows} vide={onglet === "traites" ? "Aucune traite" : "Aucun chèque"}
            cols={colsTitre}
            total={["Total en attente", "", "", "", dt(somme(rows.filter((r) => ["en_portefeuille", "remis_banque", "a_echeance", "echu"].includes(r.statutTitre)), "montant")), "", "", "", "", "", ""]}
          />
        );
      })()}
      {onglet === "libres" && (() => {
        const rows = (data.documents || []).filter((d) => d.creditLibre > 0 && d.statut !== "Annulé");
        return (
          <Tableau
            rows={rows} vide="Aucun crédit libre : rien à réclamer" onOpen={ouvrir}
            cols={[["Date", (d) => jour(d.date)], ["Document", (d) => <><b>{d.numero}</b> <span className="text-muted small">{TYPES[d.type] || d.type}</span></>], ["Boutique", (d) => d.boutique || "—"], ["Total", (d) => dt(d.total), 1], ["Encaissé", (d) => dt(d.encaisse), 1], ["Crédit libre", (d) => <b style={{ color: "var(--danger)" }}>{dt(d.creditLibre)}</b>, 1], ["Échéance", (d) => jour(d.echeance)], ["Statut", (d) => d.statut]]}
            total={["Total", "", "", dt(somme(rows, "total")), dt(somme(rows, "encaisse")), dt(somme(rows, "creditLibre")), "", ""]}
          />
        );
      })()}
      {onglet === "avances" && (() => {
        const rows = reglementsVisibles.filter((r) => r.avance > 0);
        return (
          <>
            <div className="at-hint mb-2">Avance disponible du client : <b>{dt(c.avance)} DT</b> (paiements reçus non encore affectés à un document). Les acomptes de réparation apparaissent dans le relevé.</div>
            <Tableau
              rows={rows} vide="Aucune avance"
              cols={[["Date", (r) => jour(r.date)], ["N°", (r) => <b>{r.numero}</b>], ["Mode", (r) => modeLabel(r.mode)], ["Montant reçu", (r) => dt(r.montant), 1], ["Non affecté", (r) => <b style={{ color: "var(--success)" }}>{dt(r.avance)}</b>, 1], ["Boutique", (r) => r.boutique || "—"], ["Par", (r) => r.par || "—"]]}
              total={["Total", "", "", dt(somme(rows, "montant")), dt(somme(rows, "avance")), "", ""]}
            />
          </>
        );
      })()}
      {onglet === "retours" && (() => {
        const rows = (data.documents || []).filter((d) => d.type === "AVOIR" || d.type === "RETOUR");
        return (
          <Tableau
            rows={rows} vide="Aucun retour ni avoir" onOpen={ouvrir}
            cols={[["Date", (d) => jour(d.date)], ["Document", (d) => <><b>{d.numero}</b> <span className="text-muted small">{TYPES[d.type] || d.type}</span></>], ["Boutique", (d) => d.boutique || "—"], ["Vendeur", (d) => d.vendeur || "—"], ["Montant", (d) => dt(d.total), 1], ["Statut", (d) => d.statut]]}
            total={["Total", "", "", "", dt(somme(rows.filter((d) => d.statut !== "Annulé"), "total")), ""]}
          />
        );
      })()}
      {onglet === "anciens" && (
        <OngletAnciensSoldes
          tiers="client" tiersId={clientId} rows={data.anciensSoldes || []} canPay={canPay}
          onRegler={(a) => { if (!blockInGlobalView()) setReglement({ remboursement: false, ancienSolde: a }); }}
          onDone={(t) => fait(true, t)} onError={(t) => fait(false, t)}
        />
      )}
      {onglet === "echeances" && (
        <Tableau
          rows={data.echeances || []} vide="Aucune échéance en cours"
          cols={[["Échéance", (e) => <span style={{ color: e.date && new Date(e.date) < new Date(new Date().toDateString()) ? "var(--danger)" : undefined }}>{jour(e.date)}</span>], ["Type", (e) => e.type], ["N°", (e) => <b>{e.numero || "—"}</b>], ["Documents", (e) => (e.documents || []).join(", ") || "—"], ["Montant", (e) => dt(e.montant), 1], ["Statut", (e) => e.statut]]}
          total={["Total", "", "", "", dt(somme(data.echeances || [], "montant")), ""]}
        />
      )}
      {onglet === "releve" && (() => {
        const { rows, anterieur, final, actuel } = periodeReleve(data.releve || [], du, au);
        const debut = !!du;
        const ligneSolde = (l, s) => <span>{l} : crédit libre <b>{dt(s.libre)}</b> · titres <b>{dt(s.titres)}</b> · créance <b>{dt(s.creance)}</b></span>;
        return (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <span className="small">Du</span><input type="date" className="form-control-modern" style={{ maxWidth: 160, height: 36 }} value={du} onChange={(e) => setDu(e.target.value)} />
              <span className="small">au</span><input type="date" className="form-control-modern" style={{ maxWidth: 160, height: 36 }} value={au} onChange={(e) => setAu(e.target.value)} />
              {(du || au) && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setDu(""); setAu(""); }}>Effacer</button>}
            </div>
            <div className="at-hint mb-2" style={{ display: "grid", gap: 2 }}>
              {debut && ligneSolde("Solde antérieur", anterieur)}
              {ligneSolde(du || au ? "Solde final de la période" : "Solde final", final)}
              {(du || au) && ligneSolde("Solde actuel", actuel)}
            </div>
            <Tableau
              rows={rows} vide="Aucune opération sur la période"
              cols={[["Date", (e) => <>{jour(e.date)} <span className="text-muted small">{heure(e.date)}</span></>], ["Opération", (e) => e.operation], ["Boutique", (e) => e.boutique || "—"], ["Par", (e) => e.par || "—"], ["Crédit libre", (e) => dt(e.libre), 1], ["Titres en attente", (e) => dt(e.titres), 1], ["Créance totale", (e) => <b>{dt(e.creance)}</b>, 1]]}
            />
          </>
        );
      })()}
      {reglement && (
        <ReglementModal
          client={{ id: clientId, label: client ? clientLabel(client) : "" }}
          remboursement={reglement.remboursement}
          ancienSolde={reglement.ancienSolde || null}
          onClose={() => setReglement(null)}
          onSaved={(r) => { setReglement(null); setNote({ ok: true, text: `Règlement ${r.numero} enregistré` }); setMaj((v) => v + 1); onChange?.(); }}
        />
      )}
      {ancien && (
        <AncienSoldeModal
          tiers="client" tiersId={clientId} nom={client ? clientLabel(client) : ""}
          boutiques={data.parBoutique?.lignes || null}
          boutiqueParDefaut={boutique && boutique !== "toutes" ? boutique : (data.portee?.courante !== "toutes" ? data.portee?.courante || "" : "")}
          onClose={() => setAncien(false)}
          onSaved={(a) => { setAncien(false); setOnglet("anciens"); fait(true, `${a.numero} enregistré : ${dt(a.montant)} DT`); }}
        />
      )}
    </div>
  );
};

export default CompteClient;
