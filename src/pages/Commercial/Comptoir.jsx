import { useEffect, useRef, useState } from "react";
import { FaCashRegister, FaTrash, FaPlus, FaMinus, FaPrint, FaCheckCircle, FaReceipt, FaCoins, FaPen, FaUndo, FaWallet, FaLockOpen, FaSlidersH } from "react-icons/fa";
import { Link } from "react-router-dom";
import {
  getArticlesComptoir, getFavorisComptoir, venteComptoir, getComptoirJour, getParametresVente, nouvelleCleVente, MODES_REGLEMENT, MODE_CREDIT, modeLabel, getSolde,
} from "../../api/ventes";
import { getStockReferentiels } from "../../api/stock";
import ProduitForm from "../Stock/ProduitForm";
import RetourClientModal from "../../components/commercial/RetourClientModal";
import GrilleComptoirModal from "../../components/commercial/GrilleComptoirModal";
import { getCaisseCourante, ouvrirCaisse } from "../../api/caisse";
import BienDemarrer from "../../components/commercial/BienDemarrer";
import { useAuth } from "../../context/AuthContext";
import { isGlobalView } from "../../utils/boutiqueStorage";
import { Page, PageHeader, Alert, Card, Table, Kpi, IconBtn } from "../../components/atelier/ui";
import { tnd, errMsg, nomArticle } from "../../utils/atelier";
import { ClientPicker } from "../../components/commercial/commun";
import { calcLigne, calcTotaux, baseCommerce, prixVersBase } from "../../components/commercial/calculs";
import { imprimerTicket, imprimerDocument } from "../../components/commercial/imprimer";
import { ScanButton } from "../../components/common/ScanCode";

// ============================================================
// ✅ Vente comptoir : panier → encaissement → ticket
// Le ticket est validé (sortie de stock au coût CMP/FIFO) et encaissé
// en une seule opération. Sans client : « Client comptoir ».
// ============================================================
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const AUTO_PRINT_KEY = "comptoirImpressionAuto";
const lireAutoPrint = () => { try { return localStorage.getItem(AUTO_PRINT_KEY) !== "0"; } catch { return true; } };

