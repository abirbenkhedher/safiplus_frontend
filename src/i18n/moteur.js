// ============================================================
// ✅ Moteur de traduction (français → arabe / anglais), à l'affichage.
//
//  • Le français reste dans le code : c'est la clé. ar.json / en.json donnent la traduction.
//  • Texte fixe : recherche exacte. Texte avec des valeurs (« Il reste 5 jours ») :
//    reconnu grâce au modèle « Il reste {0} jours » et traduit avec la valeur.
//  • Les messages du serveur sont traduits de la même façon.
//  • Seul l'AFFICHAGE est traduit : les données envoyées au serveur restent identiques.
//  • En français, rien ne change (aucun dictionnaire chargé, aucun coût).
// ============================================================
import { createElement, Fragment } from "react";
import { LANGUE, RTL } from "./langue.js";
import "./formats.js";

export const ACTIF = LANGUE !== "fr";

let EXACT = new Map();
let PAR_DEBUT = new Map();
let PAR_FIN = new Map();
let LIBRES = [];
const CACHE = new Map();

/** Textes français vus à l'écran sans traduction (aide à compléter les dictionnaires). */
export const MANQUANTS = new Set();
let NOTER_MANQUANTS = false;
try {
  NOTER_MANQUANTS = !!import.meta.env?.DEV || localStorage.getItem("safiteck.i18n.manquants") === "1";
} catch { /* stockage indisponible */ }

export const normaliser = (s) => String(s).replace(/[ \t\r\n]+/g, " ").trim();
const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ajouter = (map, cle, motif) => {
  const l = map.get(cle);
  if (l) l.push(motif);
  else map.set(cle, [motif]);
};

/** Installe un dictionnaire { "texte français": "traduction" } (les modèles contiennent {0}, {1}…). */
export function installerTraductions(dico) {
  EXACT = new Map();
  PAR_DEBUT = new Map();
  PAR_FIN = new Map();
  LIBRES = [];
  CACHE.clear();
  for (const [fr, trad] of Object.entries(dico || {})) {
    if (typeof trad !== "string" || !trad) continue;
    EXACT.set(fr, trad);
    if (!/\{\d+\}/.test(fr)) continue;
    const morceaux = fr.split(/\{(\d+)\}/); // [texte, n°, texte, n°, texte]
    let src = "^";
    let poids = 0;
    const ordre = [];
    for (let i = 0; i < morceaux.length; i++) {
      if (i % 2 === 0) {
        src += echapper(morceaux[i]);
        poids += morceaux[i].replace(/\s/g, "").length;
      } else {
        src += "([\\s\\S]*?)";
        ordre.push(Number(morceaux[i]));
      }
    }
    const motif = { re: new RegExp(`${src}$`), ordre, cible: trad, poids };
    const debut = morceaux[0];
    const fin = morceaux[morceaux.length - 1];
    if (debut.length >= 2) ajouter(PAR_DEBUT, debut.slice(0, 2), motif);
    else if (fin.length >= 2) ajouter(PAR_FIN, fin.slice(-2), motif);
    else if (poids >= 3) LIBRES.push(motif);
  }
}

/** Remplace {0}, {1}… (ou {nom}) dans un modèle ; les valeurs texte sont traduites elles aussi. */
function remplir(modele, valeurs, traduireValeurs) {
  return modele.replace(/\{(\w+)\}/g, (tout, k) => {
    const v = valeurs?.[k];
    if (v === undefined || v === null) return Array.isArray(valeurs) || (valeurs && k in valeurs) ? "" : tout;
    return traduireValeurs && typeof v === "string" ? traduireTexte(v) : String(v);
  });
}

function chercher(s, profondeur) {
  const ex = EXACT.get(s);
  if (ex !== undefined) return ex;
  if (s.length < 3) return null;
  let meilleur = null;
  let trouve = null;
  const tester = (liste) => {
    if (!liste) return;
    for (const m of liste) {
      if (meilleur && m.poids <= meilleur.poids) continue;
      const r = m.re.exec(s);
      if (r) { meilleur = m; trouve = r; }
    }
  };
  tester(PAR_DEBUT.get(s.slice(0, 2)));
  tester(PAR_FIN.get(s.slice(-2)));
  tester(LIBRES);
  if (!meilleur) return null;
  const valeurs = [];
  meilleur.ordre.forEach((n, i) => {
    const v = trouve[i + 1];
    if (profondeur < 2 && v && /[A-Za-zÀ-ÿ]{2}/.test(v)) {
      const coeur = normaliser(v);
      const tv = coeur ? chercher(coeur, profondeur + 1) : null;
      valeurs[n] = tv ?? v;
    } else valeurs[n] = v;
  });
  return remplir(meilleur.cible, valeurs, false);
}

