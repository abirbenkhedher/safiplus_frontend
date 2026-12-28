import { useEffect, useRef } from "react";
import { FaKeyboard } from "react-icons/fa";
import RemiseInput from "../../components/common/RemiseInput";
import { FormModal, Field, Alert } from "../../components/atelier/ui";
import { tnd } from "../../utils/atelier";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import FournisseurSelect from "../../components/achats/FournisseurSelect";
import LignesAchatTable from "../../components/achats/LignesAchatTable";
import ChampDestination from "../../components/achats/ChampDestination";
import { calcDocAchat, changerBase, ligneAchatVide, MODES_ACHAT } from "../../components/achats/lignesAchat";

// ============================================================
// ✅ Saisie d'une facture d'achat — même disposition, mêmes champs et mêmes touches
// que la facture de vente (DocumentEditor) : Fournisseur à la place du Client.
//   En-tête : Fournisseur (+) · Prix saisis · Date · N° facture fournisseur · Mode de paiement · Échéance
//   Lignes  : # · Article · Désignation · Qté · PU TTC · TVA % · PU HT · Remise · (Frais) · Total TTC
//   Bas     : Remise globale · Timbre fiscal · Net à payer · Conditions de paiement · Observation
// Bouton principal « Créer la facture » (entrée en stock) ; « Garder en brouillon » discret.
// ============================================================
const FactureAchatEditor = ({
  edit, setEdit, articles, optionsArticles, fournisseurs, setFournisseurs, familles, tauxProposes, tvaDefaut, params,
  busy, erreur, onErreurClose, onClose, onSave, canValidate,
}) => {
  const zoneRef = useRef(null);
  const tableRef = useRef(null);
  const touches = raccourcisDe(params, "achat");
  const set = (k, v) => setEdit((e) => ({ ...e, [k]: v }));
  const setLignes = (fn) => setEdit((e) => ({ ...e, lignes: typeof fn === "function" ? fn(e.lignes) : fn }));
  const base = edit.prixSaisis || "HT";
  const timbreParam = Number(params?.commerce?.timbreFiscal ?? 1);
  const timbre = edit.appliquerTimbre ? timbreParam : 0;
  const lignesPleines = edit.lignes.filter((l) => !ligneAchatVide(l));
  const tot = calcDocAchat(lignesPleines, edit.remiseGlobaleType, edit.remiseGlobaleValeur, timbre);
  const avecFrais = !!edit.afficherFrais || edit.lignes.some((l) => Number(l.fraisImputables) > 0);
  const focusFournisseur = () => setTimeout(() => zoneRef.current?.querySelector('[data-c="fournisseur"]')?.focus(), 0);

  // Ouverture : fournisseur d'abord (comme le client en vente), sinon la première ligne vide
  useEffect(() => {
    const t = setTimeout(() => { if (!edit.fournisseurRef) focusFournisseur(); else tableRef.current?.focusDebut(); }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Entrée dans l'en-tête : jamais d'envoi du formulaire
  const onKeyDownZone = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey) return;
    if (["INPUT", "SELECT"].includes(e.target.tagName)) e.preventDefault();
  };

  const finaliser = canValidate;
  useRaccourcis(touches, {
    enregistrer: () => { if (!busy) onSave(false); },
    valider: () => { if (!busy) onSave(finaliser); },
    article: () => tableRef.current?.ajouter("article"),
    ligneLibre: () => tableRef.current?.ajouter("libre"),
    fournisseur: () => focusFournisseur(),
    supprimerLigne: () => tableRef.current?.supprimerActive(),
  });
  const aide = [["enregistrer", "Brouillon"], ["valider", finaliser ? "Valider" : "Enregistrer"], ["article", "Article"], ["fournisseur", "Fournisseur"], ["ligneLibre", "Ligne libre"], ["supprimerLigne", "Suppr. ligne"]]
    .filter(([a]) => touches[a]);

  return (
    <FormModal show size="xl" title={edit._id ? `Modifier la facture d'achat${edit.numero ? ` ${edit.numero}` : ""}` : "Nouvelle facture d'achat"}
      onClose={onClose} onSubmit={() => onSave(finaliser)} busy={busy} submitLabel={finaliser ? "Créer la facture" : "Enregistrer le brouillon"}
      extraButtons={finaliser && (
        <button type="button" className="at-link" style={{ marginRight: "auto" }} disabled={busy} onClick={() => onSave(false)}>Garder en brouillon</button>
      )}>
      <div ref={zoneRef} onKeyDown={onKeyDownZone}>
        <Alert msg={erreur} onClose={onErreurClose} />
        {aide.length > 0 && (
          <div className="doc-raccourcis" aria-label="Raccourcis clavier">
            <FaKeyboard />
            {aide.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
            <span><kbd>Entrée</kbd> ligne suivante</span>
          </div>
        )}
        <div className="row g-3 mb-3">
          <Field label="Fournisseur" col="col-12 col-md-4">
            <FournisseurSelect fournisseurs={fournisseurs} setFournisseurs={setFournisseurs} value={edit.fournisseurRef} libelleVide="— Choisir —"
              selectProps={{ "data-c": "fournisseur" }} onChange={(id) => { set("fournisseurRef", id); if (id) tableRef.current?.focusDebut(); }} />
          </Field>
          <Field label="Prix saisis" col="col-6 col-md-2">
            <select className="form-control-modern" value={base} onChange={(e) => setEdit((x) => ({ ...x, prixSaisis: e.target.value, lignes: changerBase(x.lignes, e.target.value) }))}>
              <option value="TTC">TTC</option><option value="HT">HT</option>
            </select>
          </Field>
          <ChampDestination value={edit.destination} onChange={(v) => set("destination", v)} />
          <Field label="Date" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={edit.dateDepense} onChange={(e) => set("dateDepense", e.target.value)} /></Field>
          <Field label="N° facture fournisseur" col="col-6 col-md-2"><input className="form-control-modern" value={edit.factureNumero} onChange={(e) => set("factureNumero", e.target.value)} /></Field>
          <Field label="Mode de paiement" col="col-6 col-md-2">
            <select className="form-control-modern" value={edit.paiement} onChange={(e) => set("paiement", e.target.value)}>
              {MODES_ACHAT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          {["CREDIT", "TRAITE"].includes(edit.paiement) && (
            <Field label={edit.paiement === "TRAITE" ? "Échéance de la traite" : "Échéance"} col="col-6 col-md-2">
              <input type="date" className="form-control-modern" value={edit.dateEcheance || ""} onChange={(e) => set("dateEcheance", e.target.value)} />
            </Field>
          )}
        </div>
        {edit.paiement === "CREDIT" && !edit.fournisseurRef && (
          <div className="at-alert at-alert-warning mb-3">Facture à crédit : choisissez le fournisseur pour suivre ce que vous lui devez (« Ce que je dois »).</div>
        )}
        {/* ✅ Acompte payé maintenant (facture à crédit) ou traite / chèque pour toute la facture : règlement créé à la validation */}
        {(() => {
          const titreTotal = ["TRAITE", "CHEQUE"].includes(edit.paiement);
          const acompte = edit.paiement === "CREDIT";
          if (!titreTotal && !acompte) return null;
          if (titreTotal && !edit.fournisseurRef) {
            return <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>Choisissez le fournisseur dans la liste pour suivre {edit.paiement === "TRAITE" ? "cette traite" : "ce chèque"} jusqu'au débit (sinon la facture est comptée payée tout de suite).</div>;
          }
          const ac = edit.acompte || { montant: "", mode: "ESPECES" };
          const t = edit.titre || {};
          const setAc = (k, v) => setEdit((x) => ({ ...x, acompte: { ...(x.acompte || { montant: "", mode: "ESPECES" }), [k]: v } }));
          const setT = (k, v) => setEdit((x) => ({ ...x, titre: { ...(x.titre || {}), [k]: v } }));
          const modeTitre = titreTotal ? edit.paiement : ac.mode;
          const avecTitre = ["TRAITE", "CHEQUE"].includes(modeTitre) && (titreTotal || Number(ac.montant) > 0);
          const reste = Math.max(0, Math.round((tot.net - (edit.montantRegle || 0)) * 1000) / 1000);
          return (
            <div className="card-modern mb-3" style={{ padding: 12 }}>
              <b style={{ fontSize: 13.5 }}>{titreTotal ? `${edit.paiement === "TRAITE" ? "Traite" : "Chèque"} pour toute la facture (${tnd(reste)})` : "Acompte payé maintenant (facultatif)"}</b>
              <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
                {titreTotal
                  ? "La facture est enregistrée à crédit, couverte par ce titre : il reste « à débiter » jusqu'au débit bancaire (onglet « Traites & chèques émis »)."
                  : `Laissez vide si rien n'est payé. À la validation, l'acompte est enregistré sur cette facture ; le reste (${tnd(Math.max(0, Math.round((reste - (Number(ac.montant) || 0)) * 1000) / 1000))}) reste à payer.`}
              </div>
              <div className="row g-2">
                {acompte && (
                  <>
                    <Field label="Montant de l'acompte" col="col-6 col-md-3"><input type="number" min="0" step="0.001" className="form-control-modern" value={ac.montant} onChange={(e) => setAc("montant", e.target.value)} /></Field>
                    <Field label="Mode" col="col-6 col-md-3">
                      <select className="form-control-modern" value={ac.mode} onChange={(e) => setAc("mode", e.target.value)}>
                        {MODES_ACHAT.filter(([v]) => v !== "CREDIT").map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </Field>
                  </>
                )}
                {(avecTitre || (acompte && ac.mode === "VIREMENT")) && <Field label="N° (traite, chèque, virement)" col="col-6 col-md-3"><input className="form-control-modern" value={t.reference || ""} onChange={(e) => setT("reference", e.target.value)} /></Field>}
                {avecTitre && (
                  <>
                    <Field label="Banque" col="col-6 col-md-3"><input className="form-control-modern" value={t.banque || ""} onChange={(e) => setT("banque", e.target.value)} /></Field>
                    <Field label="Compte débité" col="col-6 col-md-3"><input className="form-control-modern" value={t.compteBancaire || ""} onChange={(e) => setT("compteBancaire", e.target.value)} placeholder="ex. BIAT 0123" /></Field>
                    {acompte && <Field label="Échéance du titre" col="col-6 col-md-3"><input type="date" className="form-control-modern" value={t.dateEcheance || ""} onChange={(e) => setT("dateEcheance", e.target.value)} /></Field>}
                    <div className="col-12 col-md-6 d-flex align-items-end">
                      <label className="d-flex align-items-center gap-2 mb-2" style={{ cursor: "pointer" }}>
                        <input type="checkbox" checked={!!t.nonRemis} onChange={(e) => setT("nonRemis", e.target.checked)} />
                        Préparé, pas encore remis au fournisseur
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}
        {edit.montantRegle > 0 && (
          <div className="at-alert at-alert-info mb-3">
            Avances déjà payées au fournisseur sur les bons de livraison : <b>{tnd(edit.montantRegle)}</b>. Elles sont déduites : reste à payer {tnd(Math.max(0, Math.round((tot.net - edit.montantRegle) * 1000) / 1000))} (mode « À crédit »).
          </div>
        )}
        {edit.lignes.some((l) => l.stockEntre) && (
          <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
            Marchandise déjà entrée en stock par le bon de livraison : les quantités reçues sont fixées, seul le prix peut changer (le coût moyen sera corrigé).
          </div>
        )}

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="at-card-title mb-0">Lignes</div>
          <label className="d-flex align-items-center gap-2" style={{ fontSize: 12.5, cursor: "pointer" }} title="Transport, douane… ajoutés au coût d'achat (hors TVA)">
            <input type="checkbox" checked={avecFrais} disabled={edit.lignes.some((l) => Number(l.fraisImputables) > 0)} onChange={(e) => set("afficherFrais", e.target.checked)} />
            Frais d'approche
          </label>
        </div>
        <LignesAchatTable ref={tableRef} destination={edit.destination || ""} fournisseur={(fournisseurs || []).find((x) => x._id === (edit.fournisseurRef?._id || edit.fournisseurRef)) || null} lignes={edit.lignes} setLignes={setLignes} articles={articles} optionsArticles={optionsArticles}
          base={base} tauxProposes={tauxProposes} tvaDefaut={tvaDefaut} remise frais={avecFrais} touches={touches} />

        {/* ✅ Remise sur tout le document (répartie sur les lignes avant TVA) */}
        <div className="doc-remise-globale">
          <div className="doc-champ">
            <label>Remise globale {edit.remiseGlobaleType === "montant" ? "(DT HT)" : "(%)"}</label>
            <RemiseInput type={edit.remiseGlobaleType || "pct"} valeur={edit.remiseGlobaleValeur} ariaLabel="Remise globale"
              onChange={(type, v) => setEdit((x) => ({ ...x, remiseGlobaleType: type, remiseGlobaleValeur: v }))} />
          </div>
        </div>
        <div style={{ textAlign: "right" }} className="mb-3">
          {tot.remise > 0 && (
            <div className="at-muted">Total avant remise : <b>{tnd(tot.avantRemise)}</b> · Remise globale : <b style={{ color: "#dc2626" }}>− {tnd(tot.remise)}</b></div>
          )}
          <div className="at-muted">Total HT : <b>{tnd(tot.ht)}</b> · TVA : <b>{tnd(tot.tva)}</b>{timbre ? <> · Timbre : <b>{tnd(timbre)}</b></> : null}</div>
          <span className="at-total">Net à payer : {tnd(tot.net)}</span>
        </div>
        <div className="form-check form-switch mb-3">
          <input id="timbre-achat" type="checkbox" role="switch" className="form-check-input" checked={!!edit.appliquerTimbre} onChange={(e) => set("appliquerTimbre", e.target.checked)} />
          <label htmlFor="timbre-achat" className="form-check-label" style={{ fontSize: 13.5 }}>Timbre fiscal sur la facture du fournisseur ({tnd(timbreParam)})</label>
        </div>
        <div className="row g-3">
          <Field label="Conditions de paiement" col="col-12 col-md-6">
            <input className="form-control-modern" placeholder="Ex. : comptant, 30 jours…" value={edit.conditionsPaiement || ""} onChange={(e) => set("conditionsPaiement", e.target.value)} />
          </Field>
          <Field label="Observation" col="col-12 col-md-6">
            <input className="form-control-modern" value={edit.observation || ""} onChange={(e) => set("observation", e.target.value)} />
          </Field>
          <Field label="Famille (lignes hors stock, statistiques Bénéfice)" col="col-12 col-md-6">
            <select className="form-control-modern" value={edit.famille || ""} onChange={(e) => set("famille", e.target.value)}>
              <option value="">Générale — répartie sur toutes les familles</option>
              {familles.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
            </select>
          </Field>
        </div>
      </div>
    </FormModal>
  );
};

export default FactureAchatEditor;
