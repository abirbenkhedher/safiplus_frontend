// ============================================================
// ✅ Traduction (FR / AR / EN) — analyse du code source, côté Node.
//    Utilisé par le greffon Vite (vite-plugin.js) ET par l'extraction (extraire.js) :
//    les deux calculent les MÊMES clés, sinon une traduction ne serait jamais trouvée.
//
//    Principe : le français reste dans le code. Un texte JSX qui mélange du texte et des
//    valeurs (« Vous avez {n} réparations ») devient UN message avec des repères {0}, {1}…
//    → l'arabe peut changer l'ordre des mots. Le reste est traduit à l'affichage
//    (src/i18n/moteur.js).
// ============================================================
import { parse } from "@babel/parser";
import MagicString from "magic-string";

/** Icônes de direction : retournées en arabe (lecture de droite à gauche). */
export const ICONES_A_RETOURNER = new Set([
  "FaChevronRight", "FaChevronLeft", "FaArrowLeft", "FaArrowRight", "FaAngleLeft", "FaAngleRight",
  "FaAngleDoubleLeft", "FaAngleDoubleRight", "FaChevronCircleLeft", "FaChevronCircleRight",
  "FaArrowCircleLeft", "FaArrowCircleRight", "FaLongArrowAltLeft", "FaLongArrowAltRight",
  "FaCaretLeft", "FaCaretRight", "FaSignOutAlt", "FaSignInAlt", "FaReply", "FaShare",
  "FaExternalLinkAlt", "FaArrowAltCircleLeft", "FaArrowAltCircleRight", "FaStepForward", "FaStepBackward",
]);

/** Éléments dont le contenu n'est pas du texte à traduire. */
const ELEMENTS_IGNORES = new Set(["style", "script", "code", "pre", "kbd"]);
/** Éléments qui exigent une chaîne (pas de fragment React) comme contenu. */
const ELEMENTS_CHAINE = new Set(["option", "title", "textarea"]);

