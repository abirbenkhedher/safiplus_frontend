import { Fragment, useEffect, useMemo, useState } from "react";
import { FaChevronDown, FaChevronRight, FaPrint, FaFileExcel, FaMoneyBillWave, FaHandHoldingUsd, FaHistory } from "react-icons/fa";
import { getCompteFournisseur, exporterReleveFournisseur } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { FormModal, Tabs } from "../../components/atelier/ui";
import TableauCompte from "../../components/commercial/TableauCompte";
import ActionsTitreFournisseur from "../../components/commercial/ActionsTitreFournisseur";
import ReglementFournisseurModal from "./ReglementFournisseurModal";
import BoutonOuvrir from "../../components/common/BoutonOuvrir";
import { AncienSoldeModal, OngletAnciensSoldes } from "../../components/commercial/AnciensSoldes";
import FactureAchatView from "./FactureAchatView";
import { MODES_FOURNISSEUR } from "./modesFournisseur";
import { errMsg } from "../../utils/atelier";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { dt, jour, heure, somme, periodeReleve, imprimerReleve } from "../../utils/compteReleve";

// ============================================================
// ✅ Cahier V1.9 §11–17 — Compte fournisseur (fenêtre ouverte par double-clic dans la liste)
//   En-tête : achats, réglé (définitif), avoirs, crédit libre (= « Reste à payer »), traites
//   et chèques non débités, engagement total, avances, échu, prochaine échéance.
//   Par boutique (boutique de l'achat) + total ; onglets Documents, Articles achetés,
//   Règlements, Crédits libres, Traites, Chèques, Avances, Retours et avoirs, Échéances,
//   Relevé (période, solde antérieur / final / actuel) ; actions : payer, avance,
//   remise, débit, rejet, remplacement ; relevé PDF / Excel.
// ============================================================
const ETATS = [["", "Tous les documents"], ["Crédit libre", "Crédit libre"], ["En retard", "En retard"], ["Couverte par titre", "Couverte par titre"], ["Soldée", "Soldées"], ["Payée comptant", "Payées comptant"], ["Annulée", "Annulées"]];
const ONGLETS = [["documents", "Documents"], ["articles", "Articles achetés"], ["reglements", "Règlements"], ["libres", "Crédits libres"], ["traites", "Traites"], ["cheques", "Chèques"], ["avances", "Avances et acomptes"], ["retours", "Retours et avoirs"], ["anciens", "Anciens soldes"], ["echeances", "Échéances"], ["releve", "Relevé"]];
const TON = { emis: "#b45309", remis: "var(--primary)", a_echeance: "#b45309", echu: "var(--danger)", debite: "var(--success)", rejete: "var(--danger)", remplace: "var(--gray-500)", annule: "var(--gray-500)" };
const ATTENTE = ["emis", "remis", "a_echeance", "echu"];
const modeLabel = (m) => (MODES_FOURNISSEUR.find(([v]) => v === m) || [m, m])[1];