const RE_BORDS = /^(\s*)([\s\S]*?)(\s*)$/;
const RE_FRANCAIS = /[À-ÿ]|\b(le|la|les|des|du|de|un|une|et|est|pour|sur|avec|aucun|aucune|vous|votre)\b/i;

/** Traduction d'un texte affiché (exacte, sinon par modèle). Renvoie le texte tel quel si inconnu. */
export function traduireTexte(texte) {
  if (!ACTIF || typeof texte !== "string" || texte.length < 2) return texte;
  const c = CACHE.get(texte);
  if (c !== undefined) return c;
  let res = texte;
  if (/[A-Za-zÀ-ÿ]/.test(texte)) {
    const b = RE_BORDS.exec(texte);
    const coeur = normaliser(b[2]);
    if (coeur) {
      const tr = chercher(coeur, 0);
      if (tr != null) res = b[1] + tr + b[3];
      else if (NOTER_MANQUANTS && RE_FRANCAIS.test(coeur)) MANQUANTS.add(coeur);
    }
  }
  if (CACHE.size > 20000) CACHE.clear();
  CACHE.set(texte, res);
  return res;
}

/**
 * Traduction explicite, pour le texte qui ne passe pas par l'affichage React
 * (fenêtres d'impression, fichiers Excel…) : t("Bonjour {0}", [nom]).
 */
export function t(texte, valeurs) {
  if (valeurs === undefined) return traduireTexte(texte);
  const cle = normaliser(texte);
  const modele = ACTIF ? (EXACT.get(cle) ?? cle) : cle;
  return remplir(modele, valeurs, ACTIF);
}

function morceauxMessage(cle, valeurs) {
  const modele = ACTIF ? (EXACT.get(cle) ?? cle) : cle;
  const parts = [];
  const re = /\{(\d+)\}/g;
  let dernier = 0;
  let m;
  while ((m = re.exec(modele))) {
    if (m.index > dernier) parts.push(modele.slice(dernier, m.index));
    const v = valeurs[Number(m[1])];
    parts.push(ACTIF && typeof v === "string" ? traduireTexte(v) : v);
    dernier = re.lastIndex;
  }
  if (dernier < modele.length) parts.push(modele.slice(dernier));
  if (ACTIF && NOTER_MANQUANTS && !EXACT.has(cle)) MANQUANTS.add(cle);
  return parts;
}

/** Message JSX préparé par le greffon Vite : « Vous avez {0} réparations » + valeurs. */
export function __tj(cle, valeurs) {
  return createElement(Fragment, null, ...morceauxMessage(cle, valeurs));
}

/** Même chose, en texte (contenu d'un <option>). */
export function __ts(cle, valeurs) {
  return morceauxMessage(cle, valeurs).map((v) => (v === null || v === undefined || v === false || v === true ? "" : String(v))).join("");
}

// ============================================================
// ✅ Affichage React : textes, attributs visibles, styles (arabe : miroir gauche ↔ droite)
// ============================================================
const ATTRS_HTML = ["placeholder", "title", "aria-label", "alt", "label", "data-titre", "data-label", "aria-placeholder"];
const ATTRS_COMPOSANT = [
  ...ATTRS_HTML,
  "subtitle", "sousTitre", "soustitre", "hint", "empty", "emptyMessage", "emptyText", "vide", "submitLabel",
  "createLabel", "confirmText", "cancelText", "confirmLabel", "cancelLabel", "text", "texte", "message", "titre",
  "aide", "description", "tooltip", "header", "legende", "libelle", "info", "help", "helpText", "noDataComponent",
  "loadingText", "note", "detail", "exportLabel", "searchPlaceholder", "titreVue", "labelOui", "labelNon",
  "nomColonne", "etiquette", "unite", "sousTitreVide", "intitule", "question", "conseil", "explication",
];
const RECHARTS_SERIES = new Set(["Bar", "Line", "Area", "Pie", "Scatter", "Radar", "RadialBar", "Funnel"]);
const RECHARTS_FORMAT = new Set(["Tooltip", "Legend", "XAxis", "YAxis", "LabelList", "Label", "PolarAngleAxis"]);

const traduireValeurFormat = (v) => {
  if (typeof v === "string") return traduireTexte(v);
  if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? traduireTexte(x) : x));
  return v;
};
const FORMATS = new WeakMap();
const envelopperFormat = (fn) => {
  let w = FORMATS.get(fn);
  if (!w) {
    w = function formatTraduit(...a) { return traduireValeurFormat(fn.apply(this, a)); };
    FORMATS.set(fn, w);
  }
  return w;
};

const nomType = (type) => (type && (type.displayName || type.name)) || "";

