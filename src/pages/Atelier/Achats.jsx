import { useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import {
  FaPlus, FaCheck, FaBan, FaEdit, FaPaperclip, FaEye, FaFileInvoice, FaHourglassHalf, FaCheckCircle, FaFilePdf, FaPrint, FaUndo, FaMoneyBillWave,
} from "react-icons/fa";
import { getDepenses, createDepense, updateDepense } from "../../api/depenses";
import { getFournisseurs, getParametresAtelier, validerDepense, annulerDepense, uploadPieceJointe, openPieceJointe, getSuiviFactureAchat } from "../../api/atelier";
import DettesFournisseurs from "./DettesFournisseurs";
import PropositionAchat from "./PropositionAchat";
import ReglementFournisseurModal from "./ReglementFournisseurModal";
import RetourFournisseurModal from "./RetourFournisseurModal";
import { useAuth } from "../../context/AuthContext";
import FactureAchatEditor from "./FactureAchatEditor";
import { ligneAchatVide } from "./achatLignes";
import { useArticles } from "../../hooks/useAtelierRefs";
import { useFamilles } from "../../hooks/useFamilles";
import { Page, PageHeader, Alert, Table, FormModal, StatutBadge, PeriodeFilter, IconBtn, Kpi, Tabs } from "../../components/atelier/ui";
import CommandesFournisseur from "./CommandesFournisseur";
import { imprimerFactureAchat } from "../../components/commercial/imprimer";
import { usePeriode, tnd, dateFr, errMsg, askMotif, isoDay, articleLabel } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
const LIGNE = { stock: "", designation: "", quantite: 1, prixUnitaire: 0, prixSaisis: "HT", remiseType: "montant", remise: 0, remisePct: 0, tauxTVA: 19, fraisImputables: 0 };
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
// ✅ Prix unitaire HT ↔ TTC d'une ligne : le champ tapé est conservé, l'autre est calculé
const puHT = (l) => (l.prixSaisis === "TTC" ? r3(Number(l.prixUnitaire || 0) / (1 + (Number(l.tauxTVA) || 0) / 100)) : l.prixUnitaire);
const puTTC = (l) => (l.prixSaisis === "TTC" ? l.prixUnitaire : r3(Number(l.prixUnitaire || 0) * (1 + (Number(l.tauxTVA) || 0) / 100)));
// ✅ Mêmes calculs que le modèle Depense (au millime) :
//   1) HT brut − remise de ligne (% ou montant HT) ; 2) remise globale répartie au prorata ;
//   3) TVA sur le HT net ; frais hors TVA ; coût de revient = HT + frais
const netHTM = (l) => {
  const t = Number(l.tauxTVA) || 0;
  const brut = Math.round(Number(l.prixUnitaire || 0) * 1000 * Number(l.quantite || 0));
  const brutHT = l.prixSaisis === "TTC" ? Math.round(brut / (1 + t / 100)) : brut;
  const rem = l.remiseType === "pct" ? Math.round((brutHT * (Number(l.remisePct) || 0)) / 100) : Math.round(Number(l.remise || 0) * 1000);
  return Math.max(0, brutHT - rem);
};
/** Une ligne (avant remise globale). */
const calcLigne = (l) => {
  const ht = netHTM(l);
  const tva = Math.round((ht * (Number(l.tauxTVA) || 0)) / 100);
  const frais = Math.round(Number(l.fraisImputables || 0) * 1000);
  return { ht: (ht + frais) / 1000, tva: tva / 1000, ttc: (ht + tva + frais) / 1000 };
};
/** Totaux de la facture d'achat avec la remise globale. */
const calcFacture = (lignes, type, valeur) => {
  const nets = lignes.map(netHTM);
  const somme = nets.reduce((s, n) => s + n, 0);
  const v = Number(valeur) || 0;
  const G = type === "montant" ? Math.min(Math.round(v * 1000), somme) : Math.round((somme * Math.min(100, v)) / 100);
  const parts = nets.map((n) => (somme > 0 ? Math.floor((G * n) / somme) : 0));
  let reste = G - parts.reduce((s, p) => s + p, 0);
  const ordre = nets.map((n, i) => i).sort((a, b) => nets[b] - nets[a]);
  for (let k = 0; reste > 0 && ordre.length; k = (k + 1) % ordre.length) { parts[ordre[k]] += 1; reste -= 1; }
  let ht = 0; let tva = 0; let frais = 0;
  lignes.forEach((l, i) => {
    const h = nets[i] - parts[i];
    ht += h; tva += Math.round((h * (Number(l.tauxTVA) || 0)) / 100); frais += Math.round(Number(l.fraisImputables || 0) * 1000);
  });
  return { avantRemise: somme / 1000, remise: G / 1000, ht: (ht + frais) / 1000, tva: tva / 1000, ttc: (ht + tva + frais) / 1000 };
};

const Achats = () => {
  const { hasPermission } = useAuth();
  const canValidate = hasPermission("achats");
  const canCancel = hasPermission("operations_annuler");
  const articles = useArticles();
  const [fournisseurs, setFournisseurs] = useState([]);
  const familles = useFamilles();
  const [range, setRange] = usePeriode("achats");
  const [statut, setStatut] = useFiltreMemoire("achats:statut", "");
  const [rows, setRows] = useState([]);
  const [edit, setEditRaw] = useState(null);
  // ✅ Vue globale = consultation : pas d'ouverture du formulaire
  const setEdit = (v) => { if (v && !edit && blockInGlobalView()) return; setEditRaw(v); };
  const [view, setView] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tvaDefaut, setTvaDefaut] = useState(19);
  const [tauxProposes, setTauxProposes] = useState([7, 19]);
  const [paramsImpression, setParamsImpression] = useState({}); // en-tête de la boutique (impression)
  const [paramsBoutique, setParamsBoutique] = useState(null); // raccourcis clavier
  // ✅ Onglets : factures d'achat | bons de commande fournisseur
  const [onglet, setOnglet] = useFiltreMemoire("achats:onglet", "factures");
  // ✅ Détail : paiement, règlements, retours / avoirs fournisseur
  const [suivi, setSuivi] = useState(null);
  const [retour, setRetour] = useState(false);
  const [payer, setPayer] = useState(null);
  const chargerSuivi = (d) => {
    setSuivi(null);
    if (d?.statut === "validee") getSuiviFactureAchat(d._id).then((r) => setSuivi(r.data.data)).catch(() => {});
  };
  useEffect(() => { chargerSuivi(view); }, [view?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = () =>
    getDepenses({ type: "ACHAT", statut: statut || undefined, dateDebut: range.from, dateFin: range.to, limit: 500 })
      .then((r) => setRows(r.data.data)).catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, [range, statut]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { getFournisseurs({ actifs: "true" }).then((r) => setFournisseurs(r.data.data)).catch(() => {}); }, []);
  // ✅ Taux de TVA par défaut des lignes = taux des paramètres atelier de la boutique
  useEffect(() => {
    getParametresAtelier().then((r) => {
      const t = Number(r.data?.data?.tauxTVA); if (t >= 0) setTvaDefaut(t);
      if (Array.isArray(r.data?.data?.tauxTVAAutorises)) setTauxProposes(r.data.data.tauxTVAAutorises);
      setParamsImpression({ commerce: r.data?.data?.commerce || {} });
      setParamsBoutique(r.data?.data || null);
    }).catch(() => {});
  }, []);
  const nouvelleLigne = () => ({ ...LIGNE, tauxTVA: tvaDefaut });

  const openNew = () => setEdit({ famille: "", fournisseurRef: "", factureNumero: "", dateDepense: isoDay(), modePaiement: "ESPECES", paiementDiffere: false, observation: "", remiseGlobaleType: "pct", remiseGlobaleValeur: "", lignes: [nouvelleLigne()] });
  // ✅ Recherche d'article ; au choix : TVA du produit (figée) + dernier prix d'achat HT proposé
  const optionsArticles = useMemo(() => articles.map((a) => ({
    value: a._id, code: a.code || "", reference: a.reference || "", label: `${articleLabel(a)} (stock ${a.quantite ?? 0})`,
  })), [articles]);
  const choisirArticle = (i, id) => {
    const a = articles.find((x) => x._id === id);
    setEdit((e) => ({
      ...e,
      lignes: e.lignes.map((l, j) => {
        if (j !== i) return l;
        if (!a) return { ...l, stock: "" };
        const pu = a.dernierCoutAchat ?? a.cmp;
        return {
          ...l, stock: id, designation: "",
          tauxTVA: a.tauxTVA ?? tvaDefaut,
          ...(pu !== null && pu !== undefined && !Number(l.prixUnitaire) ? { prixUnitaire: r3(pu), prixSaisis: "HT" } : {}),
        };
      }),
    }));
  };

  // valider = true : enregistrée PUIS validée (entrée en stock), après confirmation
  const save = async (valider = false) => {
    if (busy) return;
    const lignes = edit.lignes.filter((l) => !ligneAchatVide(l)); // ligne de saisie restée vide : ignorée
    if (!lignes.length) { setMsg({ text: "Ajoutez au moins une ligne" }); return; }
    if (valider && !(await confirmer({ message: "Enregistrer et valider cette facture ? Le stock et les coûts seront mis à jour." }))) return;
    setBusy(true);
    try {
      const f = fournisseurs.find((x) => x._id === edit.fournisseurRef);
      const body = {
        type: "ACHAT", famille: edit.famille || null, fournisseurRef: edit.fournisseurRef || null, fournisseur: f?.nom || edit.fournisseur || "",
        factureNumero: edit.factureNumero, dateDepense: edit.dateDepense, modePaiement: edit.modePaiement, paiementDiffere: !!edit.paiementDiffere,
        observation: edit.observation,
        remiseGlobaleType: edit.remiseGlobaleType || "pct", remiseGlobaleValeur: Number(edit.remiseGlobaleValeur) || 0,
        lignes: lignes.map((l) => ({ ...l, stock: l.stock || null })),
      };
      const r = edit._id ? await updateDepense(edit._id, body) : await createDepense(body);
      const id = edit._id || r?.data?.data?._id;
      setEdit(null);
      if (valider && id) {
        try {
          await validerDepense(id);
          setMsg({ type: "success", text: "Facture enregistrée et validée : stock et coûts mis à jour" });
        } catch (e) { setMsg({ text: `Facture enregistrée en brouillon, mais non validée : ${errMsg(e)}` }); }
      } else {
        setMsg({ type: "success", text: "Facture enregistrée en brouillon" });
      }
      load();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const act = async (fn, ok) => {
    try { await fn(); setMsg({ type: "success", text: ok }); load(); } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  const totaux = calcFacture(edit?.lignes || [], edit?.remiseGlobaleType, edit?.remiseGlobaleValeur);
  const sumBy = (st) => r3(rows.filter((r) => r.statut === st).reduce((s, r) => s + (r.montant || 0), 0));
  const nbBrouillons = rows.filter((r) => r.statut === "brouillon").length;

  return (
    <Page>
      <PageHeader icon={<FaFileInvoice />} title="Achats" subtitle="Bons de commande fournisseur et factures d'achat (la validation d'une facture met à jour le stock et le coût moyen)">
        {onglet === "factures" && <button className="btn-modern btn-modern-primary" onClick={openNew}><FaPlus /> Nouvelle facture</button>}
      </PageHeader>
      <Tabs tabs={[["factures", "Factures d'achat"], ["commandes", "Bons de commande"], ["propositions", "Que commander ?"], ["dettes", "Ce que je dois"]]} value={onglet} onChange={setOnglet} />
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      {onglet === "dettes" ? <DettesFournisseurs /> : onglet === "propositions" ? (
        <PropositionAchat fournisseurs={fournisseurs} onCommandesCreees={(bcs) => setMsg({ type: "success", text: `${bcs.length} bon(s) de commande créé(s) en brouillon : onglet « Bons de commande » pour les vérifier et les envoyer.` })} />
      ) : onglet === "commandes" ? (
        <CommandesFournisseur onFactureCreee={(d) => { setOnglet("factures"); setStatut("brouillon"); load(); if (d) setMsg({ type: "success", text: `Facture d'achat ${d.numero} créée en brouillon : vérifiez les quantités et prix reçus puis validez-la (entrée en stock).` }); }} />
      ) : (<>

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4"><Kpi icon={<FaCheckCircle />} tone="success" label="Achats validés" value={tnd(sumBy("validee"))} hint={`${rows.filter((r) => r.statut === "validee").length} facture(s)`} /></div>
        <div className="col-6 col-md-4"><Kpi icon={<FaHourglassHalf />} tone="warning" label="Brouillons à valider" value={nbBrouillons} hint={tnd(sumBy("brouillon"))} /></div>
        <div className="col-6 col-md-4"><Kpi icon={<FaBan />} tone="gray" label="Annulées" value={tnd(sumBy("annulee"))} /></div>
      </div>

      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Statut</label>
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="">Tous</option><option value="brouillon">Brouillon</option>
            <option value="validee">Validée</option><option value="annulee">Annulée</option>
          </select>
        </div>
      </PeriodeFilter>

      <Table
        rows={rows}
        empty="Aucune facture d'achat sur cette période"
        emptyGuide={{ texte: "Saisissez la facture de votre fournisseur : à la validation, le stock et le coût moyen se mettent à jour.", action: { label: "Nouvelle facture", onClick: openNew }, video: "facture-achat" }}
        cols={[
          { label: "N°", render: (r) => <b>{r.numero}</b> },
          { label: "Date", render: (r) => dateFr(r.dateDepense) },
          { label: "Fournisseur", render: (r) => r.fournisseurRef?.nom || r.fournisseur || "—" },
          { label: "Réf. facture", render: (r) => r.factureNumero || "—" },
          { label: "Lignes", right: true, render: (r) => r.lignes?.length || 0 },
          { label: "Montant TTC", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
          { label: "Statut", render: (r) => <StatutBadge statut={r.statut} /> },
          // ✅ Paiement : comptant, ou à crédit avec le reste à payer
          {
            label: "Paiement", render: (r) => {
              if (r.statut !== "validee") return r.paiementDiffere ? <span className="at-muted">à crédit</span> : null;
              if (!r.paiementDiffere) return <span className="at-muted">comptant</span>;
              const reste = r3(Number(r.montant) - Number(r.montantAvoirs || 0) - Number(r.montantRegle || 0));
              return reste > 0
                ? <span className="badge-modern badge-modern-danger">Reste {tnd(reste)}</span>
                : <span className="badge-modern badge-modern-success">Payée</span>;
            },
          },
          {
            label: "", render: (r) => (
              <div className="at-actions">
                <IconBtn title="Détail" onClick={() => setView(r)}><FaEye /></IconBtn>
                <IconBtn title="Imprimer / PDF" onClick={() => imprimerFactureAchat(r, paramsImpression)}><FaPrint /></IconBtn>
                {r.statut === "brouillon" && (
                  <IconBtn title="Modifier" onClick={() => setEdit({ ...r, famille: r.famille?._id || r.famille || "", fournisseurRef: r.fournisseurRef?._id || "", dateDepense: isoDay(new Date(r.dateDepense)), remiseGlobaleType: r.remiseGlobaleType || "pct", remiseGlobaleValeur: r.remiseGlobaleValeur || "", lignes: r.lignes.map((l) => ({ ...l, prixSaisis: l.prixSaisis || r.prixSaisis || "HT", tauxTVA: l.tauxTVA ?? 0, stock: l.stock || "", remiseType: l.remiseType || "montant" })) })}>
                    <FaEdit />
                  </IconBtn>
                )}
                {r.statut === "brouillon" && canValidate && (
                  <IconBtn title="Valider" tone="success" onClick={async () => (await confirmer({ message: `Valider ${r.numero} ? Le stock et les coûts seront mis à jour.` })) && act(() => validerDepense(r._id), "Facture validée")}>
                    <FaCheck />
                  </IconBtn>
                )}
                {r.statut === "validee" && canCancel && (
                  <IconBtn title="Annuler (contre-écriture)" tone="danger" onClick={async () => { const m = await askMotif("Motif d'annulation :"); if (m) act(() => annulerDepense(r._id, m), "Facture annulée"); }}>
                    <FaBan />
                  </IconBtn>
                )}
              </div>
            ),
          },
        ]}
      />
      </>)}

      {/* ---------- Saisie (clavier : FactureAchatEditor) ---------- */}
      {edit && (
        <FactureAchatEditor
          edit={edit} setEdit={setEdit} articles={articles} optionsArticles={optionsArticles}
          fournisseurs={fournisseurs} familles={familles} tauxProposes={tauxProposes} params={paramsBoutique}
          nouvelleLigne={nouvelleLigne} choisirArticle={choisirArticle} calcLigne={calcLigne} totaux={totaux}
          busy={busy} canValidate={canValidate}
          onClose={() => setEdit(null)} onSave={() => save(false)} onSaveValider={() => save(true)}
        />
      )}

      {/* ---------- Détail ---------- */}
      <FormModal show={!!view} size="lg" title={`Facture ${view?.numero || ""}`} onClose={() => setView(null)}>
        {view && (
          <>
            <div className="row g-3 mb-3">
              <div className="col-6 col-md-3"><div className="at-stat-label">Statut</div><StatutBadge statut={view.statut} /></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Fournisseur</div><div className="at-stat-value">{view.fournisseurRef?.nom || view.fournisseur || "—"}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Date</div><div className="at-stat-value">{dateFr(view.dateDepense)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Total TTC</div><div className="at-stat-value">{tnd(view.montant)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">Total HT</div><div className="at-stat-value">{tnd(view.montantHT ?? view.montant)}</div></div>
              <div className="col-6 col-md-3"><div className="at-stat-label">TVA</div><div className="at-stat-value">{tnd(view.montantTVA || 0)}</div></div>
            </div>
            <div className="mb-3">
              <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerFactureAchat(view, paramsImpression)}><FaPrint /> Imprimer / PDF</button>
            </div>
            {suivi?.paiement && (
              <div className="card-modern p-3 mb-3">
                <div className="row g-3">
                  <div className="col-6 col-md-3"><div className="at-stat-label">Paiement</div><div className="at-stat-value">{suivi.paiement.aCredit ? "À crédit" : "Comptant"}</div></div>
                  <div className="col-6 col-md-3"><div className="at-stat-label">Dû (après avoirs)</div><div className="at-stat-value">{tnd(suivi.paiement.du)}</div></div>
                  <div className="col-6 col-md-3"><div className="at-stat-label">Payé</div><div className="at-stat-value">{tnd(suivi.paiement.regle)}</div></div>
                  <div className="col-6 col-md-3">
                    <div className="at-stat-label">{suivi.paiement.reste < 0 ? "Crédit fournisseur" : "Reste à payer"}</div>
                    <div className="at-stat-value" style={{ color: suivi.paiement.reste > 0 ? "#dc2626" : undefined }}>{tnd(Math.abs(suivi.paiement.reste))}</div>
                  </div>
                </div>
                <div className="d-flex gap-2 flex-wrap mt-3">
                  {suivi.paiement.aCredit && suivi.paiement.reste > 0 && view.fournisseurRef && (
                    <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setPayer({ fournisseur: view.fournisseurRef, montantMax: suivi.paiement.reste, facture: view })}><FaMoneyBillWave /> Payer</button>
                  )}
                  {suivi.paiement.du > 0 && (
                    <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRetour(true)}><FaUndo /> Retour / avoir fournisseur</button>
                  )}
                </div>
                {suivi.receptions?.length > 0 && <div className="at-muted mt-2">Bons de réception : {suivi.receptions.map((x) => x.numero).join(", ")}</div>}
                {suivi.reglements?.length > 0 && (
                  <div className="at-muted mt-1">Paiements : {suivi.reglements.map((x) => `${x.numero} ${tnd(x.montant)}${x.statut === "annule" ? " (annulé)" : ""}`).join(" · ")}</div>
                )}
                {suivi.avoirs?.length > 0 && (
                  <div className="at-muted mt-1">Retours / avoirs : {suivi.avoirs.map((x) => `${x.numero} ${tnd(x.montant)} (${x.motif})`).join(" · ")}</div>
                )}
              </div>
            )}
            {view.modeStockApplique && <div className="at-muted mb-2">Mode de stock appliqué à la validation : <b>{view.modeStockApplique}</b></div>}
            {view.motifAnnulation && <Alert type="warning" msg={`Annulée : ${view.motifAnnulation}`} />}
            <Table rows={view.lignes} cols={[
              { key: "designation", label: "Désignation" }, { key: "quantite", label: "Qté", right: true },
              { label: "TVA %", right: true, render: (l) => l.tauxTVA ?? 0 },
              { label: "PU HT", right: true, render: (l) => tnd(puHT({ ...l, prixSaisis: l.prixSaisis || view.prixSaisis })) },
              { label: "PU TTC", right: true, render: (l) => tnd(puTTC({ ...l, prixSaisis: l.prixSaisis || view.prixSaisis })) },
              { label: "Remise HT", right: true, render: (l) => tnd(l.remise) },
              { label: "Frais", right: true, render: (l) => tnd(l.fraisImputables) }, { label: "Coût de revient u. HT", right: true, render: (l) => tnd(l.coutUnitaireRevient) },
              { label: "Montant TTC", right: true, render: (l) => <b>{tnd(l.montant)}</b> },
            ]} />
            <div className="at-card-title mt-4">Pièces justificatives</div>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {(view.piecesJointes || []).length === 0 && <span className="at-muted">Aucune pièce jointe</span>}
              {(view.piecesJointes || []).map((p) => (
                <button key={p._id} type="button" className="at-chip" style={{ border: "none", cursor: "pointer" }} onClick={() => openPieceJointe(view._id, p._id)}>
                  <FaFilePdf /> {p.nom}
                </button>
              ))}
            </div>
            {view.statut !== "annulee" && (
              <label className="btn-modern btn-modern-outline btn-sm" style={{ cursor: "pointer" }}>
                <FaPaperclip /> Joindre un fichier (PDF / image)
                <input type="file" hidden accept="application/pdf,image/*" onChange={async (e) => {
                  const f = e.target.files[0];
                  if (!f) return;
                  try {
                    const r = await uploadPieceJointe(view._id, f);
                    setView({ ...view, piecesJointes: r.data.data });
                  } catch (err) { setMsg({ text: errMsg(err) }); }
                }} />
              </label>
            )}
          </>
        )}
      </FormModal>
      {retour && view && (
        <RetourFournisseurModal facture={view} retournable={suivi?.retournable || {}} onClose={() => setRetour(false)}
          onSaved={(r) => { setRetour(false); setMsg({ type: "success", text: r.message }); load(); chargerSuivi(view); }} />
      )}
      {payer && (
        <ReglementFournisseurModal {...payer} onClose={() => setPayer(null)}
          onSaved={(r) => { setPayer(null); setMsg({ type: "success", text: `${r.numero} enregistré` }); load(); chargerSuivi(view); }} />
      )}
    </Page>
  );
};

export default Achats;