const Case = ({ label, value, tone, hint }) => (
  <div className="card-modern" style={{ padding: "10px 12px", minWidth: 0 }}>
    <div style={{ fontSize: 11, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
    <div style={{ fontSize: 15.5, fontWeight: 800, color: tone || "var(--gray-900)" }}>{value}</div>
    {hint && <div style={{ fontSize: 11, color: "var(--gray-500)" }}>{hint}</div>}
  </div>
);

const CompteFournisseur = ({ fournisseurId, onClose, onChange }) => {
  const { hasAnyPermission } = useAuth();
  const canPay = hasAnyPermission(["achats", "depenses"]);
  const [data, setData] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [note, setNote] = useState(null);
  const [onglet, setOnglet] = useState("documents");
  const [boutique, setBoutique] = useState("");
  const [maj, setMaj] = useState(0);
  const [ouverts, setOuverts] = useState(() => new Set());
  const [etat, setEtat] = useState("");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [payer, setPayer] = useState(null);
  const [facture, setFacture] = useState(null);
  const [ancien, setAncien] = useState(false); // §14 : saisie d'une ancienne dette

  useEffect(() => {
    let actif = true;
    getCompteFournisseur(fournisseurId, boutique ? { boutique } : {})
      .then((r) => { if (actif) { setData(r.data.data); setErreur(null); } })
      .catch((e) => { if (actif) setErreur(errMsg(e)); });
    return () => { actif = false; };
  }, [fournisseurId, boutique, maj]);

  const documents = useMemo(() => (data?.documents || []).filter((d) => !etat || d.statut === etat), [data, etat]);
  const apres = (ok, text) => { setNote({ ok, text }); if (ok) { setMaj((v) => v + 1); onChange?.(); } };
  const f = data?.fournisseur;
  const c = data?.compte;
  const titreFenetre = f ? `${f.reference ? `${f.reference} · ` : ""}${f.nom}` : "Compte fournisseur";

  const contenu = () => {
    if (erreur) return <div className="at-alert at-alert-danger">{erreur}</div>;
    if (!data) return <div className="text-muted">Chargement…</div>;
    const titres = (c.traites || 0) + (c.cheques || 0);
    const regs = data.reglements || [];
    const basculer = (id) => setOuverts((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    const nomPortee = boutique === "toutes" ? "Toutes les boutiques" : (data.parBoutique?.lignes.find((b) => b.boutique === boutique)?.nom || "");
    const actions = (r) => canPay && r.titre && (
      <ActionsTitreFournisseur titre={r} onDone={(t) => apres(true, t)} onError={(t) => apres(false, t)} />
    );
    const etatTitre = (r) => <span style={{ fontWeight: 700, color: TON[r.statutTitre] }}>{r.libelleStatut}</span>;
    const colsReglement = [
      ["Date", (r) => jour(r.date)], ["N°", (r) => <b>{r.numero}</b>], ["Type", (r) => (r.sens === "REMBOURSEMENT" ? "Argent reçu" : r.avance > 0 ? "Avance" : "Paiement")],
      ["Mode", (r) => `${modeLabel(r.mode)}${r.reference ? ` n° ${r.reference}` : ""}`], ["Montant", (r) => dt(r.montant), 1],
      ["Factures", (r) => r.documents.join(", ") || (r.reception ? `BL ${r.reception}` : "—")], ["Boutique", (r) => r.boutique || "—"], ["Par", (r) => r.par || "—"],
      ["Statut", (r) => (r.titre ? etatTitre(r) : r.libelleStatut)], ["", actions],
    ];
    const colsTitre = [
      ["N°", (r) => <b>{r.reference || r.numero}</b>], ["Banque", (r) => r.banque || "—"], ["Compte", (r) => r.compteBancaire || "—"],
      ["Émission", (r) => jour(r.dateEmission || r.date)], ["Remise", (r) => jour(r.dateRemise)], ["Échéance", (r) => jour(r.dateEcheance)],
      ["Montant", (r) => dt(r.montant), 1], ["Factures", (r) => r.documents.join(", ") || "—"], ["Débité le", (r) => jour(r.dateDebit)],
      ["Statut", (r) => <>{etatTitre(r)}{r.motifRejet && <div className="small text-muted">{r.motifRejet}</div>}{r.remplacePar && <div className="small text-muted">Remplacé par {r.remplacePar}</div>}{r.remplace && <div className="small text-muted">Remplace {r.remplace}</div>}</>],
      ["", actions],
    ];
    const ouvrirFacture = (d) => { if (d?.source === "AncienSolde") setOnglet("anciens"); else if (d?._id) setFacture(d._id); };
    const facturesDues = (data.documents || []).filter((d) => d.source !== "AncienSolde" && d.creditLibre > 0 && d.statut !== "Annulée").map((d) => ({ _id: d._id, numero: d.numero, factureNumero: d.factureNumero, date: d.date, creditLibre: d.creditLibre }));
    const imprimer = () => imprimerReleve({
      titre: "Relevé de compte fournisseur", tiers: { nom: f.nom, code: f.reference, phone: f.telephone }, p: periodeReleve(data.releve || [], du, au), du, au,
      echeances: data.echeances, portee: nomPortee, colTitres: "Titres non débités", colTotal: "Total dû",
      cases: [["Reste à payer", c.creditLibre], ["Traites à débiter", c.traites], ["Chèques à débiter", c.cheques], ["Engagement total", c.engagementTotal], ["Échu", c.echu], ["Avance", c.avance]],
    });
    const excel = () => exporterReleveFournisseur(fournisseurId, { ...(du ? { du } : {}), ...(au ? { au } : {}), ...(boutique ? { boutique } : {}) }, `releve-${f.reference || f.nom}`)
      .catch((e) => apres(false, errMsg(e)));
    const ouvrirPayer = (opts) => { if (!blockInGlobalView()) setPayer(opts); };

    return (
      <>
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
              <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => ouvrirPayer({ montantMax: c.creditLibre, factures: facturesDues })}><FaMoneyBillWave /> Payer / avance</button>
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setAncien(true)} title="Dette d'avant SAFITECK ou sans facture : sans achat, stock ni dépense"><FaHistory /> Ancien solde</button>
              {c.avance > 0 && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => ouvrirPayer({ montantMax: c.avance, remboursement: true })}><FaHandHoldingUsd /> Argent rendu</button>}
            </>
          )}
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setOnglet("traites")}>Traites</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setOnglet("cheques")}>Chèques</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimer} title="Imprimer, ou choisir « Enregistrer en PDF »"><FaPrint /> Relevé PDF / imprimer</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={excel}><FaFileExcel /> Relevé Excel</button>
          {(du || au) && <span className="text-muted small">Période du relevé : {du ? jour(du) : "début"} → {au ? jour(au) : "aujourd'hui"}</span>}
        </div>
        {note && <div className={`at-alert ${note.ok ? "at-alert-success" : "at-alert-danger"} mb-2`}>{note.text}</div>}
        {data.parBoutique && (
          <div className="at-table-wrap mb-3" style={{ overflowX: "auto" }}>
            <table className="at-table">
              <thead><tr><th>Boutique (de l'achat)</th><th className="text-end">Crédit libre</th><th className="text-end">Traites</th><th className="text-end">Chèques</th><th className="text-end">Engagement total</th><th className="text-end">Échu</th><th className="text-end">Avance</th></tr></thead>
              <tbody>
                {data.parBoutique.lignes.map((b) => (
                  <tr key={b.boutique} onClick={() => setBoutique(b.boutique)} style={{ cursor: "pointer", fontWeight: boutique === b.boutique ? 800 : undefined }}>
                    <td>{b.nom}</td>{["creditLibre", "traites", "cheques", "engagementTotal", "echu", "avance"].map((k) => <td key={k} className="text-end at-num">{dt(b[k])}</td>)}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr onClick={() => setBoutique("toutes")} style={{ cursor: "pointer", fontWeight: 800, background: "var(--gray-50)" }}>
                  <td>Total</td>{["creditLibre", "traites", "cheques", "engagementTotal", "echu", "avance"].map((k) => <td key={k} className="text-end at-num">{dt(data.parBoutique.total[k])}</td>)}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginBottom: 14 }}>
          <Case label="Reste à payer" value={`${dt(c.creditLibre)} DT`} tone={c.creditLibre > 0 ? "var(--danger)" : "var(--success)"} hint="Crédit libre" />
          <Case label="Traites à débiter" value={dt(c.traites)} tone={c.traites > 0 ? "var(--primary)" : undefined} />
          <Case label="Chèques à débiter" value={dt(c.cheques)} tone={c.cheques > 0 ? "var(--primary)" : undefined} />
          <Case label="Engagement total" value={dt(c.engagementTotal)} hint={titres > 0 ? "Crédit libre + titres" : undefined} />
          <Case label="Montant échu" value={dt(c.echu)} tone={c.echu > 0 ? "var(--danger)" : undefined} />
          <Case label="Prochaine échéance" value={jour(c.prochaineEcheance)} />
          <Case label="Achats" value={dt(c.achats)} />
          <Case label="Réglé (définitif)" value={dt(c.regle)} tone="var(--success)" />
          <Case label="Avoirs imputés" value={dt(c.avoirs)} />
          <Case label="Avances disponibles" value={dt(c.avance)} tone={c.avance > 0 ? "var(--success)" : undefined} />
          <Case label="Reçu non facturé" value={dt(c.nonFacture)} tone={c.nonFacture > 0 ? "#d97706" : undefined} hint="Bons de livraison à facturer" />
          <Case label="Dernier achat" value={jour(c.dernierAchat)} />
        </div>
        {c.creditLibre === 0 && titres > 0 && <div className="at-hint mb-2">Rien à payer pour l'instant, mais {dt(titres)} DT de traites / chèques attendent leur débit.</div>}

        <Tabs tabs={ONGLETS} value={onglet} onChange={setOnglet} />
        <div style={{ height: 10 }} />

        {onglet === "documents" && (
          <>
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <select className="form-control-modern" style={{ maxWidth: 220, height: 36 }} value={etat} onChange={(e) => setEtat(e.target.value)} aria-label="État des documents">
                {ETATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
              <span className="text-muted small">Double-clic : ouvrir la facture</span>
            </div>
            <div className="at-table-wrap" style={{ overflowX: "auto" }}>
              <table className="at-table">
                <thead><tr><th /><th>Date</th><th>N° interne</th><th>N° fournisseur</th><th>Boutique</th><th className="text-end">Total</th><th className="text-end">Réglé</th><th className="text-end">Traites</th><th className="text-end">Chèques</th><th className="text-end">Avoirs</th><th className="text-end">Crédit libre</th><th>Échéance</th><th>Statut</th></tr></thead>
                <tbody>
                  {documents.length === 0 && <tr><td colSpan={13} className="at-empty">Aucun document</td></tr>}
                  {documents.map((d) => {
                    const ouvert = ouverts.has(String(d._id));
                    return (
                      <Fragment key={d._id}>
                        <tr onDoubleClick={() => ouvrirFacture(d)} style={{ cursor: "pointer", opacity: d.statut === "Annulée" ? 0.55 : 1 }}>
                          <td style={{ width: 28, whiteSpace: "nowrap" }}><BoutonOuvrir onClick={() => ouvrirFacture(d)} titre="Ouvrir la facture" />{d.lignes?.length > 0 && <button type="button" className="at-icon-btn" onClick={() => basculer(String(d._id))} aria-label={ouvert ? "Masquer les articles" : "Voir les articles"}>{ouvert ? <FaChevronDown size={10} /> : <FaChevronRight size={10} />}</button>}</td>
                          <td>{jour(d.date)} <span className="text-muted small">{heure(d.date)}</span></td>
                          <td><b>{d.numero}</b>{d.source === "AncienSolde" && <div className="small text-muted">{d.libelleType}{d.motif ? ` · ${d.motif}` : ""}</div>}</td><td>{d.factureNumero || "—"}</td><td>{d.boutique || "—"}</td>
                          <td className="text-end at-num">{dt(d.total)}</td><td className="text-end at-num">{dt(d.regle)}</td>
                          <td className="text-end at-num">{d.traites ? <b style={{ color: "var(--primary)" }}>{dt(d.traites)}</b> : "—"}</td>
                          <td className="text-end at-num">{d.cheques ? <b style={{ color: "var(--primary)" }}>{dt(d.cheques)}</b> : "—"}</td>
                          <td className="text-end at-num">{d.avoirs ? dt(d.avoirs) : "—"}</td>
                          <td className="text-end at-num"><b style={{ color: d.creditLibre > 0 ? "var(--danger)" : undefined }}>{dt(d.creditLibre)}</b></td>
                          <td>{jour(d.echeance)}</td><td><span className="small">{d.statut}</span></td>
                        </tr>
                        {ouvert && (
                          <tr><td /><td colSpan={12} style={{ background: "var(--gray-50)" }}>
                            <table className="at-table" style={{ margin: 0 }}>
                              <thead><tr><th>Référence</th><th>Désignation</th><th className="text-end">Qté</th><th className="text-end">Prix unitaire</th><th className="text-end">Remise</th><th className="text-end">Total</th></tr></thead>
                              <tbody>{d.lignes.map((l, i) => <tr key={i}><td>{l.reference || "—"}</td><td>{l.designation}</td><td className="text-end at-num">{l.quantite}</td><td className="text-end at-num">{dt(l.prixUnitaire)}</td><td className="text-end at-num">{l.remise || "—"}</td><td className="text-end at-num">{dt(l.total)}</td></tr>)}</tbody>
                            </table>
                          </td></tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
                {documents.length > 0 && (
                  <tfoot><tr style={{ fontWeight: 800, background: "var(--gray-50)" }}>
                    <td /><td colSpan={4}>Total ({documents.length})</td>
                    {["total", "regle", "traites", "cheques", "avoirs", "creditLibre"].map((k) => <td key={k} className="text-end at-num">{dt(somme(documents.filter((d) => d.statut !== "Annulée"), k))}</td>)}
                    <td colSpan={2} />
                  </tr></tfoot>
                )}
              </table>
            </div>
          </>
        )}
        {onglet === "articles" && (
          <TableauCompte rows={data.articles || []} vide="Aucun article acheté"
            cols={[["Référence", (a) => a.reference || "—"], ["Désignation", (a) => a.designation], ["Qté", (a) => a.quantite, 1], ["Total", (a) => dt(a.total), 1], ["Factures", (a) => a.documents, 1], ["Dernier achat", (a) => jour(a.dernier)]]}
            total={["Total", "", somme(data.articles || [], "quantite"), dt(somme(data.articles || [], "total")), "", ""]} />
        )}
        {onglet === "reglements" && (
          <TableauCompte rows={regs} vide="Aucun règlement" cols={colsReglement}
            total={["Total valide", "", "", "", dt(somme(regs.filter((r) => r.statut === "valide" && r.sens !== "REMBOURSEMENT"), "montant")), "", "", "", "", ""]} />
        )}
        {(onglet === "traites" || onglet === "cheques") && (() => {
          const rows = regs.filter((r) => r.titre && r.mode === (onglet === "traites" ? "TRAITE" : "CHEQUE"));
          return <TableauCompte rows={rows} vide={onglet === "traites" ? "Aucune traite" : "Aucun chèque"} cols={colsTitre}
            total={["Total à débiter", "", "", "", "", "", dt(somme(rows.filter((r) => ATTENTE.includes(r.statutTitre)), "montant")), "", "", "", ""]} />;
        })()}
        {onglet === "libres" && (() => {
          const rows = (data.documents || []).filter((d) => d.creditLibre > 0 && d.statut !== "Annulée");
          return <TableauCompte rows={rows} vide="Aucun crédit libre : rien à payer" onOpen={ouvrirFacture}
            cols={[["Date", (d) => jour(d.date)], ["N°", (d) => <b>{d.numero}</b>], ["N° fournisseur", (d) => d.factureNumero || "—"], ["Boutique", (d) => d.boutique || "—"], ["Total", (d) => dt(d.total), 1], ["Réglé", (d) => dt(d.regle), 1], ["Crédit libre", (d) => <b style={{ color: "var(--danger)" }}>{dt(d.creditLibre)}</b>, 1], ["Échéance", (d) => jour(d.echeance)], ["Statut", (d) => d.statut]]}
            total={["Total", "", "", "", dt(somme(rows, "total")), dt(somme(rows, "regle")), dt(somme(rows, "creditLibre")), "", ""]} />;
        })()}
        {onglet === "avances" && (() => {
          const rows = regs.filter((r) => r.avance > 0);
          return (
            <>
              <div className="at-hint mb-2">Avance disponible : <b>{dt(c.avance)} DT</b>. Les avances sur un bon de livraison sont reprises par la facture du mois.</div>
              <TableauCompte rows={rows} vide="Aucune avance"
                cols={[["Date", (r) => jour(r.date)], ["N°", (r) => <b>{r.numero}</b>], ["Mode", (r) => modeLabel(r.mode)], ["Sur", (r) => (r.reception ? `BL ${r.reception}` : "Sans facture")], ["Montant", (r) => dt(r.montant), 1], ["Non affecté", (r) => <b style={{ color: "var(--success)" }}>{dt(r.avance)}</b>, 1], ["Boutique", (r) => r.boutique || "—"]]}
                total={["Total", "", "", "", dt(somme(rows, "montant")), dt(somme(rows, "avance")), ""]} />
            </>
          );
        })()}
        {onglet === "retours" && (
          <TableauCompte rows={data.avoirs || []} vide="Aucun retour ni avoir"
            cols={[["Date", (a) => jour(a.date)], ["N°", (a) => <b>{a.numero}</b>], ["Type", (a) => (a.nature === "retour" ? "Retour d'articles" : "Avoir")], ["Facture", (a) => a.facture || "—"], ["Motif", (a) => a.motif], ["Boutique", (a) => a.boutique || "—"], ["Montant", (a) => dt(a.montant), 1]]}
            total={["Total", "", "", "", "", "", dt(somme(data.avoirs || [], "montant"))]} />
        )}
        {onglet === "anciens" && (
          <OngletAnciensSoldes
            tiers="fournisseur" tiersId={fournisseurId} rows={data.anciensSoldes || []} canPay={canPay}
            onRegler={(a) => ouvrirPayer({ montantMax: a.reste, ancienSolde: a })}
            onDone={(t) => apres(true, t)} onError={(t) => apres(false, t)}
          />
        )}
        {onglet === "echeances" && (
          <TableauCompte rows={data.echeances || []} vide="Aucune échéance en cours"
            cols={[["Échéance", (e) => <span style={{ color: e.date && new Date(e.date) < new Date(new Date().toDateString()) ? "var(--danger)" : undefined }}>{e.date ? jour(e.date) : "Sans échéance"}</span>], ["Type", (e) => e.type], ["N°", (e) => <b>{e.numero || "—"}</b>], ["Factures", (e) => (e.documents || []).join(", ") || "—"], ["Banque", (e) => e.banque || "—"], ["Montant", (e) => dt(e.montant), 1], ["Statut", (e) => e.statut]]}
            total={["Total", "", "", "", "", dt(somme(data.echeances || [], "montant")), ""]} />
        )}
        {onglet === "releve" && (() => {
          const { rows, anterieur, final, actuel } = periodeReleve(data.releve || [], du, au);
          const ligne = (l, s) => <span>{l} : crédit libre <b>{dt(s.libre)}</b> · titres <b>{dt(s.titres)}</b> · total dû <b>{dt(s.creance)}</b></span>;
          return (
            <>
              <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                <span className="small">Du</span><input type="date" className="form-control-modern" style={{ maxWidth: 160, height: 36 }} value={du} onChange={(e) => setDu(e.target.value)} />
                <span className="small">au</span><input type="date" className="form-control-modern" style={{ maxWidth: 160, height: 36 }} value={au} onChange={(e) => setAu(e.target.value)} />
                {(du || au) && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setDu(""); setAu(""); }}>Effacer</button>}
              </div>
              <div className="at-hint mb-2" style={{ display: "grid", gap: 2 }}>
                {du && ligne("Solde antérieur", anterieur)}
                {ligne(du || au ? "Solde final de la période" : "Solde final", final)}
                {(du || au) && ligne("Solde actuel", actuel)}
              </div>
              <TableauCompte rows={rows} vide="Aucune opération sur la période"
                cols={[["Date", (e) => <>{jour(e.date)} <span className="text-muted small">{heure(e.date)}</span></>], ["Opération", (e) => e.operation], ["Boutique", (e) => e.boutique || "—"], ["Par", (e) => e.par || "—"], ["Crédit libre", (e) => dt(e.libre), 1], ["Titres non débités", (e) => dt(e.titres), 1], ["Total dû", (e) => <b>{dt(e.creance)}</b>, 1]]} />
            </>
          );
        })()}
      </>
    );
  };

  return (
    <FormModal show size="xl" title={titreFenetre} onClose={onClose}>
      {contenu()}
      {payer && f && (
        <ReglementFournisseurModal fournisseur={f} {...payer} onClose={() => setPayer(null)}
          onSaved={(r) => { setPayer(null); apres(true, `${r.numero} enregistré : ${dt(r.montant)} DT`); }} />
      )}
      {ancien && f && (
        <AncienSoldeModal
          tiers="fournisseur" tiersId={fournisseurId} nom={f.nom}
          boutiques={data?.parBoutique?.lignes || null}
          boutiqueParDefaut={boutique && boutique !== "toutes" ? boutique : (data?.portee?.courante !== "toutes" ? data?.portee?.courante || "" : "")}
          onClose={() => setAncien(false)}
          onSaved={(a) => { setAncien(false); setOnglet("anciens"); apres(true, `${a.numero} enregistré : ${dt(a.montant)} DT`); }}
        />
      )}
      {facture && <FactureAchatView id={facture} params={{}} canValidate={false} canCancel={false} onClose={() => setFacture(null)} onChanged={() => setMaj((v) => v + 1)} onEdit={() => {}} />}
    </FormModal>
  );
};

export default CompteFournisseur;