export function traduireProps(type, props) {
  if (!props) return props;
  let out = null;
  const poser = (k, v) => {
    if (!out) out = { ...props };
    out[k] = v;
  };
  const c = props.children;
  if (typeof c === "string") {
    if (type === "style") { if (RTL) { const f = retournerCss(c); if (f !== c) poser("children", f); } }
    else if (type !== "script") { const tr = traduireTexte(c); if (tr !== c) poser("children", tr); }
  } else if (Array.isArray(c) && type !== "style" && type !== "script") {
    let arr = null;
    for (let i = 0; i < c.length; i++) {
      const x = c[i];
      if (typeof x === "string") {
        const tr = traduireTexte(x);
        if (tr !== x) { if (!arr) arr = c.slice(); arr[i] = tr; }
      }
    }
    if (arr) poser("children", arr);
  }
  const hote = typeof type === "string";
  const attrs = hote ? ATTRS_HTML : ATTRS_COMPOSANT;
  for (let i = 0; i < attrs.length; i++) {
    const k = attrs[i];
    const v = props[k];
    if (typeof v === "string" && v.length > 1) {
      const tr = traduireTexte(v);
      if (tr !== v) poser(k, tr);
    }
  }
  if (!hote && type) {
    const n = nomType(type);
    if (RECHARTS_SERIES.has(n) && typeof props.name === "string") poser("name", traduireTexte(props.name));
    if (RECHARTS_FORMAT.has(n)) {
      for (const k of ["formatter", "labelFormatter", "tickFormatter"]) {
        if (typeof props[k] === "function") poser(k, envelopperFormat(props[k]));
      }
      if (typeof props.value === "string") poser("value", traduireTexte(props.value));
      if (typeof props.label === "string") poser("label", traduireTexte(props.label));
      else if (props.label && typeof props.label === "object" && typeof props.label.value === "string" && !props.label.$$typeof) {
        poser("label", { ...props.label, value: traduireTexte(props.label.value) });
      }
    }
  }
  if (RTL && props.style && typeof props.style === "object") {
    const st = retournerStyle(props.style);
    if (st !== props.style) poser("style", st);
  }
  return out || props;
}

