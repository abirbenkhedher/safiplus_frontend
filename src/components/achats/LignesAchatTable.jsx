import { forwardRef, useImperativeHandle, useRef } from "react";
import { FaPlus, FaTrash, FaPen } from "react-icons/fa";
import SearchSelect from "../reparations/SearchSelect";
import TvaInput from "../common/TvaInput";
import RemiseInput from "../common/RemiseInput";
import { IconBtn } from "../atelier/ui";
import { tnd, articleLabel } from "../../utils/atelier";
import { libelleTouche } from "../../utils/raccourcis";
import { r3, puHT, puTTC, calcLigneAchat, ligneAchatVide, ligneAchatNeuve } from "./lignesAchat";

// ============================================================
// ✅ Tableau des lignes d'un document d'achat — même présentation et même clavier
// que les documents de vente (DocumentEditor) :
//   # · Article (code, nom…) · Désignation · Qté · PU TTC · TVA % · PU HT · Remise · Total TTC
// Tab = champ suivant (seul le prix de la base « Prix saisis » est atteint) ;
// Entrée = ligne suivante (créée si besoin). « + Article du stock » / « + Ligne libre ».
// options : remise (colonne Remise), frais (colonne Frais, hors TVA)
// anciennes : lignes déjà enregistrées, affichées en gris (bon de livraison complété)
// ref : { ajouter(type), supprimerActive(), focusDebut() } pour les raccourcis
// ============================================================
const LignesAchatTable = forwardRef(({
  lignes, setLignes, articles, optionsArticles, base = "HT", tauxProposes, tvaDefaut = 19,
  remise = false, frais = false, anciennes = [], touches = {},
}, ref) => {
  const zoneRef = useRef(null);
  const n0 = anciennes.length;

  const focusChamp = (i, champ) => setTimeout(() => {
    const el = zoneRef.current?.querySelector(`[data-l="${i}"][data-c="${champ}"]`);
    const cible = el && (el.matches("input, select, textarea") ? el : el.querySelector("input:not([disabled]), select, textarea"));
    if (cible) { cible.focus(); cible.select?.(); }
  }, 0);
  const champDe = (l) => (l.stock ? "qte" : l.libre ? "designation" : "article");
  const setLigne = (i, patch) => setLignes((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const ajouter = (type = "article") => {
    const n = lignes.length;
    if (type === "article" && n && ligneAchatVide(lignes[n - 1]) && !lignes[n - 1].libre) { focusChamp(n - 1, "article"); return; }
    setLignes((ls) => [...ls, ligneAchatNeuve(base, tvaDefaut, type)]);
    focusChamp(n, type === "libre" ? "designation" : "article");
  };
  const supprimer = (i) => {
    if (lignes[i]?.stockEntre) return; // reçue par un bon de livraison : non supprimable
    setLignes((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : [ligneAchatNeuve(base, tvaDefaut)]));
    focusChamp(Math.max(0, i - 1), lignes.length > 1 ? "qte" : "article");
  };
  const ligneActive = () => {
    const el = document.activeElement?.closest?.("[data-ligne]");
    return el && zoneRef.current?.contains(el) ? Number(el.dataset.ligne) : -1;
  };
  useImperativeHandle(ref, () => ({
    ajouter,
    supprimerActive: () => { const i = ligneActive(); if (i >= 0) supprimer(i); },
    focusDebut: () => { const i = lignes.findIndex(ligneAchatVide); focusChamp(i >= 0 ? i : lignes.length - 1, i >= 0 ? champDe(lignes[i]) : "qte"); },
  }));

  // Article choisi : TVA du produit (figée) + dernier prix d'achat proposé dans la base du document
  const choisir = (i, id) => {
    const a = articles.find((x) => x._id === id);
    const l = lignes[i];
    if (!a) setLigne(i, { stock: "" });
    else {
      const t = a.tauxTVA ?? tvaDefaut;
      const pu = a.dernierCoutAchat ?? a.cmp;
      const vide = l.prixUnitaire === "" || !Number(l.prixUnitaire);
      setLigne(i, {
        stock: id, libre: false, designation: "", tauxTVA: t,
        ...(pu !== null && pu !== undefined && vide ? { prixUnitaire: base === "TTC" ? r3(pu * (1 + t / 100)) : r3(pu), prixSaisis: base } : {}),
      });
    }
    focusChamp(i, id ? "qte" : "designation");
  };
  const ligneSuivante = (i) => {
    if (ligneAchatVide(lignes[i])) { focusChamp(i, champDe(lignes[i])); return; }
    if (i < lignes.length - 1) { focusChamp(i + 1, champDe(lignes[i + 1])); return; }
    ajouter("article");
  };
  const onKeyDown = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.tagName !== "INPUT" && t.tagName !== "SELECT") return;
    const ligne = t.closest("[data-ligne]");
    if (!ligne) return;
    e.preventDefault();
    if (t.closest("[data-c]")?.dataset.c !== "article") ligneSuivante(Number(ligne.dataset.ligne));
  };

  const tabTTC = base === "TTC" ? undefined : -1;
  const tabHT = base === "HT" ? undefined : -1;
  const nbCol = 9 + (remise ? 1 : 0) + (frais ? 1 : 0);
  const ttcAncienne = (l) => r3(Number(l.prixUnitaire) * Number(l.quantite) * (1 + (Number(l.tauxTVA) || 0) / 100));

  return (
    <div ref={zoneRef} onKeyDown={onKeyDown}>
      <div className="doc-table-wrap">
        <table className="doc-table">
          <thead>
            <tr>
              <th className="doc-col-num">#</th>
              <th className="doc-col-article">Article (code, nom…)</th>
              <th className="doc-col-designation">Désignation</th>
              <th className="doc-col-qte">Qté</th>
              <th className="doc-col-prix">PU TTC</th>
              <th className="doc-col-tva">TVA %</th>
              <th className="doc-col-prix">PU HT</th>
              {remise && <th className="doc-col-remise">Remise</th>}
              {frais && <th className="doc-col-frais" title="Transport, douane… (hors TVA, ajoutés au coût d'achat)">Frais</th>}
              <th className="doc-col-total">Total TTC</th>
              <th className="doc-col-sup" aria-label="Supprimer" />
            </tr>
          </thead>
          <tbody>
            {anciennes.map((l, k) => (
              <tr key={`a${k}`} className="at-muted" title="Déjà enregistrée : en stock">
                <td className="doc-col-num" data-titre="#">{k + 1}</td>
                <td className="doc-col-article" data-titre="Article"><div className="doc-type-ligne">{l.stock ? "Article du stock" : <><FaPen /> Ligne libre</>}</div></td>
                <td className="doc-col-designation" data-titre="Désignation">{l.designation}</td>
                <td className="doc-col-qte" data-titre="Qté">{l.quantite}</td>
                <td className="doc-col-prix" data-titre="PU TTC">{tnd(r3(Number(l.prixUnitaire) * (1 + (Number(l.tauxTVA) || 0) / 100)))}</td>
                <td className="doc-col-tva" data-titre="TVA %">{Number(l.tauxTVA || 0).toLocaleString("fr-FR")} %</td>
                <td className="doc-col-prix" data-titre="PU HT">{tnd(l.prixUnitaire)}</td>
                {remise && <td className="doc-col-remise" />}
                {frais && <td className="doc-col-frais" />}
                <td className="doc-col-total" data-titre="Total TTC">{tnd(ttcAncienne(l))}</td>
                <td className="doc-col-sup" />
              </tr>
            ))}
            {lignes.length === 0 && !n0 && (
              <tr><td colSpan={nbCol} className="at-muted" style={{ padding: 14 }}>Aucune ligne : ajoutez un article du stock ou une ligne libre.</td></tr>
            )}
            {lignes.map((l, i) => {
              const a = l.stock ? articles.find((x) => x._id === String(l.stock)) : null;
              const prix = (champ, v) => setLigne(i, { prixUnitaire: v, prixSaisis: champ });
              return (
                <tr key={i} data-ligne={i}>
                  <td className="doc-col-num" data-titre="#">{n0 + i + 1}</td>
                  <td className="doc-col-article" data-titre="Article">
                    {l.stockEntre
                      ? <div className="at-chip">{l.designation || articleLabel(a)} · déjà en stock (bon de livraison)</div>
                      : l.libre && !l.stock
                        ? <div className="doc-type-ligne"><FaPen /> Ligne libre</div>
                        : (
                          <div data-l={i} data-c="article">
                            <SearchSelect scannable tabBoutons={-1} options={optionsArticles} value={l.stock || ""}
                              onChange={(v) => choisir(i, v)} placeholder="Référence, code-barres ou nom" />
                          </div>
                        )}
                    {a && (
                      <div className="doc-etat-mini">
                        Stock {a.quantite ?? 0} {a.unite || ""}
                        {a.dernierCoutAchat != null && <> · dernier achat <b>{tnd(r3(Number(a.dernierCoutAchat) * (1 + (Number(a.tauxTVA ?? l.tauxTVA) || 0) / 100)))} TTC</b> ({tnd(a.dernierCoutAchat)} HT)</>}
                      </div>
                    )}
                  </td>
                  <td className="doc-col-designation" data-titre="Désignation">
                    {l.stock
                      ? <input className="form-control-modern doc-champ-gris" disabled value={a ? articleLabel(a) : l.designation} title="Article du stock" />
                      : <input data-l={i} data-c="designation" className="form-control-modern" placeholder="Désignation *" value={l.designation} onChange={(e) => setLigne(i, { designation: e.target.value })} />}
                  </td>
                  <td className="doc-col-qte" data-titre="Qté">
                    <input data-l={i} data-c="qte" type="number" step="1" min="0" className={`form-control-modern${l.stockEntre ? " doc-champ-gris" : ""}`} value={l.quantite}
                      disabled={!!l.stockEntre} title={l.stockEntre ? "Quantité reçue (bon de livraison)" : undefined} onChange={(e) => setLigne(i, { quantite: e.target.value })} />
                  </td>
                  <td className="doc-col-prix" data-titre="PU TTC">
                    <input data-l={i} data-c="puTTC" type="number" step="0.001" min="0" className="form-control-modern" value={puTTC(l)} tabIndex={tabTTC}
                      style={base === "TTC" ? { fontWeight: 600 } : undefined} onChange={(e) => prix("TTC", e.target.value)} />
                  </td>
                  <td className="doc-col-tva" data-titre="TVA %">
                    {l.stock
                      ? <input className="form-control-modern doc-champ-gris" disabled title="TVA du produit (non modifiable)" value={`${(Number(l.tauxTVA) || 0).toLocaleString("fr-FR")} %`} />
                      : <TvaInput value={l.tauxTVA} onChange={(v) => setLigne(i, { tauxTVA: v })} taux={tauxProposes} />}
                  </td>
                  <td className="doc-col-prix" data-titre="PU HT">
                    <input data-l={i} data-c="puHT" type="number" step="0.001" min="0" className="form-control-modern" value={puHT(l)} tabIndex={tabHT}
                      style={base === "HT" ? { fontWeight: 600 } : undefined} onChange={(e) => prix("HT", e.target.value)} />
                  </td>
                  {remise && (
                    <td className="doc-col-remise" data-titre={`Remise ${l.remiseType === "pct" ? "(%)" : "(DT HT)"}`}>
                      <RemiseInput type={l.remiseType === "pct" ? "pct" : "montant"} valeur={l.remiseType === "pct" ? l.remisePct : l.remise} boutonTabIndex={-1}
                        inputProps={{ "data-l": i, "data-c": "remise" }}
                        onChange={(type, v) => setLigne(i, type === "pct" ? { remiseType: "pct", remisePct: v, remise: 0 } : { remiseType: "montant", remise: v, remisePct: 0 })} />
                    </td>
                  )}
                  {frais && (
                    <td className="doc-col-frais" data-titre="Frais (hors TVA)">
                      <input data-l={i} data-c="frais" type="number" step="0.001" min="0" className="form-control-modern" value={l.fraisImputables} onChange={(e) => setLigne(i, { fraisImputables: e.target.value })} />
                    </td>
                  )}
                  <td className="doc-col-total" data-titre="Total TTC">{tnd(calcLigneAchat(l).ttc)}</td>
                  <td className="doc-col-sup">
                    {!l.stockEntre && <IconBtn tabIndex={-1} title={`Supprimer la ligne${touches.supprimerLigne ? ` (${libelleTouche(touches.supprimerLigne)})` : ""}`} tone="danger" onClick={() => supprimer(i)}><FaTrash /></IconBtn>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="d-flex gap-2 flex-wrap mb-3">
        <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={() => ajouter("article")}>
          <FaPlus /> Article du stock{touches.article ? ` (${libelleTouche(touches.article)})` : ""}
        </button>
        <button type="button" className="btn-modern btn-modern-outline btn-sm" tabIndex={-1} onClick={() => ajouter("libre")}>
          <FaPlus /> Ligne libre{touches.ligneLibre ? ` (${libelleTouche(touches.ligneLibre)})` : ""}
        </button>
      </div>
    </div>
  );
});
LignesAchatTable.displayName = "LignesAchatTable";

export default LignesAchatTable;
