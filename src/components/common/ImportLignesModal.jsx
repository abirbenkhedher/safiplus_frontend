import { useMemo, useState } from "react";
import { FaFileExcel, FaCamera, FaFilePdf } from "react-icons/fa";
import apiClient from "../../api/client";
import { FormModal, Alert } from "../atelier/ui";
import ArticleRapideModal from "../stock/ArticleRapideModal";
import { tnd, errMsg, articleLabel } from "../../utils/atelier";
import { ROLES, lireTableau, devinerColonnes, construireLignes, totalLignes } from "../../utils/importLignes";
import { lireDocument } from "../../utils/lectureTableau";

// ============================================================
// ✅ §3.2 / §3.4 IMPORT DE LIGNES dans une grille (vente ou achat)
//   Collage depuis Excel (Ctrl+V) ou fichier .xlsx / .csv → choix des colonnes (mémorisé
//   par fournisseur) → aperçu : article reconnu / à choisir (ambigu) / inconnu (créer,
//   ligne libre ou exclure) → contrôle de l'écart avec le total du bon → ajout au BROUILLON.
//   Rien ne bouge dans le stock avant la validation du document.
// ============================================================
const r3 = (x) => Math.round((Number(x) || 0) * 1000) / 1000;

const ImportLignesModal = ({ texteInitial = "", articles = [], base = "TTC", fournisseur = null, onClose, onAjouter }) => {
  const formatMemo = fournisseur?.formatImport;
  const [rows, setRows] = useState(() => (texteInitial ? lireTableau(texteInitial) : []));
  const devine = useMemo(() => devinerColonnes(rows), [rows]);
  const [reglage, setReglage] = useState(null); // { entete, roles } choisi par l'utilisateur
  const nCol = Math.max(0, ...rows.map((r) => r.length));
  const memoOk = formatMemo?.roles?.length === nCol;
  const entete = reglage?.entete ?? (memoOk ? !!formatMemo.entete : devine.entete);
  const roles = reglage?.roles ?? (memoOk ? formatMemo.roles : devine.roles);
  const [baseFichier, setBaseFichier] = useState(formatMemo?.base || base);
  const [choix, setChoix] = useState({}); // id ligne → articleId | "libre" | "exclure"
  const [modifs, setModifs] = useState({}); // id ligne → { quantite, prix }
  const [nouveaux, setNouveaux] = useState([]);
  const [creation, setCreation] = useState(null); // id ligne
  const [totalAttendu, setTotalAttendu] = useState("");
  const [justification, setJustification] = useState("");
  const [memoriser, setMemoriser] = useState(!!fournisseur?._id);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lecture, setLecture] = useState(null); // §3.3 { texte, pct } pendant la lecture d'un PDF / d'une photo
  const [luAuto, setLuAuto] = useState(null); // §3.3 « pdf » | « ocr » : lignes lues automatiquement, à vérifier

  const tous = useMemo(() => [...articles, ...nouveaux], [articles, nouveaux]);
  const donnees = entete ? rows.slice(1) : rows;
  const brutes = useMemo(() => construireLignes(donnees, roles, tous), [donnees, roles, tous]);
  const lignes = brutes.map((l) => {
    const m = modifs[l.id] || {};
    const c = choix[l.id] ?? (l.statut === "ok" ? l.candidats[0]._id : "");
    const quantite = m.quantite !== undefined ? Number(m.quantite) : l.quantite;
    const prix = m.prix !== undefined ? Number(m.prix) : l.prix;
    const erreur = !(quantite > 0) ? "Quantité manquante" : !(prix >= 0) ? "Prix manquant" : "";
    return { ...l, quantite, prix, erreur: c === "exclure" ? "" : erreur, choix: c, exclue: c === "exclure" };
  });
  const actives = lignes.filter((l) => !l.exclue);
  const total = totalLignes(actives);
  const attendu = totalAttendu === "" ? null : Number(String(totalAttendu).replace(",", "."));
  const ecart = attendu === null ? 0 : r3(attendu - total);
  const aDecider = actives.filter((l) => !l.choix);
  const enErreur = actives.filter((l) => l.erreur);
  const bloque = !actives.length || aDecider.length > 0 || enErreur.length > 0 || (Math.abs(ecart) >= 0.001 && !justification.trim());

  const lireFichier = async (file) => {
    if (!file) return;
    // ✅ §3.3 PDF ou photo : lu dans le navigateur (rien n'est envoyé à l'extérieur, aucun coût)
    if (/^image\//.test(file.type) || /\.(pdf|jpe?g|png|webp|bmp)$/i.test(file.name || "")) {
      setBusy(true); setErr(null);
      try {
        const r = await lireDocument(file, (texte, pct) => setLecture({ texte, pct }));
        if (!r.rows.length) setErr(r.mode === "ocr" ? "Aucune ligne d'article lue sur l'image : photo plus nette, bien cadrée et à plat, ou saisie manuelle" : "Aucune ligne d'article trouvée dans ce PDF");
        else { setRows(r.rows); setReglage(null); setChoix({}); setModifs({}); setLuAuto(r.mode); }
        if (r.tronque) setErr("Seules les 5 premières pages ont été lues");
      } catch (e) { setErr(`Lecture impossible : ${e?.message || e}`); }
      setLecture(null); setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("fichier", file);
      const r = await apiClient.post("/import/tableau", fd, { headers: { "Content-Type": "multipart/form-data" } });
      setRows(r.data.data.rows || []); setReglage(null); setChoix({}); setModifs({});
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };
  const setRole = (i, role) => setReglage({ entete, roles: roles.map((r, j) => (j === i ? role : r === role && role !== "ignorer" ? "ignorer" : r)) });

  const ajouter = async () => {
    if (bloque) {
      setErr(!actives.length ? "Aucune ligne à ajouter" : aDecider.length ? `${aDecider.length} ligne(s) à décider (article à choisir, créer, ligne libre ou exclure)`
        : enErreur.length ? `${enErreur.length} ligne(s) à corriger` : "Expliquez l'écart avec le total du bon");
      return;
    }
    setBusy(true);
    try {
      if (memoriser && fournisseur?._id) await apiClient.put(`/achats/fournisseurs/${fournisseur._id}/format-import`, { roles, entete, base: baseFichier }).catch(() => {});
      onAjouter(actives.map((l) => {
        const a = l.choix !== "libre" ? tous.find((x) => x._id === l.choix) : null;
        return { article: a || null, stock: a?._id || null, designation: a ? (a.designation || articleLabel(a)) : (l.designation || l.reference), quantite: l.quantite, prix: l.prix, base: baseFichier, tva: l.tva, remise: l.remise };
      }));
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };

  return (
    <FormModal show size="xl" title="Importer des lignes (Excel, PDF, photo)" submitLabel={`Ajouter ${actives.length} ligne(s) au brouillon`} busy={busy} onClose={onClose} onSubmit={ajouter}>
      <Alert msg={err} onClose={() => setErr(null)} />
      {!rows.length ? (
        <>
          <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
            Dans Excel, sélectionnez les lignes puis <b>Ctrl+C</b>, et collez ici avec <b>Ctrl+V</b>. Ou choisissez un fichier .xlsx / .csv, un <b>PDF</b> ou une <b>photo</b> du bon (lus sur cet appareil, rien n'est envoyé ailleurs).
          </div>
          <textarea className="form-control-modern" rows={6} autoFocus placeholder="Collez ici (Ctrl+V)…" onChange={(e) => { setRows(lireTableau(e.target.value)); setReglage(null); }} />
          <label className="btn-modern btn-modern-outline btn-sm mt-2" style={{ cursor: "pointer" }}>
            <FaFileExcel /> Choisir un fichier .xlsx / .csv
            <input type="file" hidden accept=".xlsx,.csv,.txt" onChange={(e) => lireFichier(e.target.files[0])} />
          </label>
          <label className="btn-modern btn-modern-outline btn-sm mt-2 ms-2" style={{ cursor: "pointer" }}>
            <FaFilePdf /> PDF / image
            <input type="file" hidden accept=".pdf,image/*" onChange={(e) => lireFichier(e.target.files[0])} />
          </label>
          <label className="btn-modern btn-modern-outline btn-sm mt-2 ms-2" style={{ cursor: "pointer" }}>
            <FaCamera /> Prendre en photo
            <input type="file" hidden accept="image/*" capture="environment" onChange={(e) => lireFichier(e.target.files[0])} />
          </label>
          {lecture && (
            <div className="mt-2" style={{ fontSize: 13 }}>
              {lecture.texte}{lecture.pct ? ` ${lecture.pct} %` : ""}
              <div style={{ height: 6, background: "rgba(0,0,0,0.08)", borderRadius: 3, marginTop: 4 }}><div style={{ width: `${lecture.pct || 3}%`, height: 6, background: "var(--primary, #2563eb)", borderRadius: 3 }} /></div>
            </div>
          )}
        </>
      ) : (
        <>
          {luAuto && (
            <div className="at-hint mb-2" style={{ fontStyle: "normal", color: "#b45309" }}>
              {luAuto === "ocr" ? "📷 Lignes lues sur l'image : vérifiez chaque désignation, quantité et prix avant d'ajouter (la lecture peut se tromper)." : "📄 Lignes lues dans le PDF : vérifiez-les avant d'ajouter."} Saisissez le « Total du bon » pour contrôler.
            </div>
          )}
          {/* Colonnes */}
          <div className="d-flex flex-wrap gap-3 align-items-center mb-2" style={{ fontSize: 13 }}>
            <label className="d-flex align-items-center gap-1"><input type="checkbox" checked={entete} onChange={(e) => setReglage({ roles, entete: e.target.checked })} /> 1re ligne = en-tête</label>
            <label className="d-flex align-items-center gap-1">Prix du fichier :
              <select className="form-control-modern" style={{ width: 90 }} value={baseFichier} onChange={(e) => setBaseFichier(e.target.value)}><option value="TTC">TTC</option><option value="HT">HT</option></select>
            </label>
            {fournisseur?._id && <label className="d-flex align-items-center gap-1"><input type="checkbox" checked={memoriser} onChange={(e) => setMemoriser(e.target.checked)} /> Mémoriser ce format pour {fournisseur.nom}</label>}
            {memoOk && !reglage && <span className="badge-modern badge-modern-info">Format mémorisé appliqué</span>}
            <button type="button" className="at-link ms-auto" onClick={() => { setRows([]); setReglage(null); setLuAuto(null); }}>Recommencer</button>
          </div>
          <div className="table-responsive mb-3">
            <table className="table table-sm" style={{ fontSize: 12.5 }}>
              <thead>
                <tr>{[...Array(nCol).keys()].map((i) => (
                  <th key={i}>
                    <select className="form-control-modern" style={{ minWidth: 120, fontSize: 12 }} value={roles[i] || "ignorer"} onChange={(e) => setRole(i, e.target.value)}>
                      {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </th>
                ))}</tr>
              </thead>
              <tbody>{rows.slice(0, 3).map((r, k) => <tr key={k} className={entete && k === 0 ? "at-muted" : undefined}>{[...Array(nCol).keys()].map((i) => <td key={i}>{r[i] ?? ""}</td>)}</tr>)}</tbody>
            </table>
          </div>

          {/* Aperçu */}
          <table className="table table-sm" style={{ fontSize: 13 }}>
            <thead><tr><th>Ligne du fichier</th><th>Article</th><th className="text-end" style={{ width: 90 }}>Qté</th><th className="text-end" style={{ width: 110 }}>PU {baseFichier}</th><th className="text-end">Montant</th></tr></thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.id} style={{ opacity: l.exclue ? 0.45 : 1, background: !l.exclue && (!l.choix || l.erreur) ? "rgba(239,68,68,0.06)" : undefined }}>
                  <td style={{ maxWidth: 220 }}>
                    {l.designation || l.reference || <span className="at-muted">—</span>}
                    {l.ecartLigne ? <div style={{ color: "#d97706", fontSize: 11.5 }}>⚠️ quantité × prix ≠ montant (écart {tnd(l.ecartLigne)})</div> : null}
                    {l.erreur && <div style={{ color: "#dc2626", fontSize: 11.5 }}>{l.erreur}</div>}
                  </td>
                  <td>
                    <div className="d-flex gap-1 align-items-center">
                      <select className="form-control-modern" style={{ minWidth: 200, fontSize: 12.5 }} value={l.choix} onChange={(e) => setChoix({ ...choix, [l.id]: e.target.value })}>
                        <option value="">{l.statut === "ambigu" ? `— ${l.candidats.length} articles possibles : choisir —` : "— Article inconnu : choisir —"}</option>
                        {l.candidats.map((a) => <option key={a._id} value={a._id}>{articleLabel(a)}</option>)}
                        {l.choix && !l.candidats.some((a) => a._id === l.choix) && !["libre", "exclure"].includes(l.choix) && (
                          <option value={l.choix}>{articleLabel(tous.find((a) => a._id === l.choix))}</option>
                        )}
                        <option value="libre">Ligne libre (sans article du stock)</option>
                        <option value="exclure">Exclure cette ligne</option>
                      </select>
                      {!l.exclue && l.statut !== "ok" && <button type="button" className="at-link" style={{ fontSize: 12, whiteSpace: "nowrap" }} onClick={() => setCreation(l.id)}>+ Créer</button>}
                    </div>
                  </td>
                  <td><input type="number" min="0" step="1" className="form-control-modern" value={l.quantite} onChange={(e) => setModifs({ ...modifs, [l.id]: { ...(modifs[l.id] || {}), quantite: e.target.value } })} /></td>
                  <td><input type="number" min="0" step="0.001" className="form-control-modern" value={r3(l.prix)} onChange={(e) => setModifs({ ...modifs, [l.id]: { ...(modifs[l.id] || {}), prix: e.target.value } })} /></td>
                  <td className="text-end">{tnd(r3(l.quantite * l.prix))}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Contrôle du total (§3.4) */}
          <div className="d-flex flex-wrap gap-3 align-items-end justify-content-end">
            <div>
              <label className="form-label" style={{ fontSize: 12.5 }}>Total du bon / de la facture ({baseFichier}) — facultatif</label>
              <input type="number" step="0.001" className="form-control-modern" style={{ width: 160 }} value={totalAttendu} onChange={(e) => setTotalAttendu(e.target.value)} />
            </div>
            <div className="at-total">Total des lignes : {tnd(total)}</div>
          </div>
          {Math.abs(ecart) >= 0.001 && (
            <div className="at-alert at-alert-danger mt-2">
              Écart de <b>{tnd(ecart)}</b> entre le total du bon et les lignes : expliquez-le (frais, remise, arrondi…) ou corrigez les lignes.
              <input className="form-control-modern mt-2" placeholder="Explication de l'écart (obligatoire pour continuer)" value={justification} onChange={(e) => setJustification(e.target.value)} />
            </div>
          )}
          {(aDecider.length > 0 || enErreur.length > 0) && (
            <div className="at-hint mt-2" style={{ fontStyle: "normal", color: "#dc2626" }}>
              {aDecider.length > 0 && <>{aDecider.length} ligne(s) à décider (article à choisir, créer, ligne libre ou exclure). </>}
              {enErreur.length > 0 && <>{enErreur.length} ligne(s) à corriger.</>}
            </div>
          )}
          <div className="at-hint mt-1" style={{ fontStyle: "normal" }}>Les lignes sont ajoutées au brouillon : rien ne bouge dans le stock avant la validation du document.</div>
        </>
      )}
      {creation !== null && (
        <ArticleRapideModal texte={lignes.find((l) => l.id === creation)?.designation || ""} onClose={() => setCreation(null)}
          onCreated={(a) => { setNouveaux((n) => [...n, a]); setChoix((c) => ({ ...c, [creation]: a._id })); setCreation(null); }} />
      )}
    </FormModal>
  );
};

export default ImportLignesModal;
