import { useEffect, useState } from "react";
import { FaTrash, FaEye, FaArrowLeft, FaFilePdf, FaPlus, FaTimes, FaUserEdit, FaExternalLinkAlt } from "react-icons/fa";
import { getCopie, supprimerCopie, modifierCopie, getACopier } from "../../api/copiesInternes";
import { modeLabel, getDocument } from "../../api/ventes";
import { ClientPicker } from "./commun";
import { useAuth } from "../../context/AuthContext";
import { FormModal, Alert, Table } from "../atelier/ui";
import { tnd, dateFr, errMsg } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import { calcLigne, montantEnLettres, remiseLabel } from "./calculs";

const TYPES = { FACTURE: "Facture", FACTURE_TICKETS: "Facture de tickets", TICKET: "Ticket", BL: "Bon de livraison" };
const m3 = (v) => Number(v || 0).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

// ✅ Aperçu A4 : même mise en page que l'impression d'une vraie facture (imprimer.js),
//    affiché DANS la page (pas de nouvelle fenêtre) → Ctrl+P reste une page vide.
const A4 = {
  feuille: { background: "#fff", color: "#111", maxWidth: 794, minHeight: 1000, margin: "0 auto", padding: "40px 44px", boxShadow: "0 2px 14px rgba(0,0,0,.18)", fontFamily: "Arial, Helvetica, sans-serif", fontSize: 11.5, lineHeight: 1.35 },
  table: { width: "100%", borderCollapse: "collapse" },
  th: { border: "1px solid #bbb", padding: "5px 6px", background: "#f1f1f1", fontWeight: "bold", textAlign: "left", color: "#111" },
  td: { border: "1px solid #bbb", padding: "5px 6px", verticalAlign: "top", color: "#111" },
  box: { border: "1px solid #999", borderRadius: 4, padding: "8px 10px" },
};
const r = { textAlign: "right", whiteSpace: "nowrap" };
const FeuilleA4 = ({ doc, pdf = false }) => {
  const v = doc.vendeurSnapshot || {};
  const c = doc.clientSnapshot || {};
  const tels = [v.telephone, v.telephone2].filter((x) => String(x || "").trim());
  const ttc = doc.prixSaisis === "TTC";
  return (
    <div style={pdf ? { ...A4.feuille, maxWidth: "none", minHeight: 0, padding: 0, boxShadow: "none" } : A4.feuille}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 20, marginBottom: 18 }}>
          <div>
            <b style={{ fontSize: 15 }}>{v.raisonSociale || v.boutique || ""}</b><br />
            {v.adresse && <>{v.adresse}<br /></>}
            {tels.map((t) => <span key={t}>{t}<br /></span>)}
            {v.email && <>{v.email}<br /></>}
            {v.matriculeFiscal && <>MF : {v.matriculeFiscal}<br /></>}
            {v.registreCommerce && <>RC : {v.registreCommerce}</>}
          </div>
          <div style={{ textAlign: "right" }}>
            <h1 style={{ margin: "0 0 6px", fontSize: 22, letterSpacing: 1, color: "#111", fontWeight: "bold" }}>FACTURE</h1>
            <div>N° <b>{doc.numero}</b></div>
            <div>Date : {dateFr(doc.date)}</div>
            {doc.dateEcheance && <div>Échéance : {dateFr(doc.dateEcheance)}</div>}
          </div>
        </div>
        <div style={{ ...A4.box, width: "48%", marginLeft: "auto", marginBottom: 16 }}>
          <b>Client :</b> {c.nom}{c.code ? ` (${c.code})` : ""}<br />
          {c.adresse && <>{c.adresse}<br /></>}
          {c.phone && <>Tél : {c.phone}<br /></>}
          {c.matriculeFiscal && <>MF : {c.matriculeFiscal}</>}
        </div>
        <table style={A4.table}>
          <thead><tr>
            <th style={A4.th}>Réf.</th><th style={A4.th}>Désignation</th><th style={{ ...A4.th, ...r }}>Qté</th><th style={{ ...A4.th, ...r }}>PU {ttc ? "TTC" : "HT"}</th>
            <th style={{ ...A4.th, ...r }}>Remise</th><th style={{ ...A4.th, ...r }}>TVA</th><th style={{ ...A4.th, ...r }}>Total HT</th><th style={{ ...A4.th, ...r }}>Total TTC</th>
          </tr></thead>
          <tbody>
            {(doc.lignes || []).map((l, i) => {
              const x = calcLigne(l, doc.prixSaisis);
              return (
                <tr key={i}>
                  <td style={A4.td}>{l.reference}</td><td style={A4.td}>{l.designation}</td><td style={{ ...A4.td, ...r }}>{l.quantite}</td>
                  <td style={{ ...A4.td, ...r }}>{m3(l.prixUnitaire)}</td><td style={{ ...A4.td, ...r }}>{remiseLabel(l)}</td><td style={{ ...A4.td, ...r }}>{l.tauxTVA} %</td>
                  <td style={{ ...A4.td, ...r }}>{m3(x.ht)}</td><td style={{ ...A4.td, ...r }}>{m3(x.ttc)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, marginTop: 14, alignItems: "flex-start" }}>
          <table style={{ ...A4.table, width: "45%" }}>
            <thead><tr><th style={A4.th}>Taux TVA</th><th style={{ ...A4.th, ...r }}>Base HT</th><th style={{ ...A4.th, ...r }}>Montant TVA</th></tr></thead>
            <tbody>{(doc.tvaParTaux || []).map((x) => <tr key={x.taux}><td style={A4.td}>{x.taux} %</td><td style={{ ...A4.td, ...r }}>{m3(x.base)}</td><td style={{ ...A4.td, ...r }}>{m3(x.montant)}</td></tr>)}</tbody>
          </table>
          <table style={{ ...A4.table, width: "42%" }}>
            <tbody>
              {Number(doc.remiseGlobaleMontant) > 0 && (
                <>
                  <tr><td style={{ ...A4.td, fontWeight: "bold" }}>Total avant remise {ttc ? "TTC" : "HT"}</td><td style={{ ...A4.td, ...r }}>{m3(doc.totalAvantRemise)}</td></tr>
                  <tr><td style={{ ...A4.td, fontWeight: "bold" }}>Remise globale{doc.remiseGlobaleType === "pct" ? ` (${doc.remiseGlobaleValeur} %)` : ""}</td><td style={{ ...A4.td, ...r }}>− {m3(doc.remiseGlobaleMontant)}</td></tr>
                </>
              )}
              <tr><td style={{ ...A4.td, fontWeight: "bold" }}>Total HT</td><td style={{ ...A4.td, ...r }}>{m3(doc.totalHT)}</td></tr>
              <tr><td style={{ ...A4.td, fontWeight: "bold" }}>Total TVA</td><td style={{ ...A4.td, ...r }}>{m3(doc.totalTVA)}</td></tr>
              {Number(doc.timbreFiscal) > 0 && <tr><td style={{ ...A4.td, fontWeight: "bold" }}>Timbre fiscal</td><td style={{ ...A4.td, ...r }}>{m3(doc.timbreFiscal)}</td></tr>}
              <tr><td style={{ ...A4.td, fontWeight: "bold", fontSize: 14, background: "#f1f1f1" }}>Net à payer TTC</td><td style={{ ...A4.td, ...r, fontSize: 14, fontWeight: "bold", background: "#f1f1f1" }}>{m3(doc.netAPayer)} TND</td></tr>
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 14, fontStyle: "italic" }}>Arrêtée la présente facture à la somme de : <b>{montantEnLettres(doc.netAPayer)}</b>.</div>
        {doc.modePaiement && <div style={{ marginTop: 10 }}>Mode de paiement : <b>{modeLabel(doc.modePaiement)}</b>{doc.modePaiement === "TRAITE" && doc.dateEcheance ? ` — échéance ${dateFr(doc.dateEcheance)}` : ""}</div>}
        {doc.observation && <div style={{ marginTop: 10 }}>{doc.observation}</div>}
        {v.rib && <div style={{ marginTop: 10 }}>RIB : {v.rib}</div>}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 36 }}>
          <div style={{ width: "40%", textAlign: "center", borderTop: "1px dashed #999", paddingTop: 6 }}>Cachet et signature</div>
          <div style={{ width: "40%", textAlign: "center", borderTop: "1px dashed #999", paddingTop: 6 }}>Client</div>
        </div>
        {v.piedPage && <div style={{ marginTop: 28, borderTop: "1px solid #ccc", paddingTop: 6, fontSize: 10, color: "#444", textAlign: "center" }}>{v.piedPage}</div>}
    </div>
  );
};
const ApercuA4 = ({ doc }) => (
  <div style={{ background: "#e5e7eb", padding: 16, borderRadius: 8, overflowX: "auto" }}><FeuilleA4 doc={doc} /></div>
);

