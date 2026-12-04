import { useEffect, useRef } from "react";
import { FaPlus, FaTrash, FaKeyboard } from "react-icons/fa";
import SearchSelect from "../../components/reparations/SearchSelect";
import TvaInput from "../../components/common/TvaInput";
import RemiseInput from "../../components/common/RemiseInput";
import { FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { tnd, articleLabel } from "../../utils/atelier";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import { ligneAchatVide } from "./achatLignes";

// ============================================================
// ✅ Saisie d'une facture d'achat au clavier (une ligne = une rangée)
// Tab = champ suivant ; Entrée = ligne suivante (créée si besoin) ;
// raccourcis : Paramètres > Raccourcis clavier > Factures d'achat
// Article vide = ligne libre (hors stock) : la désignation devient obligatoire.
// ============================================================
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
const puHT = (l) => (l.prixSaisis === "TTC" ? r3(Number(l.prixUnitaire || 0) / (1 + (Number(l.tauxTVA) || 0) / 100)) : l.prixUnitaire);
const puTTC = (l) => (l.prixSaisis === "TTC" ? l.prixUnitaire : r3(Number(l.prixUnitaire || 0) * (1 + (Number(l.tauxTVA) || 0) / 100)));

const FactureAchatEditor = ({
  edit, setEdit, articles, optionsArticles, fournisseurs, familles, tauxProposes, params,
  nouvelleLigne, choisirArticle, calcLigne, totaux, busy, onClose, onSave, onSaveValider, canValidate,
}) => {
  const zoneRef = useRef(null);
  const touches = raccourcisDe(params, "achat");
  const lignes = edit.lignes;

  const focusChamp = (i, champ) => setTimeout(() => {
    const el = zoneRef.current?.querySelector(`[data-l="${i}"][data-c="${champ}"]`);
    const cible = el && (el.matches("input, select, textarea") ? el : el.querySelector("input:not([disabled]), select, textarea"));
    if (cible) { cible.focus(); cible.select?.(); }
  }, 0);
  const setLigne = (i, k, v) => setEdit((e) => ({ ...e, lignes: e.lignes.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));

  // Ouverture : curseur dans la première ligne vide (sinon le fournisseur)
  useEffect(() => {
    const t = setTimeout(() => {
      const i = lignes.findIndex(ligneAchatVide);
      if (i >= 0) focusChamp(i, "article");
      else zoneRef.current?.querySelector('[data-c="fournisseur"]')?.focus();
    }, 350);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const ajouterLigne = () => {
    const n = lignes.length;
    if (n && ligneAchatVide(lignes[n - 1])) { focusChamp(n - 1, "article"); return; }
    setEdit((e) => ({ ...e, lignes: [...e.lignes, nouvelleLigne()] }));
    focusChamp(n, "article");
  };
  const supprimerLigne = (i) => {
    if (lignes[i]?.stockEntre) return; // ligne reçue (bon de réception) : non supprimable
    setEdit((e) => ({ ...e, lignes: e.lignes.length > 1 ? e.lignes.filter((_, j) => j !== i) : [nouvelleLigne()] }));
    focusChamp(Math.max(0, i - 1), lignes.length > 1 ? "qte" : "article");
  };
  const choisir = (i, id) => {
    choisirArticle(i, id);
    focusChamp(i, id ? "qte" : "designation"); // article → quantité ; vide → ligne libre (désignation)
  };
  const ligneSuivante = (i) => {
    if (ligneAchatVide(lignes[i])) { focusChamp(i, "article"); return; }
    if (i < lignes.length - 1) { focusChamp(i + 1, lignes[i + 1].stock ? "qte" : "article"); return; }
    ajouterLigne();
  };
  // Entrée : jamais d'envoi du formulaire ; dans une ligne = ligne suivante
  const onKeyDownZone = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.tagName !== "INPUT" && t.tagName !== "SELECT") return;
    e.preventDefault();
    const ligne = t.closest("[data-ligne]");
    if (ligne && t.closest("[data-c]")?.dataset.c !== "article") ligneSuivante(Number(ligne.dataset.ligne));
  };
  const ligneActive = () => {
    const el = document.activeElement?.closest?.("[data-ligne]");
    return el && zoneRef.current?.contains(el) ? Number(el.dataset.ligne) : -1;
  };

  useRaccourcis(touches, {
    enregistrer: () => { if (!busy) onSave(); },
    valider: () => { if (!busy && canValidate) onSaveValider(); },
    article: () => ajouterLigne(),
    fournisseur: () => zoneRef.current?.querySelector('[data-c="fournisseur"]')?.focus(),
    supprimerLigne: () => { const i = ligneActive(); if (i >= 0) supprimerLigne(i); },
  });
  const aide = [["enregistrer", "Brouillon"], ...(canValidate ? [["valider", "Valider"]] : []), ["article", "Article"], ["fournisseur", "Fournisseur"], ["supprimerLigne", "Suppr. ligne"]]
    .filter(([a]) => touches[a]);

  return (
    <FormModal show size="xl" title={edit._id ? `Modifier ${edit.numero}` : "Nouvelle facture d'achat"} onClose={onClose} onSubmit={onSave} busy={busy}
      submitLabel={`Enregistrer en brouillon${touches.enregistrer ? ` (${libelleTouche(touches.enregistrer)})` : ""}`}
      extraButtons={canValidate && (
        <button type="button" className="btn-modern btn-modern-outline" disabled={busy} onClick={onSaveValider}>
          Enregistrer et valider{touches.valider ? ` (${libelleTouche(touches.valider)})` : ""}
        </button>
      )}>
      <div ref={zoneRef} onKeyDown={onKeyDownZone}>
        {aide.length > 0 && (
          <div className="doc-raccourcis" aria-label="Raccourcis clavier">
            <FaKeyboard />
            {aide.map(([a, l]) => <span key={a}><kbd>{libelleTouche(touches[a])}</kbd> {l}</span>)}
            <span><kbd>Entrée</kbd> ligne suivante</span>
          </div>
        )}
        <div className="row g-3 mb-4">
          <Field label="Fournisseur" col="col-12 col-md-4">
            <select data-c="fournisseur" className="form-control-modern" value={edit.fournisseurRef} onChange={(e) => setEdit({ ...edit, fournisseurRef: e.target.value })}>
              <option value="">— Aucun —</option>
              {fournisseurs.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
            </select>
          </Field>
          <Field label="N° facture fournisseur" col="col-6 col-md-3"><input className="form-control-modern" value={edit.factureNumero} onChange={(e) => setEdit({ ...edit, factureNumero: e.target.value })} /></Field>
          <Field label="Date" col="col-6 col-md-2"><input type="date" className="form-control-modern" value={edit.dateDepense} onChange={(e) => setEdit({ ...edit, dateDepense: e.target.value })} /></Field>
          <Field label="Mode de paiement" col="col-12 col-md-3">
            <select className="form-control-modern" value={edit.modePaiement} onChange={(e) => setEdit({ ...edit, modePaiement: e.target.value })}>
              {[["ESPECES", "Espèces"], ["CHEQUE", "Chèque"], ["TRAITE", "Traite"], ["VIREMENT", "Virement"], ["CARTE", "Carte"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            {/* ✅ Dette fournisseur : payée plus tard (Achats › Ce que je dois) */}
            <label className="d-flex align-items-center gap-2 mt-2" style={{ fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" checked={!!edit.paiementDiffere} onChange={(e) => setEdit({ ...edit, paiementDiffere: e.target.checked })} />
              À payer plus tard (crédit fournisseur)
            </label>
          </Field>
        </div>
        {edit.paiementDiffere && !edit.fournisseurRef && (
          <div className="at-alert at-alert-warning mb-3">Facture à crédit : choisissez le fournisseur dans la liste pour suivre ce que vous lui devez.</div>
        )}
        {lignes.some((l) => l.stockEntre) && (
          <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
            Marchandise déjà entrée en stock par le bon de réception : les quantités reçues sont fixées, seul le prix peut changer (le coût moyen sera corrigé).
          </div>
        )}

        <div className="at-card-title">Lignes de la facture</div>
        <div className="doc-table-wrap">
          <table className="doc-table">
            <thead>
              <tr>
                <th className="doc-col-num">#</th>
                <th className="doc-col-article">Article (vide = ligne libre)</th>
                <th className="doc-col-designation">Désignation</th>
                <th className="doc-col-qte">Qté</th>
                <th className="doc-col-prix">PU HT</th>
                <th className="doc-col-tva">TVA %</th>
                <th className="doc-col-prix">PU TTC</th>
                <th className="doc-col-remise">Remise</th>
                <th className="doc-col-frais">Frais</th>
                <th className="doc-col-total">Montant TTC</th>
                <th className="doc-col-sup" aria-label="Supprimer" />
              </tr>
            </thead>
            <tbody>
              {lignes.map((l, i) => {
                const a = l.stock ? articles.find((x) => x._id === l.stock) : null;
                const tvaA = Number(l.tauxTVA) || 0;
                const prixChange = (champ, v) => setEdit((e) => ({ ...e, lignes: e.lignes.map((x, j) => (j === i ? { ...x, prixUnitaire: v, prixSaisis: champ } : x)) }));
                return (
                  <tr key={i} data-ligne={i}>
                    <td className="doc-col-num" data-titre="#">{i + 1}</td>
                    <td className="doc-col-article" data-titre="Article">
                      <div data-l={i} data-c="article">
                        <SearchSelect scannable tabBoutons={-1} options={optionsArticles} value={l.stock} onChange={(v) => choisir(i, v)} placeholder="Code, référence ou nom" />
                      </div>
                      {a && (
                        <div className="doc-etat-mini">
                          Stock {a.quantite ?? 0} {a.unite || ""}
                          {a.dernierCoutAchat != null && <> · dernier achat {tnd(a.dernierCoutAchat)} HT</>}
                          {a.cmp != null && <> · CMP {tnd(a.cmp)}</>}
                        </div>
                      )}
                    </td>
                    <td className="doc-col-designation" data-titre="Désignation">
                      {l.stock
                        ? <input className="form-control-modern doc-champ-gris" disabled value={articleLabel(a)} title="Article du stock" />
                        : <input data-l={i} data-c="designation" className="form-control-modern" placeholder="Désignation (ligne libre)" value={l.designation} onChange={(e) => setLigne(i, "designation", e.target.value)} />}
                    </td>
                    <td className="doc-col-qte" data-titre="Qté">
                      <input data-l={i} data-c="qte" type="number" step="0.001" min="0" className={`form-control-modern${l.stockEntre ? " doc-champ-gris" : ""}`} value={l.quantite}
                        disabled={!!l.stockEntre} title={l.stockEntre ? "Quantité reçue (bon de réception)" : undefined} onChange={(e) => setLigne(i, "quantite", e.target.value)} />
                    </td>
                    <td className="doc-col-prix" data-titre="PU HT">
                      <input data-l={i} data-c="puHT" type="number" step="0.001" min="0" className="form-control-modern" value={puHT(l)} tabIndex={l.prixSaisis === "TTC" ? -1 : undefined}
                        style={l.prixSaisis !== "TTC" ? { fontWeight: 600 } : undefined} onChange={(e) => prixChange("HT", e.target.value)} />
                    </td>
                    <td className="doc-col-tva" data-titre="TVA %">
                      {l.stock
                        ? <input className="form-control-modern doc-champ-gris" disabled title="TVA du produit (non modifiable)" value={`${tvaA.toLocaleString("fr-FR")} %`} />
                        : <TvaInput value={l.tauxTVA} onChange={(v) => setLigne(i, "tauxTVA", v)} taux={tauxProposes} />}
                    </td>
                    <td className="doc-col-prix" data-titre="PU TTC">
                      <input data-l={i} data-c="puTTC" type="number" step="0.001" min="0" className="form-control-modern" value={puTTC(l)} tabIndex={l.prixSaisis === "TTC" ? undefined : -1}
                        style={l.prixSaisis === "TTC" ? { fontWeight: 600 } : undefined} onChange={(e) => prixChange("TTC", e.target.value)} />
                    </td>
                    <td className="doc-col-remise" data-titre={`Remise ${l.remiseType === "pct" ? "(%)" : "(DT HT)"}`}>
                      <RemiseInput type={l.remiseType === "pct" ? "pct" : "montant"} valeur={l.remiseType === "pct" ? l.remisePct : l.remise} boutonTabIndex={-1}
                        inputProps={{ "data-l": i, "data-c": "remise" }}
                        onChange={(type, v) => setEdit((e) => ({ ...e, lignes: e.lignes.map((x, j) => (j === i ? (type === "pct" ? { ...x, remiseType: "pct", remisePct: v, remise: 0 } : { ...x, remiseType: "montant", remise: v, remisePct: 0 }) : x)) }))} />
                    </td>
                    <td className="doc-col-frais" data-titre="Frais (hors TVA)">
                      <input data-l={i} data-c="frais" type="number" step="0.001" min="0" className="form-control-modern" value={l.fraisImputables} onChange={(e) => setLigne(i, "fraisImputables", e.target.value)} />
                    </td>
                    <td className="doc-col-total" data-titre="Montant TTC">{tnd(calcLigne(l).ttc)}</td>
                    <td className="doc-col-sup">
                      {!l.stockEntre && <IconBtn tabIndex={-1} title={`Supprimer la ligne${touches.supprimerLigne ? ` (${libelleTouche(touches.supprimerLigne)})` : ""}`} tone="danger" onClick={() => supprimerLigne(i)}><FaTrash /></IconBtn>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-2">
          <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={ajouterLigne}>
            <FaPlus /> Ajouter une ligne{touches.article ? ` (${libelleTouche(touches.article)})` : ""}
          </button>
          {/* ✅ Remise sur toute la facture d'achat (HT, répartie au prorata → coût et CMP justes) */}
          <div className="doc-champ" style={{ width: 210 }}>
            <label>Remise globale {edit.remiseGlobaleType === "montant" ? "(DT HT)" : "(%)"}</label>
            <RemiseInput type={edit.remiseGlobaleType || "pct"} valeur={edit.remiseGlobaleValeur} ariaLabel="Remise globale"
              onChange={(type, v) => setEdit((e) => ({ ...e, remiseGlobaleType: type, remiseGlobaleValeur: v }))} />
          </div>
        </div>
        <div className="mb-3" style={{ textAlign: "right" }}>
          {totaux.remise > 0 && (
            <div className="at-muted">Total HT avant remise : <b>{tnd(totaux.avantRemise)}</b> · Remise globale : <b style={{ color: "#dc2626" }}>− {tnd(totaux.remise)}</b></div>
          )}
          <div className="at-muted">Total HT (coût du stock) : <b>{tnd(totaux.ht)}</b> · TVA : <b>{tnd(totaux.tva)}</b></div>
          <span className="at-total">Total TTC : {tnd(totaux.ttc)}</span>
        </div>
        <Field label="Famille (lignes hors stock, statistiques Bénéfice)">
          <select className="form-control-modern" value={edit.famille || ""} onChange={(e) => setEdit({ ...edit, famille: e.target.value })}>
            <option value="">Générale — répartie sur toutes les familles</option>
            {familles.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
          </select>
        </Field>
        <Field label="Observation"><input className="form-control-modern" value={edit.observation || ""} onChange={(e) => setEdit({ ...edit, observation: e.target.value })} /></Field>
      </div>
    </FormModal>
  );
};

export default FactureAchatEditor;
