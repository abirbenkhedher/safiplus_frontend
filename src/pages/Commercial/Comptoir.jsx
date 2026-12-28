import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaCashRegister, FaTrash, FaPlus, FaMinus, FaPrint, FaCheckCircle, FaReceipt, FaCoins, FaPen, FaUndo, FaWallet, FaLockOpen, FaSlidersH, FaExpand, FaCompress, FaBars, FaKeyboard } from "react-icons/fa";
import { Link } from "react-router-dom";
import {
  getArticlesComptoir, getFavorisComptoir, venteComptoir, getComptoirJour, getParametresVente, nouvelleCleVente, MODES_REGLEMENT, MODE_CREDIT, modeLabel, getSolde,
} from "../../api/ventes";
import { getStockReferentiels, getAutresBoutiques } from "../../api/stock";
import { getClient } from "../../api/clients";
import ProduitForm from "../Stock/ProduitForm";
import RetourClientModal from "../../components/commercial/RetourClientModal";
import GrilleComptoirModal from "../../components/commercial/GrilleComptoirModal";
import { getCaisseCourante, ouvrirCaisse } from "../../api/caisse";
import BienDemarrer from "../../components/commercial/BienDemarrer";
import { useAuth } from "../../context/AuthContext";
import { isGlobalView } from "../../utils/boutiqueStorage";
import { Page, PageHeader, Alert, Card, Table, Kpi, IconBtn } from "../../components/atelier/ui";
import { tnd, errMsg, nomArticle } from "../../utils/atelier";
import { ClientPicker, CommercialSelect } from "../../components/commercial/commun";
import { calcLigne, calcTotaux, baseCommerce, prixVersBase } from "../../components/commercial/calculs";
import { imprimerTicket, imprimerDocument } from "../../components/commercial/imprimer";
import { ScanButton } from "../../components/common/ScanCode";
import { ChampNum } from "../../components/commercial/PaveNumerique";
import ImprimantePosteModal from "../../components/commercial/ImprimantePosteModal";
import { lireReglagesPoste, ouvrirTiroirPoste } from "../../components/commercial/imprimanteTicket";
import "../../styles/caisse-tactile.css";
import { raccourcisDe, useRaccourcis, libelleTouche, fenetreOuverte } from "../../utils/raccourcis";

// ============================================================
// ✅ Vente comptoir : panier → encaissement → ticket
// Le ticket est validé (sortie de stock au coût CMP/FIFO) et encaissé
// en une seule opération. Sans client : « Client comptoir ».
// Mode caisse tactile : plein écran, grosses touches, pavé numérique,
// pas de clavier système qui s'ouvre tout seul (la douchette marche toujours).
// ============================================================
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const AUTO_PRINT_KEY = "comptoirImpressionAuto";
const lireAutoPrint = () => { try { return localStorage.getItem(AUTO_PRINT_KEY) !== "0"; } catch { return true; } };
// Mode tactile : choix mémorisé sur CE poste ; par défaut, actif sur un écran tactile assez large (caisse, tablette)
const TACTILE_KEY = "comptoirModeTactile";
const lireTactile = () => {
  try {
    const v = localStorage.getItem(TACTILE_KEY);
    if (v === "1" || v === "0") return v === "1";
  } catch { /* ignoré */ }
  try { return window.matchMedia("(any-pointer: coarse)").matches && window.innerWidth >= 768; } catch { return false; }
};