/** ✅ PDF de la copie (administrateur) : fichier « Copie interne FA-….pdf », même mise en page que
 *  l'aperçu, avec la mention « Copie interne — document sans valeur de facture » en bas de CHAQUE page
 *  (position fixe à l'impression). Jamais sans cette mention. */
const MENTION_COPIE = "Copie interne — document sans valeur de facture";
/** Écrit une ou plusieurs copies (une par page A4) dans la fenêtre w, puis lance « Enregistrer en PDF ». */
const ecrirePdf = async (w, docs, titreBrut) => {
  const { renderToStaticMarkup } = await import("react-dom/server");
  const corps = docs.map((d, i) => `<div class="${i < docs.length - 1 ? "page" : ""}">${renderToStaticMarkup(<FeuilleA4 doc={d} pdf />)}</div>`).join("");
  const titre = String(titreBrut).replace(/[<>&"]/g, "");
  w.document.open();
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>${titre}</title>
<style>
  @page { size: A4; margin: 14mm 14mm 18mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding-bottom: 24px; }
  .mention { position: fixed; left: 0; right: 0; bottom: 0; text-align: center; font: 9px Arial, Helvetica, sans-serif; color: #777; }
  .page { break-after: page; page-break-after: always; }
</style></head><body>${corps}<div class="mention">${MENTION_COPIE}</div>
<script>window.onload = function () { window.print(); };</script>
</body></html>`);
  w.document.close();
};
const enregistrerPdf = async (doc) => {
  const w = window.open("", "_blank"); // ouverte tout de suite (sinon bloquée par le navigateur)
  if (!w) return false;
  await ecrirePdf(w, [doc], `Copie interne ${doc.numero}`);
  return true;
};

/** ✅ Plusieurs copies cochées → un seul PDF (une copie par page, mention en bas de chaque page). Admin seulement.
 *  Renvoie false si le navigateur bloque la fenêtre ; lève une erreur si une copie ne se charge pas. */
// eslint-disable-next-line react-refresh/only-export-components
export const enregistrerPdfCopies = async (ids) => {
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write("<p style=\"font:14px Arial;padding:20px\">Préparation du PDF…</p>");
  try {
    const docs = [];
    for (let i = 0; i < ids.length; i += 5) {
      const lot = await Promise.all(ids.slice(i, i + 5).map((x) => getCopie(x).then((r) => r.data.data)));
      docs.push(...lot);
    }
    docs.sort((a, b) => new Date(a.date) - new Date(b.date) || String(a.numero).localeCompare(String(b.numero)));
    const titre = docs.length === 1 ? `Copie interne ${docs[0].numero}` : `Copies internes ${docs[0].numero} à ${docs[docs.length - 1].numero}`;
    await ecrirePdf(w, docs, titre);
  } catch (e) { w.close(); throw e; }
  return true;
};

// ============================================================
// ✅ Détail d'une copie interne : même présentation qu'une facture, à l'écran
//   (Ctrl+P sur la page imprime une page vide : classe « ecran-seulement », cf. styles/design-system.css).
//   Administrateur : lien vers la vraie vente, suppression, et « Enregistrer en PDF » TOUJOURS avec la
//   mention « Copie interne — document sans valeur de facture » en bas de page (décision utilisateur 2026-12-22).
//   Employé : écran seulement, ni PDF ni impression.
// ============================================================
/** ✅ Vraie vente ouverte depuis les copies internes (administrateur) : LECTURE SEULE.
 *  Décision utilisateur 2026-12-29 : depuis les copies internes, rien ne touche les vraies ventes
 *  (aucun bouton modifier / valider / annuler / encaisser / imprimer ici). */
export const VraieVenteView = ({ id, onClose }) => {
  const [doc, setDoc] = useState(null);
  const [msg, setMsg] = useState(null);
  useEffect(() => { getDocument(id).then((r) => setDoc(r.data.data)).catch((e) => setMsg(errMsg(e))); }, [id]);
  return (
    <FormModal show size="xl" title={doc ? `${TYPES[doc.type] || doc.type} ${doc.numero || ""} — vraie vente` : "Chargement…"} onClose={onClose}>
      <div className="ecran-seulement">
        <Alert msg={msg} type="danger" onClose={() => setMsg(null)} />
        <div className="at-alert at-alert-info mb-3">
          <b>Lecture seule.</b> Ici, la vraie vente est seulement affichée : rien n'y est modifié depuis les copies internes.
        </div>
        {doc && (
          <>
            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3"><div className="at-stat-label">Client</div><div className="at-stat-value">{doc.clientSnapshot?.nom || doc.client?.nom || "—"}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(doc.date)}</div>
                {doc.modePaiement && <div className="at-muted">Paiement : <b>{modeLabel(doc.modePaiement)}</b></div>}
              </div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Total HT</div><div className="at-stat-value">{tnd(doc.totalHT)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Net à payer</div><div className="at-stat-value">{tnd(doc.netAPayer)}</div></div>
            </div>
            <Table choixColonnes={false} pagination={false} rows={doc.lignes || []} rowKey={(l, i) => i} empty="Aucune ligne" cols={[
              { label: "Désignation", render: (l) => l.designation },
              { label: "Qté", right: true, render: (l) => l.quantite },
              { label: `PU ${doc.prixSaisis || "TTC"}`, right: true, render: (l) => tnd(l.prixUnitaire) },
              { label: "Remise", right: true, render: (l) => remiseLabel(l) || "—" },
              { label: "TVA", right: true, render: (l) => `${l.tauxTVA || 0} %` },
              { label: "Total TTC", right: true, render: (l) => <b>{tnd(l.montantTTC)}</b> },
            ]} />
            <div className="d-flex justify-content-end mt-2">
              <div style={{ minWidth: 260 }}>
                <div className="d-flex justify-content-between"><span>Total HT</span><b>{tnd(doc.totalHT)}</b></div>
                <div className="d-flex justify-content-between"><span>Total TVA</span><b>{tnd(doc.totalTVA)}</b></div>
                {Number(doc.timbreFiscal) > 0 && <div className="d-flex justify-content-between"><span>Timbre fiscal</span><b>{tnd(doc.timbreFiscal)}</b></div>}
                <div className="d-flex justify-content-between at-total"><span>Net à payer</span><span>{tnd(doc.netAPayer)}</span></div>
              </div>
            </div>
            {doc.observation && <div className="at-muted mt-3">Observation : {doc.observation}</div>}
          </>
        )}
      </div>
    </FormModal>
  );
};

/** ✅ Ajouter des ventes à une copie existante : ventes « à copier » (cochées), même numéro de copie. */
const AjouterVentes = ({ copie, onClose, onDone }) => {
  const [q, setQ] = useState("");
  const [recherche, setRecherche] = useState("");
  const [docs, setDocs] = useState(null);
  const [coches, setCoches] = useState(new Set());
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getACopier({ etat: "a_copier", q: recherche || undefined })
      .then((r) => setDocs(r.data.data?.documents || [])).catch((e) => setMsg({ text: errMsg(e) }));
  }, [recherche]);
  const basculer = (x) => setCoches((s) => { const n = new Set(s); if (n.has(x)) n.delete(x); else n.add(x); return n; });
  const valider = async () => {
    setBusy(true);
    try { await modifierCopie(copie._id, { ajouter: [...coches] }); onDone(); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };
  return (
    <FormModal show size="lg" title={`Ajouter des ventes à la copie ${copie.numero}`} onClose={onClose}
      onSubmit={() => { if (coches.size) valider(); else setMsg({ text: "Cochez au moins une vente" }); }} busy={busy} submitLabel={`Ajouter ${coches.size || ""}`.trim()}>
      <Alert msg={msg?.text} type="danger" onClose={() => setMsg(null)} />
      <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
        Ventes pas encore copiées. Seulement des ventes « Client comptoir » ou du client de la copie ; le numéro {copie.numero} ne change pas, les totaux sont recalculés.
      </div>
      <div className="d-flex gap-1 mb-2">
        <input className="form-control-modern" value={q} placeholder="N° de vente ou client" onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setRecherche(q.trim()); } }} />
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRecherche(q.trim())}>Rechercher</button>
      </div>
      <Table choixColonnes={false} rows={docs || []} empty={docs ? "Aucune vente à copier" : "Chargement…"} cols={[
        { label: "", render: (d) => <input type="checkbox" aria-label={`Cocher ${d.numero}`} checked={coches.has(d._id)} onChange={() => basculer(d._id)} /> },
        { label: "Vente", render: (d) => <><b>{d.numero}</b> <span className="at-muted" style={{ fontSize: 12 }}>{TYPES[d.type]}</span></> },
        { label: "Date", render: (d) => dateFr(d.date) },
        { label: "Client", render: (d) => d.clientNom || "—" },
        { label: "Net à payer", right: true, render: (d) => <b>{tnd(d.netAPayer)}</b> },
      ]} />
    </FormModal>
  );
};

const CopieInterneView = ({ id, onClose, onChanged }) => {
  const { isAdmin } = useAuth();
  const admin = isAdmin();
  const [doc, setDoc] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [apercu, setApercu] = useState(false);
  const [vente, setVente] = useState(null); // vraie vente ouverte (admin)
  const [ajout, setAjout] = useState(false);
  const [client, setClient] = useState(null); // { id, label } en cours de changement

  const charger = () => getCopie(id).then((r) => setDoc(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { if (id) charger(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!id) return null;

  const modifier = async (data, texte) => {
    setBusy(true);
    try {
      await modifierCopie(doc._id, data);
      await charger(); onChanged?.();
      setMsg({ type: "success", text: texte });
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };
  const retirer = async (s) => {
    const ok = await confirmer({
      title: "Retirer la vente de la copie",
      message: `${TYPES[s.type] || s.type} ${s.numero} est retirée de la copie ${doc.numero} (les totaux sont recalculés). La vraie vente n'est pas touchée et redevient « à copier ».`,
      variant: "danger", confirmText: "Retirer",
    });
    if (ok) modifier({ retirer: [String(s.document)] }, `${s.numero} retirée de la copie`);
  };

  const supprimer = async () => {
    const ok = await confirmer({
      title: "Supprimer la copie",
      message: doc.manuelle ? `La copie ${doc.numero} est supprimée.` : `La copie ${doc.numero} est supprimée. La vraie vente n'est pas touchée et pourra être copiée de nouveau (avec un nouveau numéro).`,
      variant: "danger", confirmText: "Supprimer",
    });
    if (!ok) return;
    setBusy(true);
    try { await supprimerCopie(doc._id); onChanged?.(); onClose(); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  return (
    <>
    <FormModal show size="xl" title={doc ? `Facture ${doc.numero}` : "Chargement…"} onClose={onClose}>
      <div className="ecran-seulement">
        <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
        {doc && (
          <div className="mb-3 d-flex gap-2 flex-wrap">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setApercu((x) => !x)}>
              {apercu ? <><FaArrowLeft /> Retour au détail</> : <><FaEye /> Aperçu</>}
            </button>
            {admin && (
              <button type="button" className="btn-modern btn-modern-outline btn-sm" title={`Fichier « Copie interne ${doc.numero}.pdf », avec la mention « ${MENTION_COPIE} » en bas de page`}
                onClick={async () => { if (!(await enregistrerPdf(doc))) setMsg({ text: "Le navigateur a bloqué la fenêtre : autorisez les fenêtres pour ce site" }); }}>
                <FaFilePdf /> Enregistrer en PDF
              </button>
            )}
          </div>
        )}
        {doc && apercu && admin && <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>Le PDF porte en bas de page : « {MENTION_COPIE} ».</div>}
        {doc && apercu && <ApercuA4 doc={doc} />}
        {doc && !apercu && (
          <>
            {admin && (
              <div className="at-alert at-alert-info d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <span className="badge-modern badge-modern-warning me-2">COPIE</span>
                  {doc.manuelle ? "Copie saisie à la main, sans vente" : <>Copie interne de{" "}
                  {(doc.sources || []).map((s) => `${TYPES[s.type] || s.type} ${s.numero}`).join(", ")}</>}
                  {" "}· visible seulement à l'écran, sans effet sur les chiffres.
                </div>
                <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={supprimer}><FaTrash /> Supprimer la copie</button>
              </div>
            )}
            {admin && !doc.manuelle && (
              <div className="card-modern p-3 mb-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <b>Ventes dans cette copie</b>
                  <div className="d-flex gap-2 flex-wrap">
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={() => setAjout(true)}><FaPlus /> Ajouter des ventes</button>
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={() => setClient(client ? null : { id: "", label: "" })}><FaUserEdit /> Changer le client</button>
                  </div>
                </div>
                {(doc.sources || []).map((s) => (
                  <div key={String(s.document)} className="d-flex justify-content-between align-items-center gap-2 py-1" style={{ borderTop: "1px solid var(--border-color, #e5e7eb)" }}>
                    <span>{TYPES[s.type] || s.type} <b>{s.numero}</b> · {dateFr(s.date)} · {tnd(s.netAPayer)}</span>
                    <span className="d-flex gap-1">
                      <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setVente(String(s.document))}><FaExternalLinkAlt /> Ouvrir</button>
                      {(doc.sources || []).length > 1 && (
                        <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} title="Retirer de la copie" onClick={() => retirer(s)}><FaTimes /> Retirer</button>
                      )}
                    </span>
                  </div>
                ))}
                {client && (
                  <div className="d-flex align-items-end gap-2 flex-wrap mt-2">
                    <div style={{ minWidth: 260 }}>
                      <label className="form-label">Nouveau client de la copie</label>
                      <ClientPicker value={client.id} label={client.label} onChange={(cid, label) => setClient({ id: cid || "", label: label || "" })} />
                    </div>
                    <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy || !client.id}
                      onClick={() => { modifier({ client: client.id }, `Copie mise au nom de ${client.label}`); setClient(null); }}>Enregistrer</button>
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy}
                      onClick={() => { modifier({ client: null }, "Client repris des ventes"); setClient(null); }}>Client des ventes</button>
                    <div className="at-hint w-100" style={{ fontStyle: "normal" }}>Seulement pour des ventes « Client comptoir » ou de ce client (jamais la vente d'un autre client).</div>
                  </div>
                )}
              </div>
            )}
            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3"><div className="at-stat-label">Client</div><div className="at-stat-value">{doc.clientSnapshot?.nom || "—"}</div>
                {doc.clientSnapshot?.matriculeFiscal && <div className="at-muted">MF {doc.clientSnapshot.matriculeFiscal}</div>}
                {doc.clientSnapshot?.phone && <div className="at-muted">{doc.clientSnapshot.phone}</div>}
              </div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(doc.date)}</div>
                {doc.dateEcheance && <div className="at-muted">Échéance {dateFr(doc.dateEcheance)}</div>}
                {doc.modePaiement && <div className="at-muted">Paiement : <b>{modeLabel(doc.modePaiement)}</b></div>}
              </div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Vendeur</div><div className="at-stat-value">{doc.vendeurSnapshot?.raisonSociale || "—"}</div>
                {doc.vendeurSnapshot?.matriculeFiscal && <div className="at-muted">MF {doc.vendeurSnapshot.matriculeFiscal}</div>}
              </div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Net à payer</div><div className="at-stat-value">{tnd(doc.netAPayer)}</div></div>
            </div>

            <Table choixColonnes={false} pagination={false} rows={doc.lignes} rowKey={(l, i) => i} empty="Aucune ligne" cols={[
              { label: "Référence", render: (l) => (l.reference ? <b>{l.reference}</b> : <span className="at-muted">—</span>) },
              { label: "Désignation", render: (l) => l.designation },
              { label: "Qté", right: true, render: (l) => l.quantite },
              { label: `PU ${doc.prixSaisis}`, right: true, render: (l) => tnd(l.prixUnitaire) },
              { label: "Remise", right: true, render: (l) => remiseLabel(l) || "—" },
              { label: "TVA", right: true, render: (l) => `${l.tauxTVA} %` },
              { label: "Total HT", right: true, render: (l) => tnd(calcLigne(l, doc.prixSaisis).ht) },
              { label: "Total TTC", right: true, render: (l) => <b>{tnd(l.montantTTC)}</b> },
            ]} />
            <div className="d-flex justify-content-end mt-2">
              <div style={{ minWidth: 280 }}>
                {Number(doc.remiseGlobaleMontant) > 0 && (
                  <>
                    <div className="d-flex justify-content-between"><span>Total avant remise ({doc.prixSaisis})</span><b>{tnd(doc.totalAvantRemise)}</b></div>
                    <div className="d-flex justify-content-between" style={{ color: "#dc2626" }}>
                      <span>Remise globale{doc.remiseGlobaleType === "pct" ? ` (${doc.remiseGlobaleValeur} %)` : ""}</span><b>− {tnd(doc.remiseGlobaleMontant)}</b>
                    </div>
                  </>
                )}
                <div className="d-flex justify-content-between"><span>Total HT</span><b>{tnd(doc.totalHT)}</b></div>
                {(doc.tvaParTaux || []).map((x) => (
                  <div key={x.taux} className="d-flex justify-content-between at-muted"><span>TVA {x.taux} % (base {tnd(x.base)})</span><span>{tnd(x.montant)}</span></div>
                ))}
                {Number(doc.timbreFiscal) > 0 && <div className="d-flex justify-content-between"><span>Timbre fiscal</span><b>{tnd(doc.timbreFiscal)}</b></div>}
                <div className="d-flex justify-content-between at-total"><span>Net à payer</span><span>{tnd(doc.netAPayer)}</span></div>
              </div>
            </div>
            <div className="at-muted mt-1" style={{ textAlign: "right", fontStyle: "italic" }}>{montantEnLettres(doc.netAPayer)}</div>
            {doc.observation && <div className="at-muted mt-3">Observation : {doc.observation}</div>}
          </>
        )}
      </div>
    </FormModal>
      {vente && <VraieVenteView id={vente} onClose={() => setVente(null)} />}
      {ajout && doc && <AjouterVentes copie={doc} onClose={() => setAjout(false)} onDone={() => { setAjout(false); charger(); onChanged?.(); setMsg({ type: "success", text: "Ventes ajoutées à la copie" }); }} />}
    </>
  );
};

export default CopieInterneView;
