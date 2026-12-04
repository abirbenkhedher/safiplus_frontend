// ============================================================
// ✅ DESSIN DES CODES-BARRES (§2.2 lot 3) — sans bibliothèque externe
//   - EAN-13 : 13 chiffres avec clé valide (codes fabricants, codes internes 200…)
//   - Code 128 (jeu B) : tout autre code imprimable (références, codes saisis)
// Vérifié par relecture avec le lecteur zxing (codeBarres.test.js).
// ============================================================

// ---------- EAN-13 ----------
const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
const R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
const PARITE = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

export const cleEan13 = (douze) => {
  const s = String(douze).split("").reduce((t, c, i) => t + Number(c) * (i % 2 ? 3 : 1), 0);
  return String((10 - (s % 10)) % 10);
};
export const estEan13 = (code) => /^\d{13}$/.test(code) && cleEan13(code.slice(0, 12)) === code[12];

/** Modules (1 = barre) d'un EAN-13. */
export const modulesEan13 = (code) => {
  const d = code.split("").map(Number);
  const parite = PARITE[d[0]];
  let m = "101";
  for (let i = 1; i <= 6; i++) m += (parite[i - 1] === "L" ? L : G)[d[i]];
  m += "01010";
  for (let i = 7; i <= 12; i++) m += R[d[i]];
  return `${m}101`;
};

// ---------- Code 128 (jeu B) ----------
// Largeurs barre/espace des 107 motifs (0 à 105, puis l'arrêt)
const C128 = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];
const START_B = 104;
const STOP = 106;

export const code128Possible = (code) => !!code && /^[\x20-\x7E]+$/.test(code);

/** Modules (1 = barre) d'un Code 128 B. */
export const modulesCode128 = (code) => {
  const valeurs = code.split("").map((c) => c.charCodeAt(0) - 32);
  const cle = (START_B + valeurs.reduce((s, v, i) => s + v * (i + 1), 0)) % 103;
  return [START_B, ...valeurs, cle, STOP].map((v) => C128[v].split("").map((w, i) => (i % 2 ? "0" : "1").repeat(Number(w))).join("")).join("");
};

// ---------- SVG ----------
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[x]));

/**
 * SVG d'un code-barres (texte lisible dessous). null si le code ne peut pas être dessiné.
 * largeur : largeur d'un module en unités SVG ; hauteur : hauteur des barres.
 */
export const svgCodeBarre = (code, { hauteur = 50, largeur = 2, texte = true } = {}) => {
  const c = String(code || "").trim();
  if (!c) return null;
  let modules;
  if (estEan13(c)) modules = modulesEan13(c);
  else if (code128Possible(c)) modules = modulesCode128(c);
  else return null;
  const marge = 10 * largeur; // zone blanche obligatoire de chaque côté
  const w = modules.length * largeur + 2 * marge;
  const h = hauteur + (texte ? 16 : 0);
  let barres = "";
  for (let i = 0; i < modules.length;) {
    if (modules[i] !== "1") { i += 1; continue; }
    let j = i;
    while (modules[j] === "1") j += 1;
    barres += `<rect x="${marge + i * largeur}" y="0" width="${(j - i) * largeur}" height="${hauteur}"/>`;
    i = j;
  }
  const legende = texte ? `<text x="${w / 2}" y="${hauteur + 13}" text-anchor="middle" font-family="monospace" font-size="13">${esc(c)}</text>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff"/><g fill="#000">${barres}</g>${legende}</svg>`;
};
