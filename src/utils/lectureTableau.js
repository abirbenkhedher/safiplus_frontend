import { lireNombre } from "./importLignes";

// ============================================================
// ✅ §3.3 LECTURE D'UN PDF OU D'UNE PHOTO → tableau de cellules
//   Les mots lus (texte + position) sont regroupés en lignes (même hauteur), puis en
//   cellules (un grand espace entre deux mots = nouvelle colonne). On ne garde que les
//   lignes d'articles : au moins deux nombres (quantité, prix ou montant) et un libellé ;
//   les lignes de totaux (Total, TVA, Timbre, Net à payer…) sont écartées.
//   Le résultat va dans l'écran d'import (§3.2) : tout reste à vérifier avant l'ajout.
// ============================================================

/** Mots { texte, x0, x1, y0, y1 } (y croissant vers le bas) → lignes de mots triées. */
export const regrouperLignes = (mots) => {
  const tries = mots.filter((m) => String(m.texte || "").trim()).sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  const lignes = [];
  for (const m of tries) {
    const h = Math.max(1, m.y1 - m.y0);
    const milieu = (m.y0 + m.y1) / 2;
    const l = lignes[lignes.length - 1];
    if (l && Math.abs(milieu - l.milieu) <= Math.max(h, l.h) * 0.5) { l.mots.push(m); }
    else lignes.push({ milieu, h, mots: [m] });
  }
  return lignes.map((l) => l.mots.sort((a, b) => a.x0 - b.x0));
};

/** Mots d'une ligne → cellules : un écart plus grand qu'environ un caractère et demi sépare deux colonnes. */
export const cellules = (mots) => {
  if (!mots.length) return [];
  const hMoy = mots.reduce((s, m) => s + Math.max(1, m.y1 - m.y0), 0) / mots.length;
  const seuil = Math.max(4, hMoy * 0.9);
  const res = [String(mots[0].texte).trim()];
  for (let i = 1; i < mots.length; i++) {
    const ecart = mots[i].x0 - mots[i - 1].x1;
    const t = String(mots[i].texte).trim();
    if (ecart > seuil) res.push(t); else res[res.length - 1] += (ecart > 0.5 ? " " : "") + t;
  }
  return res.filter(Boolean);
};

const TOTAUX = /(^|\s)(total|sous-total|s\/total|tva|timbre|net\s*[àa]\s*payer|montant\s*(ht|ttc)|remise\s*globale|acompte|reste|arr[êe]t[ée]e?)(\s|:|$)/i;
const UNITE = /^(dt|tnd|dinars?|d)$/i;
// Référence : un seul mot avec chiffres ET lettres et un tiret, ou un code-barres (8 chiffres et plus)
const estReference = (c) => !/\s/.test(c) && (/^\d{8,14}$/.test(c) || (/\d/.test(c) && /[a-z]/i.test(c) && /[-_/.]/.test(c)));

/** Lignes de cellules → tableau d'import [référence?, désignation, nombres…]. */
export const lignesArticles = (lignes) => {
  const sorties = [];
  for (const cel of lignes) {
    const c = cel.map((x) => String(x).trim().replace(/\s+(dt|tnd)\.?$/i, "")).filter((x) => x && !UNITE.test(x));
    const texte = c.join(" ");
    if (TOTAUX.test(texte)) continue;
    const nombres = [];
    const mots = [];
    let reference = "";
    for (const x of c) {
      if (lireNombre(x) !== null) nombres.push(x);
      else if (!reference && !mots.length && estReference(x)) reference = x;
      else mots.push(x);
    }
    // Un code-barres lu comme nombre en tête de ligne
    if (!reference && nombres.length >= 3 && /^\d{8,14}$/.test(nombres[0]) && c[0] === nombres[0]) reference = nombres.shift();
    const designation = mots.join(" ");
    if (nombres.length < 2 || (!designation && !reference)) continue;
    sorties.push({ reference, designation, nombres });
  }
  const avecRef = sorties.some((s) => s.reference);
  return sorties.map((s) => [...(avecRef ? [s.reference] : []), s.designation, ...s.nombres]);
};

// ---------- Lecture (navigateur) ----------
const urlOcr = () => new URL(`${import.meta.env.BASE_URL || "/"}ocr/`, window.location.origin).href;

/** Mots d'une page PDF (texte intégré). y converti vers le bas. */
const motsPagePdf = async (page) => {
  const vp = page.getViewport({ scale: 1 });
  const { items } = await page.getTextContent();
  return items.filter((it) => it.str && it.str.trim()).map((it) => {
    const h = Math.abs(it.height || it.transform[3] || 10);
    const x0 = it.transform[4];
    const yb = vp.height - it.transform[5];
    return { texte: it.str, x0, x1: x0 + (it.width || 0), y0: yb - h, y1: yb };
  });
};

const ocrSur = async (images, onProgres) => {
  const { createWorker } = await import("tesseract.js");
  const base = urlOcr();
  let page = 0;
  const worker = await createWorker(["fra", "eng"], 1, {
    workerPath: `${base}worker.min.js`, corePath: base, langPath: base.replace(/\/$/, ""), gzip: true,
    logger: (m) => { if (m.status === "recognizing text") onProgres?.(`Lecture de la page ${page + 1}/${images.length}…`, Math.round(((page + (m.progress || 0)) / images.length) * 100)); },
  });
  try {
    const lignes = [];
    for (; page < images.length; page++) {
      const { data } = await worker.recognize(images[page], {}, { blocks: true });
      const mots = [];
      for (const b of data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) for (const w of l.words || []) {
        mots.push({ texte: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 });
      }
      lignes.push(...regrouperLignes(mots).map(cellules));
    }
    return lignes;
  } finally { await worker.terminate(); }
};

const MAX_PAGES = 5;

/**
 * Fichier PDF ou image → { rows, mode: 'pdf' | 'ocr', pages }.
 * PDF avec texte : lecture exacte ; PDF scanné ou photo : lecture des caractères (Tesseract, dans le navigateur).
 */
export const lireDocument = async (file, onProgres) => {
  const estPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
  if (!estPdf) {
    onProgres?.("Préparation de la lecture de la photo…", 0);
    return { rows: lignesArticles(await ocrSur([file], onProgres)), mode: "ocr", pages: 1 };
  }
  onProgres?.("Lecture du PDF…", 0);
  const pdfjs = await import("pdfjs-dist");
  const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const n = Math.min(pdf.numPages, MAX_PAGES);
  const lignes = [];
  for (let i = 1; i <= n; i++) lignes.push(...regrouperLignes(await motsPagePdf(await pdf.getPage(i))).map(cellules));
  if (lignes.some((l) => l.length)) return { rows: lignesArticles(lignes), mode: "pdf", pages: n, tronque: pdf.numPages > n };
  // PDF scanné (images seulement) : on dessine chaque page puis on la lit
  const images = [];
  for (let i = 1; i <= n; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 2.5 });
    const canvas = document.createElement("canvas");
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    images.push(canvas);
  }
  return { rows: lignesArticles(await ocrSur(images, onProgres)), mode: "ocr", pages: n, tronque: pdf.numPages > n };
};