// ---------- Miroir gauche ↔ droite (arabe) ----------
const PAIRES = {
  marginLeft: "marginRight", marginRight: "marginLeft", paddingLeft: "paddingRight", paddingRight: "paddingLeft",
  borderLeft: "borderRight", borderRight: "borderLeft", borderLeftWidth: "borderRightWidth", borderRightWidth: "borderLeftWidth",
  borderLeftColor: "borderRightColor", borderRightColor: "borderLeftColor", borderLeftStyle: "borderRightStyle", borderRightStyle: "borderLeftStyle",
  borderTopLeftRadius: "borderTopRightRadius", borderTopRightRadius: "borderTopLeftRadius",
  borderBottomLeftRadius: "borderBottomRightRadius", borderBottomRightRadius: "borderBottomLeftRadius",
  scrollMarginLeft: "scrollMarginRight", scrollMarginRight: "scrollMarginLeft",
};
const SENS = { textAlign: 1, float: 1, clear: 1 };
const QUATRE = { margin: 1, padding: 1, borderWidth: 1, borderColor: 1, borderStyle: 1, inset: 1, scrollMargin: 1 };
const inverserMot = (v) => (v === "left" ? "right" : v === "right" ? "left" : v);
const negatifX = (v) => v.replace(/translateX\(\s*(-?)(\d*\.?\d+[a-z%]*)\s*\)/g, (_, s, x) => (x === "0" ? `translateX(0)` : `translateX(${s ? "" : "-"}${x})`))
  .replace(/translate\(\s*(-?)(\d*\.?\d+[a-z%]*)\s*,/g, (_, s, x) => (x === "0" ? "translate(0," : `translate(${s ? "" : "-"}${x},`));

/** Élément fixe placé au pixel près (bulle déplacée, menu ouvert sous un bouton…) : jamais inversé. */
const placeALaMain = (st) => st.position === "fixed"
  && ((typeof st.left === "number" && st.left !== 0) || (typeof st.right === "number" && st.right !== 0));

export function retournerStyle(st) {
  if (st.direction === "ltr" || st.direction === "rtl") return st;
  let besoin = false;
  for (const k in st) {
    if (PAIRES[k] || SENS[k] || QUATRE[k] || k === "borderRadius" || k === "transform" || k === "left" || k === "right") { besoin = true; break; }
  }
  if (!besoin) return st;
  if (placeALaMain(st)) {
    // Élément positionné à la main : on garde sa position, on ne retourne que l'intérieur
    const o = {};
    for (const k in st) {
      const v = st[k];
      if (PAIRES[k]) o[PAIRES[k]] = v; else o[k] = v;
    }
    return o;
  }
  const o = {};
  for (const k in st) {
    let v = st[k];
    let nk = k;
    if (PAIRES[k]) nk = PAIRES[k];
    else if (k === "left") nk = "right";
    else if (k === "right") nk = "left";
    else if (SENS[k]) v = inverserMot(v);
    else if (QUATRE[k] && typeof v === "string") {
      const p = v.trim().split(/\s+/);
      if (p.length === 4) v = [p[0], p[3], p[2], p[1]].join(" ");
    } else if (k === "borderRadius" && typeof v === "string") {
      const p = v.trim().split(/\s+/);
      if (p.length === 4) v = [p[1], p[0], p[3], p[2]].join(" ");
      else if (p.length === 3) v = [p[1], p[0], p[1], p[2]].join(" ");
      else if (p.length === 2) v = [p[1], p[0]].join(" ");
    } else if (k === "transform" && typeof v === "string") v = negatifX(v);
    o[nk] = v;
  }
  return o;
}

const CSS_RETOURNES = new Map();
const G = "\uE000";
const D = "\uE001";
/** Feuille de style écrite dans un composant (<style>{`…`}</style>) : version miroir pour l'arabe. */
export function retournerCss(css) {
  const deja = CSS_RETOURNES.get(css);
  if (deja !== undefined) return deja;
  let o = css
    .replace(/(^|[{;\s])(margin|padding|border|scroll-margin|scroll-padding)-(left|right)(-(?:width|color|style))?(\s*:)/g,
      (_, a, p, c, x, b) => `${a}${p}-${c === "left" ? D : G}${x || ""}${b}`)
    .replace(/(^|[{;\s])border-(top|bottom)-(left|right)-radius(\s*:)/g, (_, a, h, c, b) => `${a}border-${h}-${c === "left" ? D : G}-radius${b}`)
    .replace(/(^|[{;\s])(left|right)(\s*:)/g, (_, a, c, b) => `${a}${c === "left" ? D : G}${b}`)
    .replace(/\b(text-align|float|clear)(\s*:\s*)(left|right)\b/g, (_, p, s, c) => `${p}${s}${c === "left" ? D : G}`)
    .replace(/(^|[{;\s])(margin|padding)(\s*:\s*)([^;{}!]+)/g, (tout, a, p, s, v) => {
      const parts = v.trim().split(/\s+/);
      if (parts.length !== 4 || /\(/.test(v)) return tout;
      return `${a}${p}${s}${[parts[0], parts[3], parts[2], parts[1]].join(" ")}${/\s$/.test(v) ? " " : ""}`;
    })
    .replace(/(^|[{;\s])(border-radius)(\s*:\s*)([^;{}!]+)/g, (tout, a, p, s, v) => {
      const parts = v.trim().split(/\s+/);
      if (parts.length !== 4 || /[(/]/.test(v)) return tout;
      return `${a}${p}${s}${[parts[1], parts[0], parts[3], parts[2]].join(" ")}${/\s$/.test(v) ? " " : ""}`;
    })
    .replace(/(transform\s*:[^;{}]*)/g, (x) => negatifX(x));
  o = o.split(G).join("left").split(D).join("right");
  if (CSS_RETOURNES.size > 500) CSS_RETOURNES.clear();
  CSS_RETOURNES.set(css, o);
  return o;
}

// ============================================================
// ✅ Chargement du dictionnaire (avant le premier affichage) + fenêtres du navigateur
// ============================================================
export async function chargerTraductions() {
  if (!ACTIF) return;
  try {
    const mod = LANGUE === "ar" ? await import("./ar.json") : await import("./en.json");
    installerTraductions(mod.default || mod);
  } catch (e) {
    console.error("[i18n] dictionnaire indisponible", e);
  }
}

if (ACTIF && typeof window !== "undefined") {
  const a = window.alert;
  const c = window.confirm;
  const p = window.prompt;
  if (a) window.alert = (m) => a.call(window, traduireTexte(String(m ?? "")));
  if (c) window.confirm = (m) => c.call(window, traduireTexte(String(m ?? "")));
  if (p) window.prompt = (m, d) => p.call(window, traduireTexte(String(m ?? "")), d);
  window.__i18n = { langue: LANGUE, manquants: MANQUANTS, traduire: traduireTexte };
}

// ============================================================
// ✅ Tableaux (react-data-table-component) : titres des colonnes traduits juste avant
//    l'affichage — le réglage « colonnes masquées » garde les noms français.
// ============================================================
const COLONNES = new WeakMap();
export function traduireColonnes(colonnes) {
  if (!ACTIF || !Array.isArray(colonnes)) return colonnes;
  let t2 = COLONNES.get(colonnes);
  if (!t2) {
    t2 = colonnes.map((c) => (c && typeof c.name === "string" ? { ...c, name: traduireTexte(c.name) } : c));
    COLONNES.set(colonnes, t2);
  }
  return t2;
}
