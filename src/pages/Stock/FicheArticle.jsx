import { useEffect, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import { FaExchangeAlt, FaAngleLeft, FaAngleRight, FaAngleDoubleLeft, FaAngleDoubleRight } from "react-icons/fa";
import apiClient from "../../api/client";
import { transfertStock } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { Tabs, Alert } from "../../components/atelier/ui";
import FactureAchatView from "../Atelier/FactureAchatView";
import { errMsg } from "../../utils/atelier";
import { dateCourte } from "../../utils/periodesVente";
import "../../styles/atelier.css";
import BoutonOuvrir from "../../components/common/BoutonOuvrir";

// ============================================================
// ✅ Cahier V1.9 §2–3 — Fiche article (double-clic dans la liste des articles)
// En haut : identité, classement, cumuls et stock par boutique ou dépôt autorisé
// (réel, disponible, vendu sur les dates de la liste, modifiables ici).
// Cliquer une boutique = ses mouvements ; « Total global » = toutes les boutiques.
// En dessous : onglets Ventes, Achats, Transferts, Modifications, Journal de stock
// (pages chargées une à une, totaux calculés sur toutes les lignes).
// Double-clic sur une ligne = ouvrir le justificatif.
// ============================================================
const ONGLETS = [
  ["ventes", "Ventes"], ["achats", "Achats"], ["transferts", "Transferts"],
  ["modifications", "Modifications"], ["journal", "Journal de stock"],
];
const MOUVEMENTS = {
  CREATION: "Stock initial", AJOUT_MANUEL: "Entrée manuelle", RETRAIT_MANUEL: "Sortie manuelle", AJUSTEMENT: "Correction",
  RETRAIT_REPARATION: "Consommation atelier", RESTAURATION_REPARATION: "Retour atelier (non réparé)", ANNULATION_CONSOMMATION: "Annulation consommation",
  ENTREE_ACHAT: "Achat", ANNULATION_ACHAT: "Annulation d'achat", RETOUR_FOURNISSEUR: "Retour fournisseur",
  TRANSFERT_SORTIE: "Transfert envoyé", TRANSFERT_ENTREE: "Transfert reçu", INVENTAIRE: "Inventaire",
  SORTIE_VENTE: "Vente", RETOUR_VENTE: "Retour client / annulation",
  ACHAT_OCCASION: "Achat occasion", ANNULATION_ACHAT_OCCASION: "Annulation achat occasion", VENTE_OCCASION: "Vente occasion",
  RETOUR_OCCASION: "Retour occasion", FRAIS_OCCASION: "Pièce sur appareil occasion",
  RETOUR_DEFECTUEUX: "Retour client défectueux", MISE_DEFECTUEUX: "Mis en défectueux", REMPLACEMENT_GARANTIE: "Retour des défectueux",
};
const nb = (v) => (v === null || v === undefined || v === "" ? "—" : Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 3 }));
const dt3 = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
const dateHeure = (d) => (d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const dateSeule = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

const COLONNES = {
  ventes: [
    ["Date", (l) => dateHeure(l.date)], ["Document", (l) => <><b>{l.numero || "—"}</b> <span className="text-muted small">{l.typeDocument}</span></>],
    ["Client", (l) => <>{l.clientReference && <span className="text-muted small">{l.clientReference} · </span>}{l.client || "—"}</>],
    ["Qté", (l) => <b style={{ color: l.quantite < 0 ? "var(--success)" : undefined }}>{nb(l.quantite)}</b>, true],
    ["Prix unitaire", (l) => dt3(l.prixUnitaire), true], ["Remise", (l) => l.remise || "—", true], ["Total", (l) => dt3(l.total), true],
    ["Vendeur", (l) => l.vendeur || "—"], ["Caissier", (l) => l.caissier || "—"], ["Boutique", (l) => l.boutique], ["Règlement", (l) => l.reglement || "—"],
  ],
  achats: [
    ["Date", (l) => dateHeure(l.date)], ["Fournisseur", (l) => l.fournisseur || "—"],
    ["Document", (l) => <><b>{l.numero || "—"}</b> <span className="text-muted small">{l.typeDocument}</span>{l.numeroFournisseur && <div className="text-muted small">N° fournisseur {l.numeroFournisseur}</div>}</>],
    ["Qté", (l) => <b>{nb(l.quantite)}</b>, true],
    ["Prix unitaire", (l) => dt3(l.prixAchat), true, "couts"], ["Remise", (l) => l.remise || "—", true, "couts"], ["Total HT", (l) => dt3(l.valeur), true, "couts"],
    ["Frais", (l) => (l.frais ? dt3(l.frais) : "—"), true, "couts"], ["Coût final", (l) => dt3(l.coutUnitaire), true, "couts"],
    ["CMUP après", (l) => dt3(l.cmpApres), true, "couts"], ["Dépôt", (l) => l.boutique], ["Utilisateur", (l) => l.par || "—"],
  ],
  transferts: [
    ["Date", (l) => dateHeure(l.date)], ["Numéro", (l) => <b>{l.numero || "—"}</b>], ["Départ", (l) => l.depart || "—"], ["Destination", (l) => l.destination || "—"],
    ["Envoyé", (l) => nb(l.envoye), true], ["Reçu", (l) => nb(l.recu), true], ["En transit", (l) => nb(l.transit), true],
    ["Statut", (l) => l.statut], ["Expéditeur", (l) => l.expediteur || "—"], ["Réception confirmée par", (l) => l.recuPar || "—"],
  ],
  modifications: [
    ["Date", (l) => dateHeure(l.date)], ["Auteur", (l) => l.par || "—"], ["Changement", (l) => <b>{l.champ}</b>],
    ["Ancienne valeur", (l) => l.ancien || ""], ["Nouvelle valeur", (l) => l.nouveau || ""], ["Boutique", (l) => l.boutique || "—"],
  ],
  journal: [
    ["Date", (l) => dateHeure(l.date)], ["Mouvement", (l) => MOUVEMENTS[l.mouvement] || l.mouvement],
    ["Avant", (l) => nb(l.avant), true], ["Entrée", (l) => (l.entree ? <b style={{ color: "var(--success)" }}>{nb(l.entree)}</b> : "—"), true],
    ["Sortie", (l) => (l.sortie ? <b style={{ color: "var(--danger)" }}>{nb(l.sortie)}</b> : "—"), true], ["Après", (l) => <b>{nb(l.apres)}</b>, true],
    ["Document", (l) => l.document || "—"], ["Motif", (l) => <span className="small">{l.motif || "—"}</span>], ["Dépôt", (l) => l.boutique], ["Utilisateur", (l) => l.par || "—"],
  ],
};
const PIED = {
  ventes: (t) => ({ Qté: nb(t.quantite), Total: dt3(t.total) }),
  achats: (t) => ({ Qté: nb(t.quantite), "Total HT": t.valeur !== undefined ? dt3(t.valeur) : null, Frais: t.frais !== undefined ? dt3(t.frais) : null }),
  transferts: (t) => ({ Envoyé: nb(t.envoye), Reçu: nb(t.recu) }),
  journal: (t) => ({ Entrée: nb(t.entree), Sortie: nb(t.sortie) }),
};

const Info = ({ label, children }) => (
  <div style={{ minWidth: 0 }}>
    <div style={{ fontSize: 11, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: 0.3 }}>{label}</div>
    <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--gray-900)", overflowWrap: "break-word" }}>{children ?? "—"}</div>
  </div>
);