export const LETTRES = /[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/;

/** Clé d'un texte : espaces repliés, bords coupés (même règle à l'exécution). */
export const normaliser = (s) => String(s).replace(/[ \t\r\n]+/g, " ").trim();

/** Nettoyage des blancs d'un texte JSX — exactement la règle du compilateur JSX (Babel / Oxc). */
export function nettoyerTexteJSX(value) {
  const lines = value.split(/\r\n|\n|\r/);
  let lastNonEmptyLine = 0;
  for (let i = 0; i < lines.length; i++) if (/[^ \t]/.test(lines[i])) lastNonEmptyLine = i;
  let str = "";
  for (let i = 0; i < lines.length; i++) {
    const isFirstLine = i === 0;
    const isLastLine = i === lines.length - 1;
    let trimmed = lines[i].replace(/\t/g, " ");
    if (!isFirstLine) trimmed = trimmed.replace(/^[ ]+/, "");
    if (!isLastLine) trimmed = trimmed.replace(/[ ]+$/, "");
    if (trimmed) {
      if (i !== lastNonEmptyLine) trimmed += " ";
      str += trimmed;
    }
  }
  return str;
}

export function analyserCode(code) {
  return parse(code, {
    sourceType: "module",
    plugins: ["jsx"],
    allowReturnOutsideFunction: true,
    errorRecovery: false,
  });
}

const CLES_IGNOREES = new Set(["loc", "start", "end", "extra", "leadingComments", "trailingComments", "innerComments", "range"]);

/** Parcours de l'arbre : enter(node, ancetres) avant les enfants, leave(node, ancetres) après. */
export function visiter(racine, { enter, leave } = {}) {
  const ancetres = [];
  const pas = (node) => {
    if (enter && enter(node, ancetres) === false) return;
    ancetres.push(node);
    for (const k in node) {
      if (CLES_IGNOREES.has(k)) continue;
      const v = node[k];
      if (Array.isArray(v)) {
        for (const c of v) if (c && typeof c.type === "string") pas(c);
      } else if (v && typeof v.type === "string") pas(v);
    }
    ancetres.pop();
    if (leave) leave(node, ancetres);
  };
  pas(racine);
}

const nomElement = (el) => {
  const n = el.openingElement?.name;
  if (!n) return null;
  if (n.type === "JSXIdentifier") return n.name;
  if (n.type === "JSXMemberExpression") return `${n.object?.name || "?"}.${n.property?.name || "?"}`;
  return null;
};

/**
 * Message d'un élément JSX dont les enfants mélangent texte et valeurs.
 * Renvoie null si l'élément n'a qu'un texte simple (traduit à l'affichage) ou rien à traduire.
 * → { cle, valeurs: [noeuds], debut, fin, enChaine, avant, apres }
 */
export function messageEnfants(el) {
  const kids = el.children || [];
  if (!kids.length) return null;
  const nom = nomElement(el);
  if (nom && ELEMENTS_IGNORES.has(nom)) return null;
  const morceaux = []; // { texte } | { valeur: noeud, element: bool }
  for (const k of kids) {
    if (k.type === "JSXText") {
      const v = nettoyerTexteJSX(k.value);
      if (v) morceaux.push({ texte: v });
    } else if (k.type === "JSXExpressionContainer") {
      const e = k.expression;
      if (e.type === "JSXEmptyExpression") continue;
      if (e.type === "StringLiteral") { if (e.value) morceaux.push({ texte: e.value }); continue; }
      if (e.type === "TemplateLiteral" && e.expressions.length === 0) {
        const v = e.quasis[0].value.cooked;
        if (v) morceaux.push({ texte: v });
        continue;
      }
      if (/Function|Arrow/.test(e.type)) return null; // fonction enfant (render prop)
      morceaux.push({ valeur: e, element: false });
    } else if (k.type === "JSXElement" || k.type === "JSXFragment") {
      morceaux.push({ valeur: k, element: true });
    } else {
      return null; // {...enfants}
    }
  }
  // Textes consécutifs fusionnés
  const fusion = [];
  for (const m of morceaux) {
    const der = fusion[fusion.length - 1];
    if (m.texte !== undefined && der && der.texte !== undefined) der.texte += m.texte;
    else fusion.push({ ...m });
  }
  const textes = fusion.filter((m) => m.texte !== undefined);
  if (!textes.some((m) => LETTRES.test(m.texte))) return null;
  if (textes.some((m) => /[{}]/.test(m.texte))) return null;
  const nbExpr = fusion.filter((m) => m.valeur && !m.element).length;
  if (nbExpr === 0 && textes.length < 2) return null; // texte seul (+ icônes) : traduit à l'affichage
  let i = 0;
  const brut = fusion.map((m) => (m.texte !== undefined ? m.texte : `{${i++}}`)).join("");
  const cle = normaliser(brut);
  if (!cle) return null;
  const avant = /^[ \t\r\n]/.test(brut) ? " " : "";
  const apres = /[ \t\r\n]$/.test(brut) ? " " : "";
  return {
    cle,
    valeurs: fusion.filter((m) => m.valeur).map((m) => m.valeur),
    debut: kids[0].start,
    fin: kids[kids.length - 1].end,
    enChaine: !!(nom && ELEMENTS_CHAINE.has(nom)),
    avant,
    apres,
  };
}

/** Ajoute la classe « i18n-flip » à une icône de direction (retournée en arabe par le CSS). */
function retournerIcone(s, opening) {
  const attr = opening.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === "className");
  if (!attr) {
    s.appendLeft(opening.name.end, ' className="i18n-flip"');
    return;
  }
  const v = attr.value;
  if (v?.type === "StringLiteral") {
    s.overwrite(v.start, v.end, JSON.stringify(`${v.value} i18n-flip`.trim()));
  } else if (v?.type === "JSXExpressionContainer" && v.expression.type !== "JSXEmptyExpression") {
    const e = v.expression;
    s.appendLeft(e.start, "[");
    s.appendLeft(e.end, ', "i18n-flip"].filter(Boolean).join(" ")');
  }
}

const IMPORT_MOTEUR = 'import { __tj as __i18n_tj, __ts as __i18n_ts } from "/src/i18n/moteur.js";\n';

/**
 * Transformation d'un fichier (greffon Vite) : messages JSX → __i18n_tj("clé", [valeurs]),
 * icônes de direction → className « i18n-flip ». Renvoie null si rien à changer.
 */
export function transformer(code, id = "") {
  if (!/</.test(code)) return null;
  let ast;
  try {
    ast = analyserCode(code);
  } catch (e) {
    console.warn(`[i18n] analyse impossible : ${id} — ${e.message}`);
    return null;
  }
  const s = new MagicString(code);
  let change = false;
  let utiliseMoteur = false;
  visiter(ast.program, {
    enter(node) {
      if (node.type === "JSXOpeningElement" && node.name?.type === "JSXIdentifier" && ICONES_A_RETOURNER.has(node.name.name)) {
        retournerIcone(s, node);
        change = true;
      }
    },
    leave(node) {
      if (node.type !== "JSXElement" && node.type !== "JSXFragment") return;
      const m = messageEnfants(node);
      if (!m) return;
      const valeurs = m.valeurs.map((v) => s.slice(v.start, v.end)).join(", ");
      const fn = m.enChaine ? "__i18n_ts" : "__i18n_tj";
      const appel = `{${fn}(${JSON.stringify(m.cle)}, [${valeurs}])}`;
      const bord = (b) => (b ? '{" "}' : "");
      s.overwrite(m.debut, m.fin, `${bord(m.avant)}${appel}${bord(m.apres)}`);
      change = true;
      utiliseMoteur = true;
    },
  });
  if (!change) return null;
  if (utiliseMoteur) s.prepend(IMPORT_MOTEUR);
  return { code: s.toString(), map: s.generateMap({ hires: true, source: id, includeContent: true }) };
}
