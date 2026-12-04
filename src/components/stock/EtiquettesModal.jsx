import { useState } from "react";
import { FormModal, Alert } from "../atelier/ui";
import { tnd, errMsg, nomArticle } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import { svgCodeBarre } from "../../utils/codeBarres";
import { completerCodesBarres } from "../../api/stock";

// ============================================================
// ✅ Étiquettes (§2.2 lot 3) : code-barres + nom + référence + prix
//   Planche A4 (3 × 8 = 24 étiquettes 70 × 37 mm) ou rouleau (une étiquette par page).
//   Articles sans code-barres : un EAN-13 interne est généré avant l'impression.
// ============================================================
const FORMATS = {
  a4: { label: "Planche A4 — 24 étiquettes (70 × 37 mm)", page: "A4", l: 70, h: 37.125, colonnes: 3 },
  r5030: { label: "Rouleau 50 × 30 mm", page: "50mm 30mm", l: 50, h: 30, colonnes: 1 },
  r4025: { label: "Rouleau 40 × 25 mm", page: "40mm 25mm", l: 40, h: 25, colonnes: 1 },
};
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]));

const prixDe = (a) => (a.prixVente !== null && a.prixVente !== undefined ? Number(a.prixVente) : Number(a.prixIndicatif) || 0);

const imprimerEtiquettes = (items, { format = "a4", prix = true, reference = true } = {}) => {
  const f = FORMATS[format] || FORMATS.a4;
  const etiquettes = items.flatMap(({ article: a, nombre }) => Array.from({ length: Math.max(0, Number(nombre) || 0) }, () => a));
  const petit = f.h < 30;
  const html = etiquettes.map((a) => {
    const svg = svgCodeBarre(a.code, { hauteur: 40, largeur: 2 }) || `<div class="sans">${esc(a.code || "sans code-barres")}</div>`;
    return `<div class="et">
      <div class="nom">${esc(nomArticle(a))}</div>
      <div class="cb">${svg}</div>
      <div class="pied">${reference && a.reference ? `<span>${esc(a.reference)}</span>` : "<span></span>"}${prix ? `<b>${esc(tnd(prixDe(a)))}</b>` : ""}</div>
    </div>`;
  }).join("");
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Étiquettes</title><style>
    @page { size: ${f.page}; margin: 0; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, sans-serif; color: #000; }
    .planche { display: grid; grid-template-columns: repeat(${f.colonnes}, ${f.l}mm); }
    .et { width: ${f.l}mm; height: ${f.h}mm; padding: ${petit ? "1mm 1.5mm" : "2mm 3mm"}; overflow: hidden; display: flex; flex-direction: column; ${f.colonnes === 1 ? "page-break-after: always;" : ""} }
    .nom { font-size: ${petit ? "7.5pt" : "9pt"}; font-weight: bold; line-height: 1.15; max-height: 2.3em; overflow: hidden; }
    .cb { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; }
    .cb svg { width: 100%; height: 100%; }
    .sans { font-size: 8pt; color: #666; }
    .pied { display: flex; justify-content: space-between; align-items: baseline; font-size: ${petit ? "7pt" : "8.5pt"}; }
    .pied b { font-size: ${petit ? "8.5pt" : "11pt"}; }
  </style></head><body><div class="planche">${html}</div><script>window.onload = () => window.print();</script></body></html>`);
  w.document.close();
  return true;
};

const EtiquettesModal = ({ articles, quantites = {}, onClose, onCodesGeneres }) => {
  const [liste, setListe] = useState(articles);
  const [nombres, setNombres] = useState(() => Object.fromEntries(articles.map((a) => [a._id, quantites[a._id] ?? 1])));
  const [format, setFormat] = useState("a4");
  const [prix, setPrix] = useState(true);
  const [reference, setReference] = useState(true);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const sansCode = liste.filter((a) => !a.code && Number(nombres[a._id]) > 0);
  const total = liste.reduce((s, a) => s + (Number(nombres[a._id]) || 0), 0);

  const imprimer = async () => {
    if (!total) { setErr("Indiquez au moins une étiquette"); return; }
    let articlesPrets = liste;
    if (sansCode.length) {
      const ok = await confirmer({
        title: "Articles sans code-barres",
        message: `${sansCode.length} article(s) n'ont pas de code-barres. Leur en générer un (EAN-13 interne, enregistré sur la fiche) ?`,
        confirmText: "Générer et imprimer",
      });
      if (!ok) return;
      setBusy(true);
      try {
        const r = await completerCodesBarres(sansCode.map((a) => a._id));
        const parId = new Map((r.data.data || []).map((x) => [x._id, x]));
        articlesPrets = liste.map((a) => (parId.has(a._id) ? { ...a, code: parId.get(a._id).code } : a));
        setListe(articlesPrets);
        onCodesGeneres?.();
      } catch (e) { setErr(errMsg(e)); setBusy(false); return; }
      setBusy(false);
    }
    const ok = imprimerEtiquettes(articlesPrets.map((a) => ({ article: a, nombre: nombres[a._id] })), { format, prix, reference });
    if (!ok) setErr("La fenêtre d'impression a été bloquée par le navigateur : autorisez les fenêtres pour ce site.");
  };

  return (
    <FormModal show size="lg" title="Imprimer des étiquettes" submitLabel={`Imprimer ${total} étiquette(s)`} busy={busy} onClose={onClose} onSubmit={imprimer}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="row g-3 mb-3">
        <div className="col-12 col-md-6">
          <label className="form-label">Format</label>
          <select className="form-control-modern" value={format} onChange={(e) => setFormat(e.target.value)}>
            {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
          </select>
        </div>
        <div className="col-12 col-md-6 d-flex align-items-end gap-3">
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={prix} onChange={(e) => setPrix(e.target.checked)} /> Prix</label>
          <label className="d-flex align-items-center gap-2"><input type="checkbox" checked={reference} onChange={(e) => setReference(e.target.checked)} /> Référence</label>
        </div>
      </div>
      <table className="table table-sm">
        <thead><tr><th>Article</th><th>Code-barres</th><th className="text-end">Prix</th><th className="text-end" style={{ width: 110 }}>Étiquettes</th></tr></thead>
        <tbody>
          {liste.map((a) => (
            <tr key={a._id}>
              <td>{nomArticle(a)}{a.reference && <div className="at-muted" style={{ fontFamily: "monospace", fontSize: 12 }}>{a.reference}</div>}</td>
              <td style={{ fontFamily: "monospace" }}>{a.code || <span className="at-muted">aucun (sera généré)</span>}</td>
              <td className="text-end">{tnd(prixDe(a))}</td>
              <td><input type="number" min="0" step="1" className="form-control-modern" value={nombres[a._id] ?? 0}
                onChange={(e) => setNombres({ ...nombres, [a._id]: e.target.value })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="at-hint" style={{ fontStyle: "normal" }}>
        Planche A4 : papier d'étiquettes 3 × 8 (70 × 37 mm). Rouleau : imprimante à étiquettes, une étiquette par page. Dans la fenêtre d'impression, choisissez « Marges : aucune » et l'échelle 100 %.
      </div>
    </FormModal>
  );
};

export default EtiquettesModal;
