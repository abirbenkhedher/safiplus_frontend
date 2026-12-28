import { useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { FaPlus, FaEye, FaFileInvoice, FaCheckCircle, FaUndo, FaMoneyBillWave, FaExclamationTriangle, FaStore, FaTools, FaExchangeAlt, FaPen } from "react-icons/fa";
import { getDepenses, createDepense, updateDepense } from "../../api/depenses";
import { getFournisseurs, getParametresAtelier, validerDepense, getAvoirsFournisseur, getCompteursAchats, getDettesFournisseurs } from "../../api/atelier";
import DettesFournisseurs from "./DettesFournisseurs";
import EcheancesFournisseurs from "./EcheancesFournisseurs";
import TitresFournisseurs from "./TitresFournisseurs";
import PropositionAchat from "./PropositionAchat";
import { useAuth } from "../../context/AuthContext";
import FactureAchatEditor from "./FactureAchatEditor";
import FactureAchatView from "./FactureAchatView";
import { StatutAchat, PaiementAchatBadge } from "../../components/achats/BadgesAchat";
import AvoirsFournisseur from "./AvoirsFournisseur";
import { useArticles } from "../../hooks/useAtelierRefs";
import { useFamilles } from "../../hooks/useFamilles";
import { Page, PageHeader, Alert, Table, PeriodeFilter, IconBtn, Kpi, Tabs } from "../../components/atelier/ui";
import CommandesFournisseur from "./CommandesFournisseur";
import ReceptionsFournisseur from "./ReceptionsFournisseur";
import { usePeriode, tnd, dateFr, errMsg, isoDay, articleLabel } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import ArticlesDocument from "../../components/commercial/ArticlesDocument";
import { r3, ligneAchatVide, ligneAchatNeuve, calcDocAchat, paiementAchat } from "../../components/achats/lignesAchat";
import { DESTINATIONS, libelleDestination, destinationEffective, totauxParUsage, usageDe } from "../../components/achats/destinationAchat";

// ============================================================
// ✅ ACHATS — même page que les Ventes (pour qu'une personne formée aux ventes
// sache tout faire ici) : onglets avec pastilles, cartes, filtres Statut / Paiement /
// Recherche, liste N° · Date · Fournisseur · Total TTC · Reste · Statut, bouton « Ouvrir »,
// fiche du document avec les mêmes boutons, saisie identique.
// ============================================================
const ONGLETS = [
  ["factures", "Factures d'achat"], ["commandes", "Bons de commande"], ["receptions", "Bons de livraison"],
  ["avoirs", "Retours & avoirs"], ["propositions", "Que commander ?"], ["dettes", "Ce que je dois"],
  ["echeances", "Échéances fournisseurs"], ["titres", "Traites & chèques émis"],
];
const PASTILLES = { factures: "factures", commandes: "commandes", receptions: "livraisons" };
const TITRES_PASTILLE = { factures: "brouillon(s) à finaliser", commandes: "brouillon(s) à finaliser", receptions: "bon(s) de livraison à facturer" };

const Achats = () => {
  const { hasPermission } = useAuth();
  const canValidate = hasPermission("achats");
  const canCancel = hasPermission("operations_annuler");
  const articles = useArticles();
  const [fournisseurs, setFournisseurs] = useState([]);
  const familles = useFamilles();
  const [range, setRange] = usePeriode("achats");
  const [statut, setStatut] = useFiltreMemoire("achats:statut", "");
  const [paiement, setPaiement] = useFiltreMemoire("achats:paiement", "");
  const [search, setSearch] = useFiltreMemoire("achats:search", "");
  const [destination, setDestination] = useFiltreMemoire("achats:destination", ""); // ✅ 2026-12-28
  const [rows, setRows] = useState([]);
  const [edit, setEditRaw] = useState(null);
  // ✅ Vue globale = consultation : pas d'ouverture du formulaire
  const setEdit = (v) => { if (v && !edit && blockInGlobalView()) return; setEditRaw(v); };
  const [erreurSaisie, setErreurSaisie] = useState(null);
  const [viewId, setViewId] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tvaDefaut, setTvaDefaut] = useState(19);
  const [tauxProposes, setTauxProposes] = useState([7, 19]);
  const [paramsBoutique, setParamsBoutique] = useState(null); // en-tête (impression), raccourcis, timbre
  const [onglet, setOnglet] = useFiltreMemoire("achats:onglet", "factures");
  const [compteurs, setCompteurs] = useState({});
  const [avoirsPeriode, setAvoirsPeriode] = useState(0);
  const [resteFournisseurs, setResteFournisseurs] = useState(null);

  const load = () => {
    getCompteursAchats().then((r) => setCompteurs(r.data.data || {})).catch(() => {});
    if (onglet !== "factures") return;
    getDepenses({ type: "ACHAT", statut: statut || undefined, dateDebut: range.from, dateFin: range.to, search: search.trim() || undefined, limit: 500 })
      .then((r) => setRows(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
    getAvoirsFournisseur({ from: range.from, to: range.to }).then((r) => setAvoirsPeriode(r3((r.data.data || []).reduce((s, a) => s + Number(a.montant || 0), 0)))).catch(() => {});
    getDettesFournisseurs().then((r) => setResteFournisseurs(r.data.data?.total ?? 0)).catch(() => {});
  };
  useEffect(() => { load(); }, [range, statut, onglet]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [search]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { getFournisseurs({ actifs: "true" }).then((r) => setFournisseurs(r.data.data)).catch(() => {}); }, []);
  useEffect(() => {
    getParametresAtelier().then((r) => {
      const t = Number(r.data?.data?.tauxTVA); if (t >= 0) setTvaDefaut(t);
      if (Array.isArray(r.data?.data?.tauxTVAAutorises)) setTauxProposes(r.data.data.tauxTVAAutorises);
      setParamsBoutique(r.data?.data || null);
    }).catch(() => {});
  }, []);
  const timbreParam = Number(paramsBoutique?.commerce?.timbreFiscal ?? 1);
  // Même « Prix saisis » par défaut que les documents de vente
  const baseDefaut = paramsBoutique?.commerce?.prixTTC === false ? "HT" : "TTC";
  const optionsArticles = useMemo(() => articles.map((a) => ({
    value: a._id, code: a.code || "", reference: a.reference || "", label: `${articleLabel(a)} (stock ${a.quantite ?? 0})`,
    affichage: a.reference || a.code || articleLabel(a), // ✅ colonne « Référence » des documents
  })), [articles]);

  // ---------- Saisie ----------
  const nouvelle = () => {
    setErreurSaisie(null);
    setEdit({
      famille: "", fournisseurRef: "", factureNumero: "", dateDepense: isoDay(), paiement: "ESPECES", dateEcheance: "",
      prixSaisis: baseDefaut, appliquerTimbre: true, conditionsPaiement: "", observation: "", destination: "",
      remiseGlobaleType: "pct", remiseGlobaleValeur: "", lignes: [ligneAchatNeuve(baseDefaut, tvaDefaut)],
    });
  };
  const modifier = (d) => {
    setErreurSaisie(null);
    setViewId(null);
    setEdit({
      _id: d._id, numero: d.numero, famille: d.famille?._id || d.famille || "", fournisseurRef: d.fournisseurRef?._id || d.fournisseurRef || "",
      factureNumero: d.factureNumero || "", dateDepense: isoDay(new Date(d.dateDepense)),
      // ✅ Traite / chèque pour toute la facture : enregistrée « à crédit » + titre suivi (reglementSaisi, montant null)
      paiement: d.paiementDiffere ? (d.reglementSaisi?.mode && d.reglementSaisi.montant === null ? d.reglementSaisi.mode : "CREDIT") : d.modePaiement || "ESPECES", modeReel: d.modePaiement || "ESPECES",
      acompte: d.reglementSaisi?.mode && d.reglementSaisi.montant !== null ? { montant: d.reglementSaisi.montant, mode: d.reglementSaisi.mode } : { montant: "", mode: "ESPECES" },
      titre: { reference: d.reglementSaisi?.reference || "", banque: d.reglementSaisi?.banque || "", compteBancaire: d.reglementSaisi?.compteBancaire || "", dateEcheance: d.reglementSaisi?.dateEcheance ? isoDay(new Date(d.reglementSaisi.dateEcheance)) : "", nonRemis: !!d.reglementSaisi?.nonRemis },
      dateEcheance: d.dateEcheance ? isoDay(new Date(d.dateEcheance)) : "", prixSaisis: d.prixSaisis || "HT",
      appliquerTimbre: Number(d.timbreFiscal) > 0, conditionsPaiement: d.conditionsPaiement || "", observation: d.observation || "", destination: d.destination || "",
      remiseGlobaleType: d.remiseGlobaleType || "pct", remiseGlobaleValeur: d.remiseGlobaleValeur || "",
      afficherFrais: (d.lignes || []).some((l) => Number(l.fraisImputables) > 0),
      montantRegle: Number(d.montantRegle) || 0, // avances déjà payées (bons de livraison repris)
      lignes: (d.lignes || []).map((l) => ({
        stock: l.stock?._id || l.stock || "", libre: !l.stock, designation: l.designation || "", quantite: l.quantite,
        prixUnitaire: l.prixUnitaire, prixSaisis: l.prixSaisis || d.prixSaisis || "HT", tauxTVA: l.tauxTVA ?? 0,
        remiseType: l.remiseType || "montant", remise: l.remise || 0, remisePct: l.remisePct || 0, fraisImputables: l.fraisImputables || 0,
        stockEntre: !!l.stockEntre, receptionLigne: l.receptionLigne || null,
      })),
    });
  };

  // valider = true : « Créer la facture » (enregistrée puis finalisée : entrée en stock)
  const save = async (valider = false) => {
    if (busy) return;
    const lignes = edit.lignes.filter((l) => !ligneAchatVide(l));
    if (!lignes.length) { setErreurSaisie("Ajoutez au moins une ligne"); return; }
    if (lignes.some((l) => l.prixUnitaire === "" || l.prixUnitaire === null)) { setErreurSaisie("Indiquez le prix de chaque ligne"); return; }
    if (edit.paiement === "CREDIT" && !edit.fournisseurRef) { setErreurSaisie("Facture à crédit : choisissez le fournisseur"); return; }
    if (edit.montantRegle > 0 && edit.paiement !== "CREDIT") { setErreurSaisie(`Des avances (${tnd(edit.montantRegle)}) sont déjà payées : gardez le mode « À crédit », le reste se paie avec « Marquer payée »`); return; }
    const f = fournisseurs.find((x) => x._id === edit.fournisseurRef);
    const timbre = edit.appliquerTimbre ? timbreParam : 0;
    if (valider) {
      const tot = calcDocAchat(lignes, edit.remiseGlobaleType, edit.remiseGlobaleValeur, timbre);
      const ok = await confirmer({
        title: "Créer la facture", confirmText: "Créer la facture",
        message: [
          `Fournisseur : ${f?.nom || "—"}`, `Net à payer : ${tnd(tot.net)}${edit.paiement === "CREDIT" ? " (à crédit)" : ""}`, "",
          "La facture reçoit son numéro définitif et ne sera plus modifiable (en cas d'erreur : « Annuler la facture »).",
          "Les articles entrent en stock.",
        ].join("\n"),
      });
      if (!ok) return;
    }
    setBusy(true); setErreurSaisie(null);
    try {
      // ✅ Traite / chèque pour toute la facture (fournisseur connu) : à crédit + titre suivi jusqu'au débit
      const titreTotal = ["TRAITE", "CHEQUE"].includes(edit.paiement) && !!edit.fournisseurRef;
      const credit = edit.paiement === "CREDIT" || titreTotal;
      const t = edit.titre || {};
      const ac = edit.acompte || {};
      const reglementSaisi = titreTotal
        ? { montant: null, mode: edit.paiement, reference: t.reference, banque: t.banque, compteBancaire: t.compteBancaire, dateEcheance: edit.dateEcheance || t.dateEcheance || null, nonRemis: !!t.nonRemis }
        : edit.paiement === "CREDIT" && Number(ac.montant) > 0
          ? { montant: Number(ac.montant), mode: ac.mode || "ESPECES", reference: t.reference, banque: t.banque, compteBancaire: t.compteBancaire, dateEcheance: t.dateEcheance || null, nonRemis: !!t.nonRemis }
          : null;
      const body = {
        reglementSaisi,
        type: "ACHAT", famille: edit.famille || null, fournisseurRef: edit.fournisseurRef || null, fournisseur: f?.nom || "",
        factureNumero: edit.factureNumero, dateDepense: edit.dateDepense,
        modePaiement: titreTotal ? edit.paiement : credit ? (edit.modeReel || "VIREMENT") : edit.paiement, paiementDiffere: credit,
        dateEcheance: ["CREDIT", "TRAITE"].includes(edit.paiement) ? edit.dateEcheance || null : null,
        prixSaisis: edit.prixSaisis || "HT", timbreFiscal: timbre, conditionsPaiement: edit.conditionsPaiement, observation: edit.observation, destination: edit.destination || "",
        remiseGlobaleType: edit.remiseGlobaleType || "pct", remiseGlobaleValeur: Number(edit.remiseGlobaleValeur) || 0,
        lignes: lignes.map((l) => ({
          stock: l.stock || null, designation: l.designation, quantite: Number(l.quantite), prixUnitaire: Number(l.prixUnitaire), prixSaisis: l.prixSaisis,
          tauxTVA: Number(l.tauxTVA) || 0, remiseType: l.remiseType, remise: Number(l.remise) || 0, remisePct: Number(l.remisePct) || 0,
          fraisImputables: Number(l.fraisImputables) || 0, receptionLigne: l.receptionLigne || null,
        })),
      };
      const r = edit._id ? await updateDepense(edit._id, body) : await createDepense(body);
      const id = edit._id || r?.data?.data?._id;
      if (valider && id) {
        try {
          const rv = await validerDepense(id);
          setMsg({ type: rv?.data?.avertissement ? "warning" : "success", text: rv?.data?.message || "Facture d'achat créée : stock et coûts mis à jour" });
        } catch (e) {
          // Brouillon bien enregistré : on reste dans le formulaire pour corriger puis revalider
          setEditRaw((x) => ({ ...x, _id: id }));
          setErreurSaisie(`Brouillon enregistré, mais non finalisé : ${errMsg(e)}`);
          setBusy(false); load();
          return;
        }
      } else {
        setMsg({ type: "success", text: "Brouillon enregistré" });
      }
      setEditRaw(null);
      load();
      setViewId(id); // comme en vente : la fiche s'ouvre
    } catch (e) { setErreurSaisie(errMsg(e)); }
    setBusy(false);
  };

  // ✅ Facture du mois créée depuis les bons de livraison : sa fiche s'ouvre
  const factureDepuisReceptions = (d) => {
    setOnglet("factures"); setStatut(""); load();
    setMsg({ type: "success", text: `Facture d'achat créée en brouillon depuis les bons de livraison : vérifiez les prix, puis « Modifier » ou « Finaliser ». Le stock ne bougera pas une deuxième fois.` });
    if (d?._id) setViewId(d._id);
  };

  // ---------- Liste ----------
  // ✅ 2026-12-28 : destination (choisie, sinon déduite des articles) et totaux par usage des articles
  const usages = new Map(articles.map((a) => [String(a._id), usageDe(a)]));
  const parDestination = destination ? rows.filter((r) => destinationEffective(r, usages) === destination) : rows;
  const lignesAffichees = paiement
    ? parDestination.filter((r) => {
      const p = paiementAchat(r);
      if (!p) return false;
      return paiement === "impaye" ? p.reste > 0 : p.etat === paiement;
    })
    : parDestination;
  const finalisees = parDestination.filter((r) => r.statut === "validee");
  const parUsage = totauxParUsage(finalisees, usages);
  const achete = r3(finalisees.reduce((s, r) => s + Number(r.montant || 0), 0));
  const paye = r3(finalisees.reduce((s, r) => s + (paiementAchat(r)?.regle || 0), 0));

  const cols = [
    { label: "N°", render: (r) => <b>{r.numero || <span className="at-muted">brouillon</span>}</b> },
    { label: "Date", render: (r) => dateFr(r.dateDepense) },
    { label: "Fournisseur", render: (r) => r.fournisseurRef?.nom || r.fournisseur || "—" },
    { label: "Destination", render: (r) => { const d = destinationEffective(r, usages); return d ? <span title={r.destination ? "Choisie sur la facture" : "Déduite des articles"}>{libelleDestination(d)}{r.destination ? "" : " *"}</span> : <span className="at-muted">—</span>; } },
    { label: "Articles (réf. · désignation)", render: (r) => <ArticlesDocument articles={r.articles} /> },
    { label: "Réf. fournisseur", render: (r) => r.factureNumero || "—" },
    { label: "Net à payer", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
    { label: "Reste", right: true, render: (r) => { const p = paiementAchat(r); return p ? <span style={{ color: p.reste > 0 ? "#ef4444" : undefined }}>{tnd(Math.max(0, p.reste))}</span> : "—"; } },
    { label: "Statut", render: (r) => <div className="d-flex gap-1 flex-wrap"><StatutAchat statut={r.statut} /><PaiementAchatBadge doc={r} /></div> },
    { label: "", render: (r) => <div className="at-actions"><IconBtn title="Ouvrir" onClick={() => setViewId(r._id)}><FaEye /></IconBtn></div> },
  ];

  return (
    <Page>
      <PageHeader icon={<FaFileInvoice />} title="Achats" subtitle="Bons de commande, bons de livraison, factures d'achat et retours fournisseur">
        {onglet === "factures" && <button className="btn-modern btn-modern-primary" onClick={nouvelle}><FaPlus /> Nouvelle facture d'achat</button>}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />

      {onglet === "factures" && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi icon={<FaCheckCircle />} tone="primary" label="Acheté TTC (période)" value={tnd(achete)} hint={`${finalisees.length} facture(s) finalisée(s)`} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaUndo />} tone="warning" label="Retours & avoirs (période)" value={tnd(avoirsPeriode)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaMoneyBillWave />} tone="success" label="Payé (période)" value={tnd(paye)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaExclamationTriangle />} tone="danger" label="Reste à payer (fournisseurs)" value={tnd(resteFournisseurs ?? 0)} /></div>
          {/* ✅ 2026-12-28 : ce que coûte le commerce et ce que coûte l'atelier (coût HT des articles achetés) */}
          <div className="col-6 col-lg-3"><Kpi icon={<FaStore />} tone="info" label="Produits de vente (HT)" value={tnd(parUsage.vente)} hint="factures finalisées de la période" /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaTools />} tone="warning" label="Pièces atelier (HT)" value={tnd(parUsage.reparation)} /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaExchangeAlt />} tone="primary" label="Articles mixtes (HT)" value={tnd(parUsage.mixte)} hint="vendus et montés en réparation" /></div>
          <div className="col-6 col-lg-3"><Kpi icon={<FaPen />} tone="gray" label="Lignes libres (HT)" value={tnd(parUsage.autres)} hint="sans article du stock" /></div>
        </div>
      )}

      <Tabs value={onglet} onChange={setOnglet} tabs={ONGLETS.map(([k, l]) => {
        const n = Number(compteurs[PASTILLES[k]]) || 0;
        return [k, n > 0 ? (
          <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            {l}
            <span className="nav-link-badge" style={{ marginLeft: 0 }} title={`${n} ${TITRES_PASTILLE[k]}`}>{n}</span>
          </span>
        ) : l];
      })} />

      {onglet === "echeances" ? <EcheancesFournisseurs />
        : onglet === "titres" ? <TitresFournisseurs />
        : onglet === "dettes" ? <DettesFournisseurs onFactureCreee={factureDepuisReceptions} />
        : onglet === "receptions" ? <ReceptionsFournisseur onFactureCreee={factureDepuisReceptions} />
          : onglet === "avoirs" ? <AvoirsFournisseur onOuvrirFacture={(id) => setViewId(id)} />
            : onglet === "propositions" ? (
              <PropositionAchat fournisseurs={fournisseurs} onCommandesCreees={(bcs) => setMsg({ type: "success", text: `${bcs.length} bon(s) de commande créé(s) en brouillon : onglet « Bons de commande » pour les vérifier et les envoyer.` })} />
            ) : onglet === "commandes" ? (
              <CommandesFournisseur onFactureCreee={(d) => factureDepuisReceptions(d)} />
            ) : (<>
              <PeriodeFilter range={range} onChange={setRange}>
                <div>
                  <label className="form-label">Statut</label>
                  <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
                    <option value="">Tous</option><option value="brouillon">Brouillon</option>
                    <option value="validee">Finalisée</option><option value="annulee">Annulée</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Paiement</label>
                  <select className="form-control-modern" value={paiement} onChange={(e) => setPaiement(e.target.value)}>
                    <option value="">Tous</option><option value="impaye">À payer</option>
                    <option value="non_paye">Non payées</option><option value="partiel">Partiellement payées</option><option value="paye">Payées</option>
                  </select>
                </div>
                <div>
                  <label className="form-label" title="Choisie sur la facture, sinon déduite de ses articles">Destination</label>
                  <select className="form-control-modern" value={destination} onChange={(e) => setDestination(e.target.value)}>
                    <option value="">Toutes</option>
                    {DESTINATIONS.filter(([k]) => k).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1, minWidth: 180 }}>
                  <label className="form-label">Recherche</label>
                  <input className="form-control-modern" placeholder="N°, fournisseur, désignation…" value={search} onChange={(e) => setSearch(e.target.value)} />
                </div>
              </PeriodeFilter>
              <Table rows={lignesAffichees} cols={cols} empty="Aucune facture d'achat sur cette période"
                emptyGuide={{ texte: "Saisissez la facture de votre fournisseur : à sa création, le stock et le coût moyen se mettent à jour.", action: { label: "Nouvelle facture d'achat", onClick: nouvelle }, video: "facture-achat" }} />
            </>)}

      {edit && (
        <FactureAchatEditor
          edit={edit} setEdit={setEditRaw} articles={articles} optionsArticles={optionsArticles}
          fournisseurs={fournisseurs} setFournisseurs={setFournisseurs} familles={familles} tauxProposes={tauxProposes} tvaDefaut={tvaDefaut}
          params={paramsBoutique} busy={busy} canValidate={canValidate}
          erreur={erreurSaisie} onErreurClose={() => setErreurSaisie(null)}
          onClose={() => setEditRaw(null)} onSave={save}
        />
      )}
      {viewId && (
        <FactureAchatView key={viewId} id={viewId} params={paramsBoutique || {}} canValidate={canValidate} canCancel={canCancel}
          onClose={() => { setViewId(null); load(); }} onChanged={load} onEdit={modifier} />
      )}
    </Page>
  );
};

export default Achats;