const Comptoir = () => {
  const { hasPermission } = useAuth();
  const voirMarge = hasPermission("ventes") || hasPermission("rapports");
  const lectureSeule = isGlobalView();
  const [params, setParams] = useState(null);
  const [search, setSearch] = useState("");
  const [resultats, setResultats] = useState([]);
  const [panier, setPanier] = useState([]);
  const [client, setClient] = useState(null);
  const [mixte, setMixte] = useState(false);
  const [mode, setMode] = useState("ESPECES");
  const [recu, setRecu] = useState("");
  const [paiements, setPaiements] = useState([{ mode: "ESPECES", montant: "" }, { mode: "CARTE", montant: "" }]);
  const [cle, setCle] = useState(() => nouvelleCleVente());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [derniere, setDerniere] = useState(null);
  const [jour, setJour] = useState(null);
  const [autoPrint, setAutoPrint] = useState(lireAutoPrint);
  const searchRef = useRef(null);
  const peutCreer = hasPermission("stock");
  const [inconnu, setInconnu] = useState(null);      // code scanné sans article
  const [creation, setCreation] = useState(null);    // { code, referentiels } : nouveau produit
  const [retour, setRetour] = useState(false);
  const [credit, setCredit] = useState(0);           // crédit du client choisi (avoirs, avances)

  const prixSaisis = baseCommerce(params);
  const prixDe = (a) => prixVersBase(a.prix, params, prixSaisis, a.tauxTVA ?? params?.tauxTVA ?? 19);
  const tva = Number(params?.tauxTVA ?? 19);
  const tot = calcTotaux(panier, prixSaisis);
  const recuTotal = mixte ? r3(paiements.reduce((s, p) => s + (Number(p.montant) || 0), 0)) : (recu === "" ? tot.net : Number(recu) || 0);
  const especes = mixte ? paiements.filter((p) => p.mode === "ESPECES").reduce((s, p) => s + (Number(p.montant) || 0), 0) : (mode === "ESPECES" ? recuTotal : 0);
  const rendu = r3(Math.max(0, recuTotal - tot.net));
  const manque = r3(Math.max(0, tot.net - recuTotal));

  const [caisse, setCaisse] = useState(undefined); // undefined = inconnu, null = fermée
  const [caisseInfo, setCaisseInfo] = useState({ fondPropose: 0, dejaFermee: false });
  const [fond, setFond] = useState("");
  const [favoris, setFavoris] = useState(null); // ✅ grille de la caisse
  const [grillePerso, setGrillePerso] = useState(false); // grille choisie par la boutique (sinon : plus vendus)
  const [configGrille, setConfigGrille] = useState(false);
  const peutConfigGrille = hasPermission("ventes");
  const chargerFavoris = (videSiErreur = false) => getFavorisComptoir()
    .then((r) => { setFavoris(r.data.data || []); setGrillePerso(!!r.data.perso); })
    .catch(() => { if (videSiErreur) setFavoris([]); });
  const peutCaisse = hasPermission("caisse");
  const loadJour = () => {
    getComptoirJour().then((r) => setJour(r.data.data)).catch(() => {});
    chargerFavoris(true);
    getCaisseCourante().then((r) => {
      setCaisse(r.data.data ? { numero: r.data.data.numero, theorique: r.data.data.calcul?.theorique } : null);
      setCaisseInfo({ fondPropose: Number(r.data.derniere?.fondLaisse) || 0, dejaFermee: !!r.data.dejaFermee });
    }).catch(() => {});
  };
  // ✅ Ouverture de la caisse sans quitter l'écran (fond proposé = fond laissé à la dernière fermeture)
  const ouvrirLaCaisse = async () => {
    setBusy(true);
    try {
      await ouvrirCaisse({ fondInitial: fond === "" ? caisseInfo.fondPropose : Number(fond) || 0 });
      setMsg({ type: "success", text: "Caisse ouverte" });
      setFond("");
      loadJour();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };
  useEffect(() => {
    getParametresVente().then((r) => setParams(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
    loadJour();
  }, []);
  const terme = search.trim();
  useEffect(() => {
    if (terme.length < 1) return undefined;
    const t = setTimeout(() => getArticlesComptoir(terme).then((r) => setResultats(r.data.data || [])).catch(() => setResultats([])), 200);
    return () => clearTimeout(t);
  }, [terme]);
  const visibles = terme ? resultats : [];

  // ✅ Crédit client : proposé comme moyen de paiement
  useEffect(() => {
    if (!client?.id) return undefined;
    let actif = true;
    getSolde(client.id).then((r) => { if (actif) setCredit(Number(r.data.data?.creditDisponible) || 0); }).catch(() => {});
    return () => { actif = false; };
  }, [client?.id]);
  const creditClient = client?.id ? credit : 0;
  const modes = [...MODES_REGLEMENT, ...(creditClient > 0 ? [MODE_CREDIT] : [])];

  const ajouter = (a) => {
    setPanier((p) => {
      const i = p.findIndex((l) => l.stock === a._id);
      if (i >= 0) return p.map((l, j) => (j === i ? { ...l, quantite: Number(l.quantite) + 1 } : l));
      return [...p, { type: "article", stock: a._id, designation: a.designation, code: a.code, dispo: a.quantite, quantite: 1, prixUnitaire: prixDe(a), remisePct: 0, tauxTVA: a.tauxTVA ?? tva }];
    });
    setSearch("");
    setResultats([]);
    searchRef.current?.focus();
  };
  const ajouterLibre = () => setPanier((p) => [...p, { type: "libre", designation: "", quantite: 1, prixUnitaire: 0, remisePct: 0, tauxTVA: tva }]);
  const setLigne = (i, patch) => setPanier((p) => p.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  // Douchette (code + Entrée) ou caméra : ajoute directement l'article
  const chercherCode = async (code) => {
    const c = String(code || "").trim();
    if (!c) return;
    try {
      const r = await getArticlesComptoir(c);
      const list = r.data.data || [];
      const exact = list.find((a) => a.code && a.code.toLowerCase() === c.toLowerCase());
      if (exact || list.length === 1) ajouter(exact || list[0]);
      else if (!list.length) { setSearch(c); setInconnu(c); } // ✅ code inconnu : proposer de créer le produit
      else { setSearch(c); setResultats(list); }
    } catch (err) { setMsg({ text: errMsg(err) }); }
  };
  const onSearchKey = (e) => {
    if (e.key !== "Enter" || !terme) return;
    e.preventDefault();
    chercherCode(terme);
  };

  const creerProduit = async (code) => {
    try {
      const r = await getStockReferentiels();
      setCreation({ code, referentiels: r.data.data });
      setInconnu(null);
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };
  // Produit créé depuis le comptoir : ajouté directement au panier
  const produitCree = (st) => {
    setCreation(null);
    chargerFavoris();
    if (st) ajouter({ _id: st._id, designation: nomArticle(st), code: st.code || "", quantite: st.quantite, prix: Number(st.prixVente ?? st.prixIndicatif) || 0, tauxTVA: st.tauxTVA ?? null });
  };

  const reinitialiser = () => {
    setPanier([]); setClient(null); setRecu(""); setMixte(false); setMode("ESPECES"); setInconnu(null);
    setPaiements([{ mode: "ESPECES", montant: "" }, { mode: "CARTE", montant: "" }]);
    setCle(nouvelleCleVente());
    searchRef.current?.focus();
  };

  const encaisser = async () => {
    if (!panier.length) { setMsg({ text: "Le panier est vide" }); return; }
    if (panier.some((l) => l.type === "libre" && !String(l.designation).trim())) { setMsg({ text: "Désignation obligatoire pour une ligne libre" }); return; }
    // ✅ Client choisi : montant reçu obligatoire (évite « vide = payé en entier » sur un acompte)
    if (client && !mixte && recu === "") { setMsg({ text: "Client choisi : saisissez le montant reçu (« Compte juste » = total, 0 = vente à crédit)." }); return; }
    if (!client && manque > 0) { setMsg({ text: `Il manque ${tnd(manque)}. Choisissez un client pour vendre à crédit.` }); return; }
    if (rendu > 0 && rendu > r3(especes)) { setMsg({ text: "Seules les espèces peuvent dépasser le total (monnaie rendue)." }); return; }
    const parCredit = mixte ? paiements.filter((p) => p.mode === "AVOIR").reduce((s, p) => s + (Number(p.montant) || 0), 0) : (mode === "AVOIR" ? recuTotal : 0);
    if (parCredit > creditClient + 0.0005) { setMsg({ text: `Crédit client insuffisant : ${tnd(creditClient)} disponible` }); return; }
    setBusy(true); setMsg(null);
    try {
      const body = {
        client: client?.id || undefined,
        prixSaisis,
        lignes: panier.map((l) => ({
          type: l.type, stock: l.stock || null, designation: l.type === "libre" ? l.designation : "",
          quantite: Number(l.quantite), prixUnitaire: Number(l.prixUnitaire), remisePct: Number(l.remisePct) || 0, tauxTVA: Number(l.tauxTVA) || 0,
        })),
        paiements: mixte
          ? paiements.filter((p) => Number(p.montant) > 0).map((p) => ({ mode: p.mode, montant: Number(p.montant) }))
          : (recuTotal > 0 ? [{ mode, montant: recuTotal }] : []),
      };
      const r = await venteComptoir(body, cle);
      const d = r.data.data;
      setDerniere(d);
      if (autoPrint) imprimerTicket(d.ticket, { params, recu: d.recu, rendu: d.rendu });
      reinitialiser();
      loadJour();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const toggleAutoPrint = (v) => { setAutoPrint(v); try { localStorage.setItem(AUTO_PRINT_KEY, v ? "1" : "0"); } catch { /* ignoré */ } };

  return (
    <Page>
      <PageHeader icon={<FaCashRegister />} title="Vente comptoir" subtitle="Ajoutez les articles, encaissez : le stock et la caisse se mettent à jour tout seuls">
        {!lectureSeule && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setRetour(true)}><FaUndo /> Retour client</button>}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      {lectureSeule && <Alert type="warning" msg="Vue « Toutes les boutiques » : choisissez une boutique pour vendre." />}
      {!lectureSeule && caisse === null && (
        <div className={`at-alert ${params?.commerce?.caisseObligatoire ? "at-alert-danger" : "at-alert-warning"} mb-3`} role="status">
          <span>
            {params?.commerce?.caisseObligatoire
              ? "Caisse fermée : les paiements en espèces sont refusés."
              : "Caisse fermée : les espèces ne seront comptées dans aucune caisse."}
          </span>
          {peutCaisse ? (
            <span className="d-flex align-items-center gap-2 flex-wrap">
              <label htmlFor="fond-caisse" className="at-muted" style={{ fontSize: 13 }}>Fond de caisse</label>
              <input id="fond-caisse" type="number" min="0" step="0.001" className="form-control-modern" style={{ width: 110, height: 34 }}
                placeholder={String(caisseInfo.fondPropose)} value={fond} onChange={(e) => setFond(e.target.value)} />
              <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={ouvrirLaCaisse}><FaLockOpen /> Ouvrir la caisse</button>
            </span>
          ) : <span className="at-muted" style={{ fontSize: 13 }}>Demandez au responsable d'ouvrir la caisse.</span>}
        </div>
      )}
      {!lectureSeule && favoris && jour && (
        <BienDemarrer
          produits={favoris.length}
          ventes={favoris.some((a) => a.vendu) || Number(jour.totaux?.nombre) > 0}
          caisseFermee={caisseInfo.dejaFermee}
          avecCaisse={peutCaisse}
          onProduit={peutCreer ? () => creerProduit("") : null}
          onVente={() => searchRef.current?.focus()}
        />
      )}
      {caisse && <div className="at-muted mb-2">Caisse <b>{caisse.numero}</b> ouverte · espèces théoriques {tnd(caisse.theorique)}</div>}

      {derniere && (
        <div className="at-alert at-alert-success" role="status">
          <span>
            <FaCheckCircle /> Vente <b>{derniere.ticket.numero}</b> : {tnd(derniere.ticket.netAPayer)}
            {derniere.rendu > 0 && <> · <b>Rendre {tnd(derniere.rendu)}</b></>}
            {derniere.reste > 0 && <> · reste dû {tnd(derniere.reste)}</>}
          </span>
          <span className="d-flex gap-2">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerTicket(derniere.ticket, { params, recu: derniere.recu, rendu: derniere.rendu })}><FaPrint /> Ticket</button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerDocument(derniere.ticket, params)}><FaPrint /> A4</button>
            <button type="button" className="at-alert-close" onClick={() => setDerniere(null)} aria-label="Fermer">×</button>
          </span>
        </div>
      )}

      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <Card title="Panier" icon={<FaReceipt />}>
            <div className="at-picker mb-3">
              <div className="scan-group">
                <input ref={searchRef} autoFocus className="form-control-modern" placeholder="Scanner ou écrire le code, ou chercher par nom…"
                  value={search} disabled={lectureSeule} onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchKey} />
                <ScanButton disabled={lectureSeule} onScan={chercherCode} />
              </div>
              {visibles.length > 0 && (
                <div className="at-picker-list">
                  {visibles.map((a) => (
                    <div key={a._id} role="button" className="at-picker-item" onClick={() => ajouter(a)}>
                      <b>{a.designation}</b>{a.code ? ` · ${a.code}` : ""} — {tnd(prixDe(a))}
                      <span className="at-muted"> (stock {a.quantite})</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {inconnu && (
              <div className="at-alert at-alert-warning mb-2" role="status">
                <span>Aucun article pour le code <b>{inconnu}</b>.</span>
                <span className="d-flex gap-2">
                  {peutCreer && <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => creerProduit(inconnu)}><FaPlus /> Créer ce produit</button>}
                  <button type="button" className="at-alert-close" onClick={() => setInconnu(null)} aria-label="Fermer">×</button>
                </span>
              </div>
            )}
            {!terme && !lectureSeule && favoris && peutConfigGrille && (
              <div className="d-flex justify-content-between align-items-center mb-2" style={{ fontSize: 12 }}>
                <span className="at-muted">{grillePerso ? "Produits choisis" : "Produits les plus vendus"}</span>
                <button type="button" className="at-link" onClick={() => setConfigGrille(true)}><FaSlidersH /> Personnaliser</button>
              </div>
            )}
            {!terme && !lectureSeule && favoris && favoris.length > 0 && (
              <div className="comptoir-grille mb-3" aria-label="Produits les plus vendus">
                {favoris.map((a) => (
                  <button key={a._id} type="button" className="comptoir-tuile" onClick={() => ajouter(a)}
                    title={`${a.designation} — stock ${a.quantite}`}>
                    <span className="comptoir-tuile-nom">{a.designation}</span>
                    <span className="comptoir-tuile-prix">{tnd(prixDe(a))}</span>
                    <span className="comptoir-tuile-stock" style={{ color: Number(a.quantite) > 0 ? undefined : "#ef4444" }}>Stock {a.quantite}</span>
                  </button>
                ))}
              </div>
            )}
            {!terme && !lectureSeule && favoris && favoris.length === 0 && (
              <div className="at-muted mb-2">
                Aucun produit à vendre pour l'instant.{" "}
                {peutCreer ? <button type="button" className="at-link" onClick={() => creerProduit("")}>Ajouter un produit</button> : <Link to="/stock">Voir les produits</Link>}
              </div>
            )}
            {panier.length === 0 && favoris?.length > 0 && <div className="at-muted mb-2">Touchez un produit, ou scannez / recherchez un article.</div>}
            {panier.map((l, i) => {
              const total = calcLigne(l, prixSaisis).ttc;
              const depasse = l.type === "article" && Number(l.quantite) > Number(l.dispo);
              return (
                <div key={i} className="at-line" style={{ gridTemplateColumns: "minmax(120px, 1fr) auto 86px 64px 96px 32px", alignItems: "center" }}>
                  <div>
                    {l.type === "libre"
                      ? <input className="form-control-modern" placeholder="Désignation (service…)" value={l.designation} onChange={(e) => setLigne(i, { designation: e.target.value })} />
                      : <><b>{l.designation}</b>{l.code ? <span className="at-muted"> · {l.code}</span> : null}{depasse && <div style={{ color: "#ef4444", fontSize: 12 }}>Stock disponible : {l.dispo}</div>}</>}
                  </div>
                  <div className="d-flex align-items-center gap-1">
                    <IconBtn title="Moins" onClick={() => setLigne(i, { quantite: Math.max(1, Number(l.quantite) - 1) })}><FaMinus /></IconBtn>
                    <input type="number" min="1" step="1" className="form-control-modern" style={{ width: 56, textAlign: "center" }} aria-label="Quantité"
                      value={l.quantite} onChange={(e) => setLigne(i, { quantite: e.target.value })} />
                    <IconBtn title="Plus" onClick={() => setLigne(i, { quantite: Number(l.quantite) + 1 })}><FaPlus /></IconBtn>
                  </div>
                  <div><input type="number" min="0" step="0.001" className="form-control-modern" aria-label={`Prix ${prixSaisis}`} title={`Prix unitaire ${prixSaisis}`} value={l.prixUnitaire} onChange={(e) => setLigne(i, { prixUnitaire: e.target.value })} /></div>
                  <div><input type="number" min="0" max="100" step="1" className="form-control-modern" aria-label="Remise %" title="Remise %" placeholder="%" value={l.remisePct} onChange={(e) => setLigne(i, { remisePct: e.target.value })} /></div>
                  <div className="at-num" style={{ textAlign: "right", fontWeight: 600 }}>{tnd(total)}</div>
                  <div><IconBtn title="Retirer" tone="danger" onClick={() => setPanier((p) => p.filter((_, j) => j !== i))}><FaTrash /></IconBtn></div>
                </div>
              );
            })}
            <div className="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-2">
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={ajouterLibre} disabled={lectureSeule}><FaPen /> Ligne libre (service)</button>
              <span className="at-muted">Prix saisis {prixSaisis} · HT {tnd(tot.ht)} · TVA {tnd(tot.tva)}</span>
            </div>
          </Card>
        </div>

        <div className="col-12 col-lg-5">
          <Card title="Encaissement" icon={<FaCoins />}>
            <div className="mb-3">
              <label className="form-label">Client (facultatif — obligatoire pour une vente à crédit)</label>
              <ClientPicker value={client?.id} label={client?.label} onChange={(id, label) => {
                setClient(id ? { id, label } : null);
                if (id === client?.id) return; // simple modification de la fiche : on garde crédit et mode
                setCredit(0);
                if (mode === "AVOIR") setMode("ESPECES");
              }} />
              {creditClient > 0 && (
                <div className="at-muted mt-1" style={{ fontSize: 13 }}>
                  <FaWallet /> Crédit disponible : <b>{tnd(creditClient)}</b>{" "}
                  <button type="button" className="at-link" onClick={() => { setMixte(false); setMode("AVOIR"); setRecu(String(Math.min(creditClient, tot.net))); }}>Utiliser</button>
                </div>
              )}
            </div>
            <div className="d-flex justify-content-between align-items-baseline mb-3">
              <span className="at-stat-label">Total à payer</span>
              <span style={{ fontSize: 30, fontWeight: 700 }}>{tnd(tot.net)}</span>
            </div>

            <div className="form-check form-switch mb-2">
              <input id="mixte" type="checkbox" role="switch" className="form-check-input" checked={mixte} onChange={(e) => setMixte(e.target.checked)} />
              <label htmlFor="mixte" className="form-check-label" style={{ fontSize: 13.5 }}>Paiement mixte (plusieurs modes)</label>
            </div>
            {!mixte ? (
              <>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {modes.filter(([v]) => !["AUTRE", "TRAITE"].includes(v)).map(([v, l]) => (
                    <button key={v} type="button" className={`btn-modern btn-sm ${mode === v ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => setMode(v)}>{l}</button>
                  ))}
                </div>
                <label className="form-label">{mode === "ESPECES" ? "Montant reçu" : mode === "AVOIR" ? `Montant pris sur le crédit (max ${tnd(creditClient)})` : "Montant payé"}</label>
                <input type="number" min="0" step="0.001" className="form-control-modern mb-2" placeholder={client ? "Montant obligatoire" : String(tot.net)}
                  value={recu} onChange={(e) => setRecu(e.target.value)} />
                {mode === "ESPECES" && (
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    {[5, 10, 20, 50].map((b) => (
                      <button key={b} type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRecu(String(r3(Number(recu || 0) + b)))}>+{b}</button>
                    ))}
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRecu(client ? String(tot.net) : "")}>Compte juste</button>
                  </div>
                )}
              </>
            ) : (
              paiements.map((p, i) => (
                <div key={i} className="d-flex gap-2 mb-2">
                  <select className="form-control-modern" value={p.mode} onChange={(e) => setPaiements((ps) => ps.map((x, j) => (j === i ? { ...x, mode: e.target.value } : x)))}>
                    {modes.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <input type="number" min="0" step="0.001" className="form-control-modern" placeholder="Montant" value={p.montant}
                    onChange={(e) => setPaiements((ps) => ps.map((x, j) => (j === i ? { ...x, montant: e.target.value } : x)))} />
                </div>
              ))
            )}

            <div className="d-flex justify-content-between mt-2">
              <span>Reçu</span><b>{tnd(recuTotal)}</b>
            </div>
            {rendu > 0 && <div className="d-flex justify-content-between" style={{ fontSize: 18, color: "#10b981" }}><span>À rendre</span><b>{tnd(rendu)}</b></div>}
            {manque > 0 && <div className="d-flex justify-content-between" style={{ color: "#ef4444" }}><span>{client ? "Reste à crédit" : "Manque"}</span><b>{tnd(manque)}</b></div>}

            <button type="button" className="btn-modern btn-modern-primary w-100 mt-3" style={{ padding: "14px 0", fontSize: 17 }}
              disabled={busy || lectureSeule || !panier.length} onClick={encaisser}>
              <FaCashRegister /> {busy ? "Enregistrement…" : `Encaisser ${tnd(tot.net)}`}
            </button>
            <div className="d-flex justify-content-between align-items-center mt-2">
              <div className="form-check">
                <input id="autoprint" type="checkbox" className="form-check-input" checked={autoPrint} onChange={(e) => toggleAutoPrint(e.target.checked)} />
                <label htmlFor="autoprint" className="form-check-label" style={{ fontSize: 13 }}>Imprimer le ticket automatiquement</label>
              </div>
              {panier.length > 0 && <button type="button" className="at-link" onClick={reinitialiser}>Vider le panier</button>}
            </div>
          </Card>
        </div>
      </div>

      {jour && (
        <>
          <div className="row g-3 mt-1 mb-3">
            <div className="col-6 col-lg-3"><Kpi tone="primary" label="Tickets du jour" value={jour.totaux.nombre} /></div>
            <div className="col-6 col-lg-3"><Kpi tone="success" label="Ventes du jour TTC" value={tnd(jour.totaux.ttc)} hint={`HT ${tnd(jour.totaux.ht)}`} /></div>
            {voirMarge && <div className="col-6 col-lg-3"><Kpi tone="info" label="Marge sur articles" value={tnd(jour.totaux.margeArticles)} hint={`Coût ${tnd(jour.totaux.coutArticles)}`} /></div>}
            <div className="col-6 col-lg-3"><Kpi tone="gray" label="Encaissé par mode" value={tnd(Object.values(jour.totaux.parMode).reduce((s, v) => s + v, 0))}
              hint={Object.entries(jour.totaux.parMode).map(([m, v]) => `${modeLabel(m)} ${tnd(v)}`).join(" · ") || "—"} /></div>
          </div>
          <Table rows={jour.tickets} empty="Aucune vente aujourd'hui" cols={[
            { label: "N°", render: (t) => <b>{t.numero}</b> },
            { label: "Heure", render: (t) => new Date(t.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) },
            { label: "Client", render: (t) => t.clientSnapshot?.nom || "—" },
            { label: "Articles", right: true, render: (t) => t.nbArticles },
            { label: "Total TTC", right: true, render: (t) => <b>{tnd(t.netAPayer)}</b> },
            { label: "Avoirs", right: true, render: (t) => (t.montantAvoirs ? tnd(t.montantAvoirs) : "—") },
          ]} />
        </>
      )}
      <style>{`
        .comptoir-grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(128px, 1fr)); gap: 8px; }
        .comptoir-tuile { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-height: 86px; padding: 10px 12px;
          border: 1px solid var(--border, #e2e8f0); border-radius: 12px; background: var(--surface, #fff); color: inherit; text-align: left;
          cursor: pointer; transition: border-color .15s, box-shadow .15s, transform .05s; }
        .comptoir-tuile:hover { border-color: var(--primary, #0f766e); box-shadow: 0 2px 8px rgba(15, 23, 42, .08); }
        .comptoir-tuile:active { transform: scale(.98); }
        .comptoir-tuile:focus-visible { outline: 2px solid var(--primary, #0f766e); outline-offset: 2px; }
        .comptoir-tuile-nom { font-weight: 600; font-size: 13.5px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: break-word; }
        .comptoir-tuile-prix { font-weight: 700; font-size: 15px; margin-top: auto; }
        .comptoir-tuile-stock { font-size: 11.5px; opacity: .7; }
      `}</style>
      {creation && (
        <ProduitForm
          referentiels={creation.referentiels}
          codeInitial={creation.code}
          onClose={() => setCreation(null)}
          onSaved={produitCree}
        />
      )}
      {configGrille && (
        <GrilleComptoirModal actuels={favoris || []} perso={grillePerso} onClose={() => setConfigGrille(false)}
          onSaved={() => { setConfigGrille(false); chargerFavoris(); }} />
      )}
      {retour && (
        <RetourClientModal
          params={params}
          onClose={() => setRetour(false)}
          onDone={(r) => { setRetour(false); setMsg({ type: "success", text: r.message }); loadJour(); }}
        />
      )}
    </Page>
  );
};

export default Comptoir;