const Comptoir = () => {
  const { hasPermission } = useAuth();
  const lectureSeule = isGlobalView();
  const [params, setParams] = useState(null);
  const [search, setSearch] = useState("");
  const [resultats, setResultats] = useState([]);
  const [surligne, setSurligne] = useState(-1); // article surligné au clavier (-1 = aucun)
  // Nouvelle liste d'articles trouvés : aucun article surligné
  const majResultats = (l) => { setResultats(l); setSurligne(-1); };
  const [correction, setCorrection] = useState(null); // ✅ 2026-12-23 : recherche qui tolère les fautes
  const [panier, setPanier] = useState([]);
  const [client, setClient] = useState(null);
  const [revendeur, setRevendeur] = useState(false); // ✅ client revendeur : prix de gros
  // ✅ Commercial qui a réalisé la vente (vide = le caissier) ; gardé d'une vente à l'autre
  const [commercial, setCommercial] = useState(null);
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
  const [tactile, setTactile] = useState(lireTactile);
  const [imprimante, setImprimante] = useState(false);       // réglage de l'imprimante de ce poste
  const [poste, setPoste] = useState(lireReglagesPoste);
  const [clavier, setClavier] = useState(false);     // tactile : clavier système demandé pour chercher par nom
  const changerTactile = (v) => {
    setTactile(v); setClavier(false);
    try { localStorage.setItem(TACTILE_KEY, v ? "1" : "0"); } catch { /* ignoré */ }
    try {
      if (v && !document.fullscreenElement) document.documentElement.requestFullscreen?.()?.catch?.(() => {});
      if (!v && document.fullscreenElement) document.exitFullscreen?.()?.catch?.(() => {});
    } catch { /* plein écran refusé : la caisse couvre quand même la page */ }
  };
  // Le menu de l'application s'ouvre en tiroir par-dessus la caisse (voir Layout + caisse-tactile.css) ;
  // en quittant la caisse (autre page, ou fin du mode), le tiroir se referme
  useEffect(() => {
    if (!tactile) return undefined;
    document.body.classList.add("mode-caisse");
    return () => {
      document.body.classList.remove("mode-caisse");
      window.dispatchEvent(new Event("caisse:fermer-menu"));
    };
  }, [tactile]);
  // Remet le curseur dans la recherche (douchette) sans ouvrir le clavier système en mode tactile
  const focusRecherche = () => {
    if (tactile) { setClavier(false); searchRef.current?.blur(); }
    setTimeout(() => searchRef.current?.focus({ preventScroll: true }), 0);
  };
  const ouvrirClavier = () => {
    setClavier(true);
    setTimeout(() => { const el = searchRef.current; if (el) { el.blur(); el.focus(); } }, 0);
  };

  const prixSaisis = baseCommerce(params);
  // ✅ Prix promotionnel en cours (le prix normal n'est jamais modifié)
  const prixNormalDe = (a) => prixVersBase(a.prix, params, prixSaisis, a.tauxTVA ?? params?.tauxTVA ?? 19);
  // ✅ Prix de gros (client revendeur) ; avec une promo en même temps : le plus bas des deux
  const tarifDe = (a, rev = revendeur) => {
    const t = a.tauxTVA ?? params?.tauxTVA ?? 19;
    const normal = prixNormalDe(a);
    const promo = a.promo ? prixVersBase(a.promo.prix, params, prixSaisis, t) : null;
    const gros = rev && a.prixGros !== null && a.prixGros !== undefined ? prixVersBase(a.prixGros, params, prixSaisis, t) : null;
    if (promo !== null && (gros === null || promo <= gros)) return { prix: promo, promotion: a.promo._id, tarifGros: false, prixNormal: normal };
    if (gros !== null) return { prix: gros, promotion: null, tarifGros: true, prixNormal: normal };
    return { prix: normal, promotion: null, tarifGros: false, prixNormal: null };
  };
  const prixDe = (a) => tarifDe(a).prix;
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
  const voirAutresBoutiques = hasPermission("voir_stock_boutiques");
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
    const t = setTimeout(() => getArticlesComptoir(terme).then((r) => { majResultats(r.data.data || []); setCorrection(r.data.correction || null); }).catch(() => majResultats([])), 200);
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
  // ✅ Client revendeur ? (prix de gros) — lu sur la fiche du client choisi
  useEffect(() => {
    if (!client?.id) { setRevendeur(false); return undefined; }
    let actif = true;
    getClient(client.id).then((r) => { if (actif) setRevendeur(!!r?.data?.revendeur); }).catch(() => { if (actif) setRevendeur(false); });
    return () => { actif = false; };
  }, [client?.id]);
  // Client changé : les lignes au prix automatique suivent (gros ↔ normal) ; un prix tapé à la main reste
  useEffect(() => {
    setPanier((p) => p.map((l) => {
      if (l.type !== "article" || !l.art || Math.abs(Number(l.prixUnitaire) - Number(l.prixAuto)) >= 0.0005) return l;
      const t = tarifDe(l.art, revendeur);
      return { ...l, prixUnitaire: t.prix, prixAuto: t.prix, promotion: t.promotion, tarifGros: t.tarifGros, prixNormal: t.prixNormal };
    }));
  }, [revendeur]); // eslint-disable-line react-hooks/exhaustive-deps
  const creditClient = client?.id ? credit : 0;
  const modes = [...MODES_REGLEMENT, ...(creditClient > 0 ? [MODE_CREDIT] : [])];

  const ajouter = (a) => {
    setPanier((p) => {
      const i = p.findIndex((l) => l.stock === a._id);
      if (i >= 0) return p.map((l, j) => (j === i ? { ...l, quantite: Number(l.quantite) + 1 } : l));
      // cmp : coût moyen HT (seulement si autorisé) — affiché à l'écran, jamais envoyé ni imprimé
      const t = tarifDe(a);
      // art : de quoi recalculer le prix si le client change (revendeur ou non)
      return [...p, { type: "article", stock: a._id, designation: a.designation, reference: a.reference || "", code: a.code, dispo: a.quantite, quantite: 1, prixUnitaire: t.prix, remisePct: 0, tauxTVA: a.tauxTVA ?? tva, cmp: a.cmp ?? null,
        promotion: t.promotion, tarifGros: t.tarifGros, prixAuto: t.prix, prixNormal: t.prixNormal,
        art: { prix: a.prix, promo: a.promo || null, prixGros: a.prixGros ?? null, tauxTVA: a.tauxTVA ?? null } }];
    });
    setSearch("");
    majResultats([]);
    focusRecherche();
    // ✅ Stock des autres boutiques (même référence) : affiché si l'article manque ici
    if (voirAutresBoutiques && !panier.some((l) => l.stock === a._id)) {
      getAutresBoutiques(a._id)
        .then((r) => setPanier((p) => p.map((l) => (l.stock === a._id ? { ...l, ailleurs: r.data.data?.autres || [] } : l))))
        .catch(() => {});
    }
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
      // Résultat seulement approchant (faute corrigée) : jamais ajouté sans que le vendeur le choisisse
      if (exact || (list.length === 1 && !r.data.correction)) ajouter(exact || list[0]);
      else if (!list.length) { setSearch(c); setInconnu(c); } // ✅ code inconnu : proposer de créer le produit
      else { setSearch(c); majResultats(list); }
    } catch (err) { setMsg({ text: errMsg(err) }); }
  };
  // ✅ Clavier : ↓ ↑ parcourent les articles trouvés, Entrée ajoute l'article surligné.
  //    Sans flèche (surligne = -1) : Entrée = recherche du code exact (douchette), comme avant.
  const onSearchKey = (e) => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && visibles.length) {
      e.preventDefault();
      setSurligne((i) => (e.key === "ArrowDown" ? Math.min(i + 1, visibles.length - 1) : Math.max(i - 1, 0)));
      return;
    }
    if (e.key !== "Enter" || !terme) return;
    e.preventDefault();
    if (surligne >= 0 && visibles[surligne]) { ajouter(visibles[surligne]); return; }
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
    if (st) ajouter({ _id: st._id, designation: nomArticle(st), reference: st.reference || "", code: st.code || "", quantite: st.quantite, prix: Number(st.prixVente ?? st.prixIndicatif) || 0, prixGros: st.prixGros ?? null, tauxTVA: st.tauxTVA ?? null });
  };

  const reinitialiser = () => {
    setPanier([]); setClient(null); setRecu(""); setMixte(false); setMode("ESPECES"); setInconnu(null);
    setPaiements([{ mode: "ESPECES", montant: "" }, { mode: "CARTE", montant: "" }]);
    setCle(nouvelleCleVente());
    focusRecherche();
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
        commercial: commercial || undefined,
        prixSaisis,
        lignes: panier.map((l) => ({
          type: l.type, stock: l.stock || null, designation: l.type === "libre" ? l.designation : "",
          quantite: Number(l.quantite), prixUnitaire: Number(l.prixUnitaire), remisePct: Number(l.remisePct) || 0, tauxTVA: Number(l.tauxTVA) || 0,
          promotion: l.promotion || null, prixNormal: l.prixNormal ?? null, tarifGros: !!l.tarifGros,
        })),
        paiements: mixte
          ? paiements.filter((p) => Number(p.montant) > 0).map((p) => ({ mode: p.mode, montant: Number(p.montant) }))
          : (recuTotal > 0 ? [{ mode, montant: recuTotal }] : []),
      };
      const r = await venteComptoir(body, cle);
      const d = r.data.data;
      setDerniere(d);
      // Tiroir-caisse (Android/RawBT) : ouvert avec le ticket, ou seul si le ticket n'est pas imprimé
      if (autoPrint) imprimerTicket(d.ticket, { params, recu: d.recu, rendu: d.rendu, ouvrirTiroir: true });
      else ouvrirTiroirPoste();
      reinitialiser();
      loadJour();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const toggleAutoPrint = (v) => { setAutoPrint(v); try { localStorage.setItem(AUTO_PRINT_KEY, v ? "1" : "0"); } catch { /* ignoré */ } };

  // ✅ Raccourcis clavier (Paramètres > Raccourcis clavier > Vente comptoir)
  //    Inactifs quand une fenêtre est ouverte (retour client, pavé numérique…) : elle garde ses touches (Échap…)
  const touches = raccourcisDe(params, "comptoir");
  const libre = () => !lectureSeule && !fenetreOuverte();
  const derniereLigne = (fn) => { if (!panier.length) return false; const i = panier.length - 1; fn(i, panier[i]); return undefined; };
  const modesSimples = modes.filter(([v]) => !["AUTRE", "TRAITE"].includes(v)).map(([v]) => v);
  useRaccourcis(touches, {
    encaisser: () => { if (!libre()) return false; if (!busy && panier.length) encaisser(); return undefined; },
    article: () => { if (!libre()) return false; focusRecherche(); return undefined; },
    client: () => {
      if (!libre()) return false;
      if (client) { setClient(null); setCredit(0); if (mode === "AVOIR") setMode("ESPECES"); }
      setTimeout(() => document.querySelector('[data-c="client"] input')?.focus(), 0);
      return undefined;
    },
    modePaiement: () => {
      if (!libre() || mixte) return false;
      const i = modesSimples.indexOf(mode);
      setMode(modesSimples[(i + 1) % modesSimples.length] || "ESPECES");
      return undefined;
    },
    retour: () => { if (!libre()) return false; setRetour("retour"); return undefined; },
    supprimerLigne: () => (libre() ? derniereLigne(() => setPanier((p) => p.slice(0, -1))) : false),
    reimprimer: () => {
      if (!libre() || !derniere) return false;
      imprimerTicket(derniere.ticket, { params, recu: derniere.recu, rendu: derniere.rendu });
      return undefined;
    },
    quantitePlus: () => (libre() ? derniereLigne((i, l) => setLigne(i, { quantite: Number(l.quantite) + 1 })) : false),
    quantiteMoins: () => (libre() ? derniereLigne((i, l) => setLigne(i, { quantite: Math.max(1, Number(l.quantite) - 1) })) : false),
    annuler: () => {
      if (!libre()) return false;
      if (search) { setSearch(""); majResultats([]); return undefined; }
      if (inconnu) { setInconnu(null); return undefined; }
      if (derniere) { setDerniere(null); return undefined; }
      return false;
    },
  });
  const aideClavier = [["encaisser", "Encaisser"], ["article", "Article"], ["client", "Client"], ["modePaiement", "Mode de paiement"], ["retour", "Retour client"], ["supprimerLigne", "Suppr. ligne"], ["reimprimer", "Réimprimer"], ["quantitePlus", "Qté +"], ["quantiteMoins", "Qté −"]]
    .filter(([a]) => touches[a]);

  const contenu = (
    <Page>
      <PageHeader icon={<FaCashRegister />} title="Vente comptoir" subtitle="Ajoutez les articles, encaissez : le stock et la caisse se mettent à jour tout seuls">
        {tactile && (
          <button type="button" className="btn-modern btn-modern-outline" title="Ouvrir le menu de l'application"
            onClick={() => window.dispatchEvent(new Event("caisse:ouvrir-menu"))}><FaBars /> Menu</button>
        )}
        {!lectureSeule && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setRetour("retour")} title="Le client rend un article (bon ou défectueux) : remboursement, ou échange contre un autre article"><FaUndo /> Retour / Échange</button>}
        <button type="button" className="btn-modern btn-modern-outline" onClick={() => setImprimante(true)}
          title="Imprimante de tickets de ce poste : largeur 58 / 80 mm, Windows ou Android, tiroir-caisse, guide d'installation">
          <FaPrint /> Imprimante {poste.largeur} mm
        </button>
        <button type="button" className={`btn-modern ${tactile ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => changerTactile(!tactile)}
          title={tactile ? "Revenir à l'affichage normal (menu, en-tête)" : "Plein écran, grosses touches et pavé numérique pour une caisse tactile"}>
          {tactile ? <><FaCompress /> Quitter le mode caisse</> : <><FaExpand /> Mode caisse tactile</>}
        </button>
      </PageHeader>
      {/* Succès en haut ; les erreurs s'affichent juste au-dessus du bouton « Encaisser » */}
      {msg?.type === "success" && <Alert msg={msg.text} type="success" onClose={() => setMsg(null)} />}
      {!tactile && !lectureSeule && aideClavier.length > 0 && (
        <div className="doc-raccourcis" aria-label="Raccourcis clavier">
          <FaKeyboard />
          {aideClavier.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
        </div>
      )}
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
              <ChampNum id="fond-caisse" tactile={tactile} label="Fond de caisse" min="0" style={tactile ? { width: 130 } : { width: 110, height: 34 }}
                placeholder={String(caisseInfo.fondPropose)} value={fond} onChange={setFond} />
              <button type="button" className="btn-modern btn-modern-primary btn-sm" disabled={busy} onClick={ouvrirLaCaisse}><FaLockOpen /> Ouvrir la caisse</button>
            </span>
          ) : <span className="at-muted" style={{ fontSize: 13 }}>Demandez au responsable d'ouvrir la caisse.</span>}
        </div>
      )}
      {!lectureSeule && !tactile && favoris && jour && (
        <BienDemarrer
          produits={favoris.length}
          ventes={favoris.some((a) => a.vendu) || Number(jour.totaux?.nombre) > 0}
          caisseFermee={caisseInfo.dejaFermee}
          avecCaisse={peutCaisse}
          onProduit={peutCreer ? () => creerProduit("") : null}
          onVente={focusRecherche}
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
                {/* Tactile : le curseur reste ici pour la douchette, mais le clavier système
                    ne s'ouvre que si l'on touche le champ (pour chercher par nom) */}
                <input ref={searchRef} autoFocus className="form-control-modern"
                  placeholder={tactile ? "Scannez, ou touchez ici pour écrire un code / un nom" : "Scanner ou écrire le code, ou chercher par nom…"}
                  inputMode={tactile && !clavier ? "none" : "search"} enterKeyHint="search"
                  onClick={() => { if (tactile && !clavier) ouvrirClavier(); }} onBlur={() => setClavier(false)}
                  value={search} disabled={lectureSeule} onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchKey} />
                <ScanButton disabled={lectureSeule} onScan={chercherCode} />
              </div>
              {visibles.length > 0 && (
                <div className="at-picker-list">
                  {correction && <div className="at-muted" style={{ padding: "6px 10px", fontSize: 12 }}>Aucun résultat exact — résultats pour « <b>{correction}</b> »</div>}
                  {visibles.map((a, i) => (
                    <div key={a._id} role="button" className={`at-picker-item ${i === surligne ? "at-picker-item-actif" : ""}`}
                      ref={i === surligne ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
                      onMouseEnter={() => setSurligne(i)} onClick={() => ajouter(a)}>
                      {a.reference ? <span className="at-muted">Réf. {a.reference} · </span> : null}<b>{a.designation}</b>{a.code ? ` · ${a.code}` : ""} — {(() => { const t = tarifDe(a); return t.prixNormal !== null ? <><s className="at-muted">{tnd(t.prixNormal)}</s> <span className={t.promotion ? "comptoir-promo" : "comptoir-promo comptoir-gros"}>{t.promotion ? "PROMO" : "GROS"}</span> </> : null; })()}{tnd(prixDe(a))}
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
            {panier.length === 0 && favoris?.length > 0 && <div className="at-muted mb-2">Touchez un produit ci-dessous, ou scannez / recherchez un article.</div>}
            {panier.map((l, i) => {
              const total = calcLigne(l, prixSaisis).ttc;
              const depasse = l.type === "article" && Number(l.quantite) > Number(l.dispo);
              // ✅ CMUP (coût moyen HT) : rouge si le prix net HT unitaire passe en dessous
              const avecCmp = l.type === "article" && l.cmp !== null && l.cmp !== undefined;
              const sousCmp = avecCmp && Number(l.quantite) > 0 && calcLigne(l, prixSaisis).ht / Number(l.quantite) < Number(l.cmp) - 0.0005;
              return (
                <div key={i} className={tactile ? "comptoir-ligne" : "at-line"}
                  style={tactile ? undefined : { gridTemplateColumns: "minmax(120px, 1fr) 86px auto 64px 96px 32px", alignItems: "end" }}>
                  <div className="cl-nom">
                    {l.type === "libre"
                      ? <input className="form-control-modern" placeholder="Désignation (service…)" value={l.designation} onChange={(e) => setLigne(i, { designation: e.target.value })} />
                      : <>{l.reference ? <span className="at-muted">Réf. {l.reference} · </span> : null}<b>{l.designation}</b>{l.code ? <span className="at-muted"> · {l.code}</span> : null}{depasse && <div style={{ color: "#ef4444", fontSize: 12 }}>Stock disponible : {l.dispo}</div>}
                        {(l.promotion || l.tarifGros) && Math.abs(Number(l.prixUnitaire) - Number(l.prixAuto)) < 0.0005 && (
                          <div style={{ fontSize: 12 }}><span className={l.promotion ? "comptoir-promo" : "comptoir-promo comptoir-gros"}>{l.promotion ? "PROMO" : "GROS"}</span> prix normal <s>{tnd(l.prixNormal)}</s></div>
                        )}
                        {l.ailleurs && (depasse || Number(l.dispo) <= 0) && (() => {
                          const dispo = l.ailleurs.filter((x) => Number(x.quantite) > 0);
                          return (
                            <div style={{ fontSize: 12, color: dispo.length ? "#2563eb" : "var(--gray-500, #6b7280)" }}>
                              {dispo.length
                                ? <>Disponible ailleurs : {dispo.map((x) => `${x.boutique?.nom || "?"} (${x.quantite})`).join(", ")}</>
                                : "Pas disponible dans les autres boutiques"}
                            </div>
                          );
                        })()}
                        {avecCmp && (
                          <div style={{ fontSize: 12, color: sousCmp ? "#ef4444" : "var(--gray-500, #6b7280)", fontWeight: sousCmp ? 600 : 400 }}
                            title="Coût moyen d'achat (CMUP) — visible seulement ici, jamais sur le ticket">
                            CMUP <b>{tnd(Number(l.cmp) * (1 + (Number(l.tauxTVA) || 0) / 100))} TTC</b>{sousCmp ? " — prix en dessous du coût" : ""}
                          </div>
                        )}</>}
                  </div>
                  {/* ✅ 2026-12-28 : prix avant la quantité, et chaque champ porte son nom (Prix / Qté / Remise) */}
                  <div className="cl-prix">
                    <div className="at-muted" style={{ fontSize: 11 }}>Prix {prixSaisis}</div>
                    <ChampNum tactile={tactile} min="0" label={`Prix unitaire ${prixSaisis}`} value={l.prixUnitaire} onChange={(v) => setLigne(i, { prixUnitaire: tactile && v === "" ? 0 : v })} />
                  </div>
                  <div className="cl-qte">
                    <div className="at-muted" style={{ fontSize: 11, textAlign: "center" }}>Qté</div>
                    <div className="d-flex align-items-center gap-1">
                      <IconBtn title="Moins" onClick={() => setLigne(i, { quantite: Math.max(1, Number(l.quantite) - 1) })}><FaMinus /></IconBtn>
                      <ChampNum tactile={tactile} decimales={false} min="1" label={`Quantité : ${l.designation || "ligne libre"}`} style={{ width: 56, textAlign: "center" }}
                        value={l.quantite} onChange={(v) => setLigne(i, { quantite: tactile && (v === "" || Number(v) < 1) ? 1 : v })} />
                      <IconBtn title="Plus" onClick={() => setLigne(i, { quantite: Number(l.quantite) + 1 })}><FaPlus /></IconBtn>
                    </div>
                  </div>
                  <div className="cl-remise">
                    <div className="at-muted" style={{ fontSize: 11 }}>Remise %</div>
                    <ChampNum tactile={tactile} decimales={false} min="0" max="100" label="Remise %" placeholder="%" value={l.remisePct}
                      onChange={(v) => setLigne(i, { remisePct: tactile ? Math.min(100, Number(v) || 0) : v })} />
                  </div>
                  <div className="cl-total at-num" style={{ textAlign: "right", fontWeight: 600 }}>{tnd(total)}</div>
                  <div className="cl-suppr"><IconBtn title="Retirer" tone="danger" onClick={() => setPanier((p) => p.filter((_, j) => j !== i))}><FaTrash /></IconBtn></div>
                </div>
              );
            })}
            <div className="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-2">
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={ajouterLibre} disabled={lectureSeule}><FaPen /> Ligne libre (service)</button>
              <span className="at-muted">Prix saisis {prixSaisis} · HT {tnd(tot.ht)} · TVA {tnd(tot.tva)}</span>
            </div>
            {/* Tuiles produits sous les lignes du panier */}
            <div className="mt-3">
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
                    title={`${a.reference ? `Réf. ${a.reference} — ` : ""}${a.designation} — stock ${a.quantite}`}>
                    {a.reference ? <span className="comptoir-tuile-stock">Réf. {a.reference}</span> : null}
                    <span className="comptoir-tuile-nom">{a.designation}</span>
                    <span className="comptoir-tuile-prix">{(() => { const t = tarifDe(a); return t.prixNormal !== null ? <><span className={t.promotion ? "comptoir-promo" : "comptoir-promo comptoir-gros"}>{t.promotion ? "PROMO" : "GROS"}</span> <s className="at-muted" style={{ fontWeight: 400, fontSize: 12 }}>{tnd(t.prixNormal)}</s> </> : null; })()}{tnd(prixDe(a))}</span>
                    <span className="comptoir-tuile-stock" style={{ color: Number(a.quantite) > 0 ? undefined : "#ef4444" }}>Stock {a.quantite}</span>
                  </button>
                ))}
              </div>
            )}
            {!terme && !lectureSeule && favoris && favoris.length === 0 && !grillePerso && (
              <div className="at-muted mb-2">
                Aucun produit à vendre pour l'instant.{" "}
                {peutCreer ? <button type="button" className="at-link" onClick={() => creerProduit("")}>Ajouter un produit</button> : <Link to="/stock">Voir les produits</Link>}
              </div>
            )}
            </div>
          </Card>
        </div>

        <div className="col-12 col-lg-5">
          <Card title="Encaissement" icon={<FaCoins />} className="comptoir-encaissement">
            <div className="mb-3">
              <label className="form-label">Client (facultatif — obligatoire pour une vente à crédit)</label>
              <div data-c="client"><ClientPicker value={client?.id} label={client?.label} onChange={(id, label) => {
                setClient(id ? { id, label } : null);
                if (id === client?.id) return; // simple modification de la fiche : on garde crédit et mode
                setCredit(0);
                if (mode === "AVOIR") setMode("ESPECES");
              }} /></div>
              {creditClient > 0 && (
                <div className="at-muted mt-1" style={{ fontSize: 13 }}>
                  <FaWallet /> Crédit disponible : <b>{tnd(creditClient)}</b>{" "}
                  <button type="button" className="at-link" onClick={() => { setMixte(false); setMode("AVOIR"); setRecu(String(Math.min(creditClient, tot.net))); }}>Utiliser</button>
                </div>
              )}
            </div>
            <div className="mb-3">
              <label className="form-label">Commercial (vendeur)</label>
              <CommercialSelect value={commercial} onChange={setCommercial} videLabel="— Moi (caissier) —" />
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
                <div className="comptoir-modes d-flex flex-wrap gap-2 mb-3">
                  {modes.filter(([v]) => !["AUTRE", "TRAITE"].includes(v)).map(([v, l]) => (
                    <button key={v} type="button" className={`btn-modern btn-sm ${mode === v ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => setMode(v)}>{l}</button>
                  ))}
                </div>
                <label className="form-label">{mode === "ESPECES" ? "Montant reçu" : mode === "AVOIR" ? `Montant pris sur le crédit (max ${tnd(creditClient)})` : "Montant payé"}</label>
                <ChampNum tactile={tactile} min="0" className="form-control-modern mb-2" label={mode === "ESPECES" ? "Montant reçu" : "Montant payé"}
                  style={tactile ? { fontSize: 20, fontWeight: 700 } : undefined}
                  placeholder={client ? "Montant obligatoire" : String(tot.net)} value={recu} onChange={setRecu} />
                {mode === "ESPECES" && (
                  <div className="comptoir-billets d-flex flex-wrap gap-2 mb-2">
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
                  <ChampNum tactile={tactile} min="0" label={`Montant ${modeLabel(p.mode)}`} placeholder="Montant" value={p.montant}
                    onChange={(v) => setPaiements((ps) => ps.map((x, j) => (j === i ? { ...x, montant: v } : x)))} />
                </div>
              ))
            )}

            <div className="d-flex justify-content-between mt-2">
              <span>Reçu</span><b>{tnd(recuTotal)}</b>
            </div>
            {rendu > 0 && <div className="d-flex justify-content-between" style={{ fontSize: 18, color: "#10b981" }}><span>À rendre</span><b>{tnd(rendu)}</b></div>}
            {manque > 0 && <div className="d-flex justify-content-between" style={{ color: "#ef4444" }}><span>{client ? "Reste à crédit" : "Manque"}</span><b>{tnd(manque)}</b></div>}

            <div className="comptoir-encaisser-zone">
            {msg && msg.type !== "success" && (
              <div className="mt-3 mb-n3"><Alert msg={msg.text} type={msg.type || "danger"} onClose={() => setMsg(null)} /></div>
            )}
            <button type="button" className="btn-modern btn-modern-primary w-100 mt-3 comptoir-btn-encaisser justify-content-center"
              style={tactile ? { minHeight: 64, fontSize: 20 } : { padding: "14px 0", fontSize: 17 }}
              disabled={busy || lectureSeule || !panier.length} onClick={encaisser}>
              <FaCashRegister /> {busy ? "Enregistrement…" : `Encaisser ${tnd(tot.net)}${touches.encaisser && !tactile ? ` (${libelleTouche(touches.encaisser)})` : ""}`}
            </button>
            </div>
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
            <div className="col-6 col-lg-3"><Kpi tone="gray" label="Encaissé par mode" value={tnd(Object.values(jour.totaux.parMode).reduce((s, v) => s + v, 0))}
              hint={Object.entries(jour.totaux.parMode).map(([m, v]) => `${modeLabel(m)} ${tnd(v)}`).join(" · ") || "—"} /></div>
          </div>
          {/* Ticket entièrement remboursé (« Annuler le ticket ») : ligne barrée */}
          <Table rows={jour.tickets} empty="Aucune vente aujourd'hui"
            rowClassName={(t) => (Number(t.netAPayer) > 0 && Number(t.montantAvoirs || 0) >= Number(t.netAPayer) - 0.0005 ? "at-tr-annule" : "")} cols={[
            { label: "N°", render: (t) => <b>{t.numero}</b> },
            { label: "Heure", render: (t) => new Date(t.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) },
            { label: "Client", render: (t) => t.clientSnapshot?.nom || "—" },
            { label: "Articles", right: true, render: (t) => t.nbArticles },
            { label: "Total TTC", right: true, render: (t) => <b>{tnd(t.netAPayer)}</b> },
            { label: "Avoirs", right: true, render: (t) => (!t.montantAvoirs ? "—"
              : Number(t.montantAvoirs) >= Number(t.netAPayer) - 0.0005 ? <span className="badge-modern badge-modern-danger">Annulé (remboursé)</span>
                : <span className="badge-modern badge-modern-warning" title="Retour partiel">{tnd(t.montantAvoirs)}</span>) },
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
        .comptoir-gros { background: #2563eb !important; }
        .comptoir-promo { display: inline-block; background: #dc2626; color: #fff; font-size: 10.5px; font-weight: 800; padding: 1px 6px; border-radius: 8px; letter-spacing: .3px; }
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
      {imprimante && (
        <ImprimantePosteModal params={params} onClose={(enregistre) => { setImprimante(false); if (enregistre) { setPoste(lireReglagesPoste()); setMsg({ type: "success", text: "Imprimante de ce poste enregistrée" }); } }} />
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
  // ✅ Mode caisse tactile : la caisse recouvre le menu et l'en-tête (rendue sur <body>
  // pour échapper aux animations de la page qui casseraient le « position: fixed »)
  return tactile ? createPortal(<div className="caisse-tactile">{contenu}</div>, document.body) : contenu;
};

export default Comptoir;
