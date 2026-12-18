import { useEffect, useState } from "react";
import {
  FaPrint, FaCheck, FaEdit, FaTrash, FaBan, FaExchangeAlt, FaUndo, FaMoneyBillWave, FaThumbsUp, FaThumbsDown, FaFileInvoice,
} from "react-icons/fa";
import {
  getDocument, validerDocument, deleteDocument, annulerDocument, transformerDocument, solderDocument, statutDevis, modeLabel, updateDocument,
  typeDocDe, MODES_REGLEMENT,
} from "../../api/ventes";
import { useAuth } from "../../context/AuthContext";
import { FormModal, Alert, Table } from "../atelier/ui";
import { tnd, dateFr, errMsg, askMotif, userName } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import { StatutDoc, PaiementBadge, CommercialSelect } from "./commun";
import { changerCommercial } from "../../api/ventes";
import { calcLigne, montantEnLettres, remiseLabel } from "./calculs";
import { imprimerDocument, imprimerTicket } from "./imprimer";
import ReglementModal from "./ReglementModal";
import RetourClientModal from "./RetourClientModal";
import PaiementRapideModal from "./PaiementRapideModal";
import QualifierTvaModal from "./QualifierTvaModal";

// ============================================================
// ✅ Détail d'un document de vente + actions selon type / statut
// ============================================================
const DocumentView = ({ id, params, onClose, onChanged, onEdit, onOpen }) => {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("ventes");
  const canPay = hasPermission("reglements");
  const [doc, setDoc] = useState(null);
  const [qualifierTva, setQualifierTva] = useState(null); // ✅ §2.8 { articles, relancer }
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [encaisser, setEncaisser] = useState(false); // encaissement complet (plusieurs factures, traite…)
  const [payer, setPayer] = useState(false); // ✅ « Marquer payée » (un écran)
  const [rembourser, setRembourser] = useState(false);
  const [validationAvoir, setValidationAvoir] = useState(null); // { mode } : avoir / bon de retour
  const [avoirRapide, setAvoirRapide] = useState(null); // { tout } : retour / avoir rapide

  const load = () => getDocument(id).then((r) => setDoc(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  // Le parent remonte le composant à chaque document (key = id)
  useEffect(() => { if (id) load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!id) return null;

  const run = async (fn, ok, after) => {
    setBusy(true);
    try {
      const r = await fn();
      setMsg({ type: "success", text: r?.data?.rembourse !== undefined && r?.data?.message ? r.data.message : ok });
      onChanged?.();
      if (after) after(r?.data?.data);
      else await load();
    } catch (e) {
      // ✅ §2.8 TVA non renseignée (entreprise assujettie) : on la précise sur place puis on relance
      if (e?.response?.data?.code === "TVA_NON_QUALIFIEE") setQualifierTva({ articles: e.response.data.details?.articles || [], relancer: () => run(fn, ok, after) });
      else setMsg({ text: errMsg(e) });
    }
    setBusy(false);
  };
  /** Lignes du brouillon mises au nouveau taux de leurs articles (prix saisis inchangés : HT recalculé). */
  const appliquerTvaLignes = async (taux) => {
    const id = (x) => (x && typeof x === "object" ? x._id : x) || null;
    const lignes = doc.lignes.map((l) => ({
      type: l.type, stock: id(l.stock), reparation: id(l.reparation), code: l.code, designation: l.designation,
      quantite: l.quantite, prixUnitaire: l.prixUnitaire, remiseType: l.remiseType, remisePct: l.remisePct, remiseMontant: l.remiseMontant,
      tauxTVA: taux[String(id(l.stock))] ?? l.tauxTVA, retourStock: l.retourStock, origineDocument: l.origineDocument || null, ligneOrigine: l.ligneOrigine || null,
    }));
    await updateDocument(doc._id, { lignes });
  };

  const t = doc ? typeDocDe(doc) : null;
  const s = doc?.statut;
  const brouillon = s === "brouillon";
  // ✅ Mode simple : pas de BC / BL ni de facture en brouillon proposés
  const modeComplet = !!params?.commerce?.modeComplet;
  const ouvrirNouveau = (d) => { if (d) onEdit?.(d); };
  // Avancement ligne à ligne (devis / BC / BL repris en partie)
  const av = doc?.avancement && !doc.avancement.complet ? doc.avancement.lignes : null;

  // ✅ Validation d'un brouillon : puis impression directe (plus besoin de repasser par la liste)
  const validerEtImprimer = (id, label) => run(async () => {
    const r = await validerDocument(id);
    try { const d = (await getDocument(id)).data.data; imprimerDocument(d, params); } catch { /* impression facultative */ }
    return r;
  }, label);

  // ✅ Devis / BC / BL → facture VALIDÉE en un clic (brouillon ouvert seulement si la validation échoue)
  const factureDirecte = async () => {
    const ok = await confirmer({
      title: "Créer la facture",
      message: `La facture est créée avec ${doc.transformePartiel ? "ce qui reste à facturer" : "les mêmes lignes"}, reçoit son numéro définitif et s'imprime.${modeComplet ? "\nPour la modifier avant, utilisez « → Facture (brouillon) »." : ""}`,
      confirmText: "Créer la facture",
    });
    if (!ok) return;
    setBusy(true);
    let brouillonCree = null;
    try {
      brouillonCree = (await transformerDocument(doc._id, "FACTURE")).data.data;
      await validerDocument(brouillonCree._id);
      const f = (await getDocument(brouillonCree._id)).data.data;
      imprimerDocument(f, params);
      onChanged?.();
      onOpen?.(f._id);
    } catch (e) {
      setMsg({ text: errMsg(e) });
      if (brouillonCree) { onChanged?.(); onEdit?.(brouillonCree); }
    }
    setBusy(false);
  };

  const actions = doc && (
    <div className="d-flex flex-wrap gap-2">
      <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerDocument(doc, params)}><FaPrint /> Imprimer / PDF</button>
      {canWrite && brouillon && (
        <>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => onEdit?.(doc)}><FaEdit /> Modifier</button>
          <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={async () => {
            // ✅ Avoir / bon de retour : choix du remboursement (l'argent sort)
            if (doc.type === "AVOIR") { setValidationAvoir({ mode: "ESPECES" }); return; }
            const stock = ["BL", "FACTURE"].includes(doc.type) && doc.lignes.some((l) => l.type === "article" && !l.stockSorti);
            const ok = await confirmer({
              title: `Finaliser ${t.label.toLowerCase()}`, confirmText: "Finaliser",
              message: `Le document recevra son numéro définitif${["FACTURE", "AVOIR"].includes(doc.type) ? " et ne sera plus modifiable" : ""}.${stock ? "\nLes articles sortiront du stock." : ""}${doc.type === "AVOIR" && doc.lignes.some((l) => l.retourStock) ? "\nLes articles cochés reviendront en stock." : ""}`,
            });
            if (ok) validerEtImprimer(doc._id, "Document finalisé");
          }}><FaCheck /> Finaliser</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={busy} onClick={async () => {
            if (await confirmer({ message: "Supprimer ce brouillon ?", variant: "danger", confirmText: "Supprimer" })) {
              run(() => deleteDocument(doc._id), "Brouillon supprimé", () => onClose());
            }
          }}><FaTrash /> Supprimer</button>
        </>
      )}
      {canWrite && doc.type === "DEVIS" && s === "valide" && (
        <>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => statutDevis(doc._id, "accepte"), "Devis accepté")}><FaThumbsUp /> Accepté</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => statutDevis(doc._id, "refuse"), "Devis refusé")}><FaThumbsDown /> Refusé</button>
        </>
      )}
      {canWrite && doc.type === "DEVIS" && s === "refuse" && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => statutDevis(doc._id, "valide"), "Devis remis en cours")}><FaUndo /> Remettre en cours</button>
      )}
      {canWrite && doc.type === "DEVIS" && ["valide", "accepte"].includes(s) && (
        <>
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "BC"), "Bon de commande créé (brouillon)", ouvrirNouveau)}><FaExchangeAlt /> → Bon de commande</button>}
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "BL"), "Bon de livraison créé (brouillon)", ouvrirNouveau)}><FaExchangeAlt /> → Bon de livraison</button>}
          <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={factureDirecte}><FaFileInvoice /> Créer la facture</button>
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "FACTURE"), "Facture créée (brouillon)", ouvrirNouveau)}><FaFileInvoice /> → Facture (brouillon)</button>}
        </>
      )}
      {canWrite && doc.type === "BC" && s === "valide" && (
        <>
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "BL"), "Bon de livraison créé (brouillon)", ouvrirNouveau)}><FaExchangeAlt /> → Bon de livraison</button>}
          <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={factureDirecte}><FaFileInvoice /> Créer la facture</button>
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "FACTURE"), "Facture créée (brouillon)", ouvrirNouveau)}><FaFileInvoice /> → Facture (brouillon)</button>}
        </>
      )}
      {canWrite && doc.type === "BL" && s === "valide" && (
        <>
          <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={factureDirecte}><FaFileInvoice /> Créer la facture</button>
          {modeComplet && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => run(() => transformerDocument(doc._id, "FACTURE"), "Facture créée (brouillon)", ouvrirNouveau)}><FaFileInvoice /> → Facture (brouillon)</button>}
        </>
      )}
      {/* ✅ Livré / facturé en partie : le client ne veut plus le reste */}
      {canWrite && doc.transformePartiel && ["valide", "accepte"].includes(s) && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Le reste ne sera ni livré ni facturé ; ce qui est déjà fait ne change pas" onClick={async () => {
          const m = await askMotif("Pourquoi abandonner le reste ? (ex. : le client n'en veut plus)");
          if (m) run(() => solderDocument(doc._id, m), "Reste soldé : le document est clôturé");
        }}><FaCheck /> Solder le reste</button>
      )}
      {canWrite && ["DEVIS", "BC", "BL"].includes(doc.type) && ["valide", "accepte", "refuse"].includes(s) && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={async () => {
          const m = await askMotif("Motif d'annulation :");
          if (m) run(() => annulerDocument(doc._id, m), doc.type === "BL" ? "BL annulé (articles remis en stock)" : `${t.label} annulé`);
        }}><FaBan /> Annuler</button>
      )}
      {doc.type === "TICKET" && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerTicket(doc, { params })}><FaPrint /> Ticket</button>
      )}
      {/* ✅ §2.5 Correction tracée : les tickets redeviennent « non facturés » */}
      {canWrite && doc.type === "FACTURE_TICKETS" && s === "valide" && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={async () => {
          const m = await askMotif("Motif d'annulation de la facture de tickets (les tickets redeviennent « non facturés ») :");
          if (m) run(() => annulerDocument(doc._id, m), "Facture de tickets annulée : tickets de nouveau à facturer");
        }}><FaBan /> Annuler la facture</button>
      )}
      {doc.type === "AVOIR" && s === "valide" && canPay && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRembourser(true)}><FaMoneyBillWave /> Rembourser le client</button>
      )}
      {["FACTURE", "TICKET"].includes(doc.type) && s === "valide" && (
        <>
          {canPay && doc.paiement?.reste > 0 && (
            <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setPayer(true)}><FaMoneyBillWave /> {doc.type === "TICKET" ? "Encaisser le reste" : "Marquer payée"}</button>
          )}
          {canWrite && Number(doc.montantAvoirs || 0) < Number(doc.netAPayer) && (
            <>
              {/* ✅ Retour / avoir en un seul écran : lignes cochées, remboursement, validé tout de suite */}
              <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Ce qui revient (bon ou défectueux), remboursement ou échange contre un autre article"
                onClick={() => setAvoirRapide({ tout: false })}><FaUndo /> Retour / Échange</button>
              {/* Une facture validée ne se supprime jamais : on l'annule par un avoir total */}
              <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Toutes les lignes sont annulées et le client est remboursé (un avoir est imprimé)"
                onClick={() => setAvoirRapide({ tout: true })}><FaBan /> {doc.type === "TICKET" ? "Annuler le ticket" : "Annuler la facture"}</button>
            </>
          )}
        </>
      )}
    </div>
  );

  return (
    <>
      {qualifierTva && doc && (
        <QualifierTvaModal articles={qualifierTva.articles} onClose={() => setQualifierTva(null)}
          onDone={async (taux) => {
            const relancer = qualifierTva.relancer;
            setQualifierTva(null);
            try { if (doc.statut === "brouillon") await appliquerTvaLignes(taux); } catch (e) { setMsg({ text: errMsg(e) }); return; }
            relancer();
          }} />
      )}
      {validationAvoir && doc && (
        <FormModal show title={`Finaliser ${t.label.toLowerCase()}`} submitLabel="Finaliser" busy={busy} onClose={() => setValidationAvoir(null)}
          onSubmit={() => {
            const body = validationAvoir.mode ? { remboursement: { mode: validationAvoir.mode } } : {};
            setValidationAvoir(null);
            run(() => validerDocument(doc._id, body), `${t.label} finalisé`);
          }}>
          <div className="at-alert at-alert-info">
            {doc.nature === "retour"
              ? "Retour produit : les articles reviennent en stock et l'argent est rendu au client."
              : "Remboursement : l'argent est rendu au client, les articles ne reviennent PAS en stock."}
            {" "}Le numéro devient définitif.
          </div>
          <label className="form-label">Rendre l'argent</label>
          <select className="form-control-modern" value={validationAvoir.mode} onChange={(e) => setValidationAvoir({ mode: e.target.value })}>
            {MODES_REGLEMENT.map(([v, l]) => <option key={v} value={v}>Rembourser maintenant — {l}</option>)}
            <option value="">Ne pas rembourser : garder en crédit client</option>
          </select>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
            Seule la part déjà payée de la facture est remboursée ; si la facture n'était pas payée, ce que le client doit diminue simplement.
          </div>
        </FormModal>
      )}
      <FormModal show size="xl" title={doc ? `${t.label} ${doc.numero || "(brouillon)"}` : "Chargement…"} onClose={onClose}>
        <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
        {doc && (
          <>
            <div className="mb-3">{actions}</div>
            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3"><div className="at-stat-label">Statut</div><StatutDoc statut={s} type={doc.type} partiel={doc.transformePartiel} solde={!!doc.soldeLe} /> <PaiementBadge paiement={doc.paiement} /></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Client</div><div className="at-stat-value">{doc.clientSnapshot?.nom || doc.client?.nom}</div><div className="at-muted">{doc.client?.phone}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(doc.date)}</div>
                {doc.dateEcheance && (doc.type === "FACTURE" || doc.modePaiement === "TRAITE") && <div className="at-muted">Échéance {dateFr(doc.dateEcheance)}</div>}
                {doc.modePaiement && <div className="at-muted">Paiement : <b>{modeLabel(doc.modePaiement)}</b></div>}
                {doc.dateValidite && doc.type === "DEVIS" && <div className="at-muted">Valable jusqu'au {dateFr(doc.dateValidite)}</div>}
              </div>
              <div className="col-6 col-md-3"><div className="at-stat-label">{doc.type === "AVOIR" ? "Montant" : "Net à payer"}</div><div className="at-stat-value">{tnd(doc.netAPayer)}</div></div>
            </div>
            {doc.motifAnnulation && <Alert type="warning" msg={`Annulé : ${doc.motifAnnulation}`} />}
            {/* ✅ §2.5 Liens permanents tickets ↔ facture */}
            {doc.type === "FACTURE_TICKETS" && (
              <div className="at-alert at-alert-info">
                Facture établie à partir de {doc.tickets?.length || 0} ticket(s) déjà réglé(s) lors de la vente : aucun nouvel encaissement, chiffre d'affaires ni mouvement de stock.
                <div className="d-flex flex-wrap gap-2 mt-2">
                  {(doc.tickets || []).map((x) => (
                    <button key={x._id} type="button" className="at-chip" style={{ border: "none", cursor: "pointer" }} onClick={() => onOpen?.(x._id)}>
                      {x.numero} · {dateFr(x.date)} · {tnd(x.netAPayer)}{x.clientSnapshot?.nom ? ` · ${x.clientSnapshot.nom}` : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {doc.type === "TICKET" && doc.facturation?.facture && (
              <div className="at-alert at-alert-info">
                Ticket {doc.facturation.statut === "individuel" ? "facturé individuellement" : "facturé par regroupement"} :{" "}
                <button type="button" className="at-link" onClick={() => onOpen?.(doc.facturation.facture._id)}>facture {doc.facturation.facture.numero}</button>
              </div>
            )}
            {doc.soldeLe && <Alert type="info" msg={`Reste soldé le ${dateFr(doc.soldeLe)} : ${doc.motifSolde}`} />}
            {(doc.origines?.length > 0 || doc.factureOrigine || doc.derives?.length > 0 || doc.avoirs?.length > 0) && (
              <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
                <span className="at-muted">Documents liés :</span>
                {[...(doc.origines || []), ...(doc.factureOrigine ? [{ ...doc.factureOrigine, type: "FACTURE" }] : []), ...(doc.derives || []), ...(doc.avoirs || []).map((a) => ({ ...a, type: "AVOIR" }))].map((x) => (
                  <button key={x._id} type="button" className="at-chip" style={{ border: "none", cursor: "pointer" }} onClick={() => onOpen?.(x._id)}>
                    {typeDocDe(x).label} {x.numero || "(brouillon)"}
                  </button>
                ))}
              </div>
            )}

            <Table choixColonnes={false} rows={doc.lignes} empty="Aucune ligne" cols={[
              { label: "Référence", render: (l) => (l.reference ? <b>{l.reference}</b> : <span className="at-muted">—</span>) },
              { label: "Désignation", render: (l) => <>{l.designation}{l.type === "article" && l.stockSorti && doc.type !== "AVOIR" ? <span className="at-muted"> · stock sorti</span> : null}{doc.type === "AVOIR" && l.retourStock ? <span className="at-muted"> · retour stock</span> : null}</> },
              { label: "Qté", right: true, render: (l) => l.quantite },
              // ✅ Transformation partielle : déjà livré / facturé et reste, ligne par ligne
              ...(av ? [
                { label: doc.type === "BL" ? "Facturé" : "Livré / facturé", right: true, render: (l) => {
                  const a = av[l._id]; if (!a) return "—";
                  return <>{a.fait}{a.enCours > 0 ? <span className="at-muted" title="En brouillon"> (+{a.enCours})</span> : null}</>;
                } },
                { label: "Reste", right: true, render: (l) => {
                  const a = av[l._id]; if (!a) return "—";
                  return doc.soldeLe && a.reste > 0 ? <span className="at-muted">{a.reste} (soldé)</span> : <b style={{ color: a.reste > 0 ? "#d97706" : undefined }}>{a.reste}</b>;
                } },
              ] : []),
              { label: `PU ${doc.prixSaisis}`, right: true, render: (l) => tnd(l.prixUnitaire) },
              { label: "Remise", right: true, render: (l) => remiseLabel(l) || "—" },
              { label: "TVA", right: true, render: (l) => `${l.tauxTVA} %` },
              // Totaux de ligne avant remise globale (la remise globale figure dans les totaux)
              { label: "Total HT", right: true, render: (l) => tnd(calcLigne(l, doc.prixSaisis).ht) },
              { label: "Total TTC", right: true, render: (l) => <b>{tnd(brouillon ? calcLigne(l, doc.prixSaisis).ttc : l.montantTTC)}</b> },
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
                <div className="d-flex justify-content-between at-total"><span>{doc.type === "AVOIR" ? "Montant" : "Net à payer"}</span><span>{tnd(doc.netAPayer)}</span></div>
              </div>
            </div>
            <div className="at-muted mt-1" style={{ textAlign: "right", fontStyle: "italic" }}>{montantEnLettres(doc.netAPayer)}</div>

            {["FACTURE", "TICKET"].includes(doc.type) && s === "valide" && doc.paiement && (
              <>
                <div className="at-card-title mt-4">Paiement</div>
                <div className="row g-3 mb-2">
                  <div className="col-6 col-md-3"><div className="at-stat-label">Dû (après remboursements)</div><div className="at-stat-value">{tnd(doc.paiement.du)}</div></div>
                  <div className="col-6 col-md-3"><div className="at-stat-label">Réglé</div><div className="at-stat-value" style={{ color: "#10b981" }}>{tnd(doc.paiement.regle)}</div></div>
                  <div className="col-6 col-md-3"><div className="at-stat-label">Reste à payer</div><div className="at-stat-value" style={{ color: doc.paiement.reste > 0 ? "#ef4444" : undefined }}>{tnd(doc.paiement.reste)}</div></div>
                  {doc.paiement.credit > 0 && <div className="col-6 col-md-3"><div className="at-stat-label">Trop-perçu (crédit)</div><div className="at-stat-value">{tnd(doc.paiement.credit)}</div></div>}
                </div>
                {doc.reparations?.length > 0 && (
                  <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>Les acomptes saisis dans les dossiers de réparation sont comptés comme réglés.</div>
                )}
                <Table choixColonnes={false} rows={doc.reglements || []} empty="Aucun règlement enregistré sur cette facture" cols={[
                  { label: "N°", render: (r) => <b>{r.numero}</b> },
                  { label: "Date", render: (r) => dateFr(r.date) },
                  { label: "Mode", render: (r) => `${modeLabel(r.mode)}${r.reference ? ` · ${r.reference}` : ""}` },
                  { label: "Montant affecté", right: true, render: (r) => tnd(r.montantFacture) },
                  { label: "", render: (r) => (r.statut === "annule" ? <span className="badge-modern badge-modern-danger">Annulé</span> : null) },
                ]} />
              </>
            )}
            {doc.observation && <div className="at-muted mt-3">Observation : {doc.observation}</div>}
            <div className="at-muted mt-2" style={{ fontSize: 12 }}>
              {doc.type === "TICKET" ? "Caissier" : "Créé par"} {userName(doc.createdBy)}{doc.validePar ? ` · finalisé par ${userName(doc.validePar)} le ${dateFr(doc.valideLe)}` : ""}
              {doc.regleLe && ["FACTURE", "TICKET"].includes(doc.type) ? ` · réglée entièrement le ${dateFr(doc.regleLe)}` : ""}
            </div>
            {/* ✅ Commercial qui a réalisé la vente (commissions) : modifiable même après validation */}
            <div className="d-flex align-items-center gap-2 mt-2 flex-wrap" style={{ fontSize: 13 }}>
              <span className="at-muted">Commercial :</span>
              {canWrite && doc.type !== "AVOIR" && doc.statut !== "annule" ? (
                <CommercialSelect className="form-control-modern form-control-sm" value={doc.commercial?._id || ""} videLabel="— Créateur du document —"
                  disabled={busy}
                  onChange={async (v) => {
                    setBusy(true);
                    try { const r = await changerCommercial(doc._id, v); setDoc((d) => ({ ...d, commercial: r.data.data.commercial })); setMsg({ type: "success", text: "Commercial enregistré" }); }
                    catch (e) { setMsg({ text: errMsg(e) }); }
                    finally { setBusy(false); }
                  }} />
              ) : <b>{userName(doc.commercial) || userName(doc.createdBy)}</b>}
            </div>
          </>
        )}
      </FormModal>
      {avoirRapide && doc && (
        // ✅ Même fenêtre que « Retour / Échange » du comptoir (bon / défectueux, échange), déjà remplie
        <RetourClientModal
          doc={doc}
          params={params}
          tout={avoirRapide.tout}
          onClose={() => setAvoirRapide(null)}
          onDone={(r) => { setAvoirRapide(null); setMsg({ type: "success", text: r.message }); onChanged?.(); load(); }}
        />
      )}
      {payer && doc && (
        <PaiementRapideModal
          doc={doc}
          onClose={() => setPayer(false)}
          onPlusOptions={() => { setPayer(false); setEncaisser(true); }}
          onSaved={(r) => { setPayer(false); setMsg({ type: "success", text: `Paiement ${r.numero} enregistré` }); onChanged?.(); load(); }}
        />
      )}
      {encaisser && doc && (
        <ReglementModal
          client={{ id: doc.client?._id, label: doc.client?.nom }}
          factureId={doc._id}
          modeInitial={doc.modePaiement || undefined}
          echeanceInitiale={doc.modePaiement === "TRAITE" ? doc.dateEcheance : undefined}
          onClose={() => setEncaisser(false)}
          onSaved={(r) => { setEncaisser(false); setMsg({ type: "success", text: `Règlement ${r.numero} enregistré` }); onChanged?.(); load(); }}
        />
      )}
      {rembourser && doc && (
        <ReglementModal
          remboursement
          client={{ id: doc.client?._id, label: doc.client?.nom }}
          onClose={() => setRembourser(false)}
          onSaved={(r) => { setRembourser(false); setMsg({ type: "success", text: `Remboursement ${r.numero} enregistré` }); onChanged?.(); }}
        />
      )}
    </>
  );
};

export default DocumentView;