const BoutonPage = ({ p, data, setPage, title, children }) => (
  <button type="button" className="pg-btn" title={title} aria-label={title} disabled={p < 1 || p > data.pages || p === data.page} onClick={() => setPage(p)}>{children}</button>
);

const Pager = ({ data, limit, setLimit, setPage }) => {
  if (!data || data.total === 0) return null;
  const debut = (data.page - 1) * data.limit + 1;
  const fin = Math.min(data.page * data.limit, data.total);
  return (
    <div className="pg-barre">
      <label className="pg-taille">
        <span>Lignes par page :</span>
        <select value={limit} onChange={(e) => { setLimit(Number(e.target.value)); setPage(1); }}>
          {[20, 50, 100, 200].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <span className="pg-info">{debut}-{fin} sur {data.total}</span>
      <div className="pg-nav">
        <BoutonPage data={data} setPage={setPage} p={1} title="Première page"><FaAngleDoubleLeft /></BoutonPage>
        <BoutonPage data={data} setPage={setPage} p={data.page - 1} title="Page précédente"><FaAngleLeft /></BoutonPage>
        <BoutonPage data={data} setPage={setPage} p={data.page + 1} title="Page suivante"><FaAngleRight /></BoutonPage>
        <BoutonPage data={data} setPage={setPage} p={data.pages} title="Dernière page"><FaAngleDoubleRight /></BoutonPage>
      </div>
    </div>
  );
};

const FicheArticle = ({ stock, periode, onClose, onChanged }) => {
  const navigate = useNavigate();
  const { user, hasPermission } = useAuth();
  const [du, setDu] = useState(periode?.from || "");
  const [au, setAu] = useState(periode?.to || "");
  const [fiche, setFiche] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [portee, setPortee] = useState(""); // '' = cet article ; <id> = une boutique ; 'toutes'
  const [onglet, setOnglet] = useState("ventes");
  const [q, setQ] = useState("");
  const [mouvement, setMouvement] = useState("");
  const [toutesDates, setToutesDates] = useState(false); // historique depuis la création
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [hist, setHist] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [transfert, setTransfert] = useState(null); // { source, destination, quantite, motif }
  const [envoi, setEnvoi] = useState(false);
  const [msg, setMsg] = useState(null);
  const [factureAchat, setFactureAchat] = useState(null);
  const derniere = useRef(0);

  // En-tête + stock par boutique (dates de la liste) ; version++ = relire après un transfert
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let actif = true;
    apiClient.get(`/stock/${stock._id}/fiche`, { params: { du, au } })
      .then((r) => { if (actif) setFiche(r.data.data); })
      .catch((e) => { if (actif) setErreur(errMsg(e)); });
    return () => { actif = false; };
  }, [stock._id, du, au, version]);

  // Onglet (page courante) ; la recherche attend la fin de la frappe
  useEffect(() => {
    const n = ++derniere.current;
    const t = setTimeout(async () => {
      setChargement(true);
      try {
        const params = { boutique: portee, page, limit, q: q || undefined, mouvement: onglet === "journal" && mouvement ? mouvement : undefined };
        if (!toutesDates) Object.assign(params, { du, au });
        const r = await apiClient.get(`/stock/${stock._id}/historique/${onglet}`, { params });
        if (n === derniere.current) setHist(r.data.data);
      } catch (e) { if (n === derniere.current) { setHist(null); setErreur(errMsg(e)); } }
      finally { if (n === derniere.current) setChargement(false); }
    }, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [stock._id, onglet, portee, page, limit, q, mouvement, du, au, toutesDates]);

  const changer = (fn) => (v) => { fn(v); setPage(1); };
  const a = fiche?.article;
  const boutiquesUser = user?.boutiquesAccessibles || [];
  const peutTransferer = hasPermission("stock") && boutiquesUser.length > 1;
  const ligneSelectionnee = (l) => (portee === "" ? l.courante : String(portee) === String(l.boutique._id));

  const ouvrir = (l) => {
    if (!l.documentId) return;
    if (l.sourceType === "DocumentVente") { onClose(); navigate(`/ventes?doc=${l.documentId}`); }
    else if (l.sourceType === "Depense") setFactureAchat(l.documentId);
    else if (l.sourceType === "Reparation") { onClose(); navigate(`/reparations/${l.documentId}`); }
    else if (l.sourceType === "ReceptionFournisseur") { onClose(); navigate("/achats?onglet=factures"); }
  };

  const ouvrirTransfert = () => {
    const ici = fiche.boutiques.find((l) => l.courante) || fiche.boutiques[0];
    const autre = boutiquesUser.find((b) => String(b._id) !== String(ici?.boutique._id));
    setTransfert({ source: String(ici?.boutique._id || ""), destination: String(autre?._id || ""), quantite: "", motif: "" });
    setMsg(null);
  };
  const ficheSource = transfert ? fiche?.boutiques.find((l) => String(l.boutique._id) === transfert.source) : null;
  const validerTransfert = async (e) => {
    e.preventDefault();
    if (envoi || !ficheSource) return;
    setEnvoi(true);
    try {
      const r = await transfertStock({
        boutiqueSource: transfert.source, boutiqueDestination: transfert.destination,
        lignes: [{ stockId: ficheSource.stockId, quantite: Number(transfert.quantite) }], motif: transfert.motif,
      });
      setMsg({ type: "success", text: r.data.message });
      setTransfert(null);
      setVersion((v) => v + 1);
      setPage(1); setHist(null); setOnglet("transferts");
      onChanged?.();
    } catch (err) { setMsg({ type: "danger", text: errMsg(err) }); }
    finally { setEnvoi(false); }
  };

  const cols = (COLONNES[onglet] || []).filter((c) => c[3] !== "couts" || (hist?.lignes || []).some((l) => "coutUnitaire" in l || "prixAchat" in l));
  const pied = hist && PIED[onglet] ? PIED[onglet](hist.totaux || {}) : null;
  const nomPortee = portee === "toutes" ? "toutes les boutiques" : portee ? (fiche?.boutiques.find((l) => String(l.boutique._id) === String(portee))?.boutique.nom || "") : (a?.boutique?.nom || "cette boutique");

  return (
    <>
      <Modal show onHide={onClose} size="xl" fullscreen="md-down" scrollable dialogClassName="atelier-modal">
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: 17 }}>
            {a ? a.designation : stock.designation || "Article"}
            {a && <div style={{ fontSize: 12, fontWeight: 500, color: "var(--gray-500)" }}>Réf. {a.reference || "—"} · Code-barres {a.code || "—"}</div>}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert msg={erreur} onClose={() => setErreur(null)} />
          {msg && <Alert msg={msg.text} type={msg.type} onClose={() => setMsg(null)} />}
          {!fiche ? <div className="text-center text-muted p-4">Chargement…</div> : (
            <>
              {/* En-tête */}
              <div className="card-modern" style={{ padding: 14, marginBottom: 14, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "10px 16px" }}>
                <Info label="Classement">{[a.collection, a.famille, a.categorie, a.sousCategorie].filter(Boolean).join(" › ") || "Non classé"}</Info>
                <Info label="Type / marque / modèle">{[a.typeArticle, a.marque, a.modele, a.qualite].filter(Boolean).join(" · ") || "—"}</Info>
                <Info label="Créé le">{dateSeule(a.creeLe)}</Info>
                <Info label="Stock réel / disponible">{nb(a.reel)} / {nb(a.disponible)} {a.unite}</Info>
                <Info label="Cumul acheté">{nb(a.cumulAchete)}</Info>
                <Info label="Cumul vendu">{nb(a.cumulVendu)}</Info>
                <Info label="Dernier achat">{dateSeule(a.dernierAchat)}</Info>
                <Info label="Dernière vente">{dateSeule(a.derniereVente)}</Info>
                {"dernierCoutAchat" in a && <Info label="Dernier prix d'achat HT">{dt3(a.dernierCoutAchat)}</Info>}
                {"cmp" in a && <Info label="CMUP HT">{dt3(a.cmp)}</Info>}
                <Info label="Prix de vente">{dt3(a.prixVente)}</Info>
                {a.prixGros !== null && a.prixGros !== undefined && <Info label="Prix de gros (revendeurs)">{dt3(a.prixGros)}</Info>}
                {a.promo && (
                  <Info label="Prix promo en cours">
                    <b style={{ color: "#dc2626" }}>{dt3(a.promo.prix)}</b>
                    <span className="at-muted" style={{ fontSize: 12 }}> jusqu'au {String(a.promo.dateFin).split("-").reverse().join("/")}{a.promo.libelle ? ` · ${a.promo.libelle}` : ""}</span>
                  </Info>
                )}
              </div>

              {/* Stock par boutique */}
              <div className="d-flex flex-wrap align-items-end gap-2 mb-2">
                <div>
                  <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Ventes du</label>
                  <input type="date" className="form-control-modern" value={du} onChange={(e) => e.target.value && changer(setDu)(e.target.value)} />
                </div>
                <div>
                  <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>au</label>
                  <input type="date" className="form-control-modern" value={au} onChange={(e) => e.target.value && changer(setAu)(e.target.value)} />
                </div>
                <div className="text-muted small" style={{ paddingBottom: 8 }}>Du {dateCourte(du)} au {dateCourte(au)} · Sans réservation</div>
                <div className="ms-auto">
                  {peutTransferer && !transfert && (
                    <button type="button" className="btn-modern btn-modern-outline" onClick={ouvrirTransfert}><FaExchangeAlt /> Transférer le stock</button>
                  )}
                </div>
              </div>
              {fiche.sansReference && <div className="at-hint mb-2">Article sans référence : les autres boutiques ne peuvent pas être reliées à lui.</div>}
              <div className="card-modern at-table-wrap" style={{ marginBottom: 14 }}>
                <table className="at-table">
                  <thead><tr><th>Boutique ou dépôt</th><th className="text-end">Stock réel</th><th className="text-end">Disponible</th><th className="text-end">Qté vendue</th></tr></thead>
                  <tbody>
                    {fiche.boutiques.map((l) => (
                      <tr key={l.stockId} onClick={() => changer(setPortee)(l.courante ? "" : String(l.boutique._id))} style={{ cursor: "pointer", background: ligneSelectionnee(l) ? "var(--primary-light)" : undefined }}
                        title="Voir les mouvements de cette boutique">
                        <td>{ligneSelectionnee(l) ? "▸ " : ""}{l.boutique.nom}{l.courante && <span className="text-muted small"> (cet article)</span>}</td>
                        <td className="text-end at-num">{nb(l.reel)}</td><td className="text-end at-num">{nb(l.disponible)}</td><td className="text-end at-num"><b>{nb(l.vendu)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr onClick={() => changer(setPortee)("toutes")} style={{ cursor: "pointer", background: portee === "toutes" ? "var(--primary-light)" : "var(--gray-50)", fontWeight: 800 }} title="Vue globale : mouvements de toutes les boutiques">
                      <td>{portee === "toutes" ? "▸ " : ""}Total global</td>
                      <td className="text-end at-num">{nb(fiche.total.reel)}</td><td className="text-end at-num">{nb(fiche.total.disponible)}</td><td className="text-end at-num">{nb(fiche.total.vendu)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Transfert prérempli */}
              {transfert && (
                <form onSubmit={validerTransfert} className="card-modern" style={{ padding: 14, marginBottom: 14 }}>
                  <div className="fw-bold mb-2">Transférer : {a.reference ? `${a.reference} · ` : ""}{a.designation}</div>
                  <div className="row g-2 align-items-end">
                    <div className="col-6 col-md-3">
                      <label className="form-label">De</label>
                      <select className="form-control-modern" value={transfert.source} onChange={(e) => setTransfert({ ...transfert, source: e.target.value })}>
                        {fiche.boutiques.map((l) => <option key={l.stockId} value={String(l.boutique._id)}>{l.boutique.nom} ({nb(l.reel)})</option>)}
                      </select>
                    </div>
                    <div className="col-6 col-md-3">
                      <label className="form-label">Vers</label>
                      <select className="form-control-modern" value={transfert.destination} onChange={(e) => setTransfert({ ...transfert, destination: e.target.value })}>
                        {boutiquesUser.filter((b) => String(b._id) !== transfert.source).map((b) => <option key={b._id} value={String(b._id)}>{b.nom}</option>)}
                      </select>
                    </div>
                    <div className="col-4 col-md-2">
                      <label className="form-label">Quantité</label>
                      <input type="number" min="1" step="1" max={ficheSource?.reel || undefined} required className="form-control-modern" value={transfert.quantite} onChange={(e) => setTransfert({ ...transfert, quantite: e.target.value })} />
                    </div>
                    <div className="col-8 col-md-4">
                      <label className="form-label">Motif</label>
                      <input className="form-control-modern" value={transfert.motif} onChange={(e) => setTransfert({ ...transfert, motif: e.target.value })} placeholder="Facultatif" />
                    </div>
                  </div>
                  <div className="d-flex gap-2 justify-content-end mt-2">
                    <button type="button" className="btn-modern btn-modern-outline" onClick={() => setTransfert(null)}>Annuler</button>
                    <button type="submit" className="btn-modern btn-modern-primary" disabled={envoi || !transfert.destination || transfert.source === transfert.destination}>
                      <FaExchangeAlt /> {envoi ? "Transfert…" : "Valider le transfert"}
                    </button>
                  </div>
                </form>
              )}

              {/* Historique */}
              <Tabs tabs={ONGLETS} value={onglet} onChange={(k) => { setOnglet(k); setPage(1); setHist(null); setMouvement(""); }} />
              <div className="d-flex flex-wrap align-items-end gap-2 my-2">
                <input className="form-control-modern" style={{ maxWidth: 280 }} placeholder="Rechercher : client, fournisseur, n° de document, personne…" value={q} onChange={(e) => changer(setQ)(e.target.value)} />
                {onglet === "journal" && (
                  <select className="form-control-modern" style={{ maxWidth: 240 }} value={mouvement} onChange={(e) => changer(setMouvement)(e.target.value)}>
                    <option value="">Tous les mouvements</option>
                    {Object.entries(MOUVEMENTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                )}
                <label className="small d-flex align-items-center gap-1" style={{ paddingBottom: 8 }}>
                  <input type="checkbox" checked={toutesDates} onChange={(e) => changer(setToutesDates)(e.target.checked)} /> Depuis la création
                </label>
                <span className="text-muted small ms-auto" style={{ paddingBottom: 8 }}>
                  {toutesDates ? "Depuis la création" : `Du ${dateCourte(du)} au ${dateCourte(au)}`} · {nomPortee}
                </span>
              </div>
              <div className="card-modern at-table-wrap">
                <table className="at-table">
                  <thead><tr>{cols.map(([t, , right]) => <th key={t} className={right ? "text-end" : ""}>{t}</th>)}</tr></thead>
                  <tbody>
                    {chargement && !hist && <tr><td colSpan={cols.length} className="at-empty">Chargement…</td></tr>}
                    {hist && hist.lignes.length === 0 && <tr><td colSpan={cols.length} className="at-empty">Aucune ligne pour cette période</td></tr>}
                    {(hist?.lignes || []).map((l) => (
                      <tr key={l._id} onDoubleClick={() => ouvrir(l)} style={{ cursor: l.documentId ? "pointer" : undefined, opacity: chargement ? 0.6 : 1 }}
                        title={l.documentId ? "Double-clic : ouvrir le justificatif" : undefined}>
                        {cols.map(([t, f, right], j) => <td key={t} className={right ? "text-end at-num" : ""}>{j === 0 && l.documentId && <BoutonOuvrir onClick={() => ouvrir(l)} titre="Ouvrir le justificatif" />}{f(l)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                  {pied && hist?.total > 0 && (
                    <tfoot>
                      <tr style={{ fontWeight: 800, background: "var(--gray-50)" }}>
                        {cols.map(([t, , right], i) => <td key={t} className={right ? "text-end at-num" : ""}>{i === 0 ? `Total (${hist.total} ligne${hist.total > 1 ? "s" : ""})` : (pied[t] ?? "")}</td>)}
                      </tr>
                    </tfoot>
                  )}
                </table>
                <Pager data={hist} limit={limit} setLimit={setLimit} setPage={setPage} />
              </div>
              {hist?.tronque && <div className="at-hint mt-1">Seules les 5 000 opérations les plus récentes sont prises en compte : réduisez la période.</div>}
              {onglet === "transferts" && <div className="at-hint mt-1">Les transferts SAFITECK sont reçus aussitôt : rien ne reste en transit.</div>}
            </>
          )}
        </Modal.Body>
      </Modal>
      {factureAchat && (
        <FactureAchatView id={factureAchat} params={{}} canValidate={false} canCancel={false} onClose={() => setFactureAchat(null)} onChanged={() => {}} onEdit={() => {}} />
      )}
    </>
  );
};

export default FicheArticle;
