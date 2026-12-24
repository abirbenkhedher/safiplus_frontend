// ============================================================
// ✅ Traduction : liste de tous les textes français de l'application (écrans + messages du
//    serveur) et des traductions manquantes en arabe / anglais.
//
//    npm run i18n                      → bilan (textes, traductions manquantes)
//    npm run i18n -- --manquants       → affiche les textes sans traduction
//    npm run i18n -- --lots <dossier>  → écrit les textes à traduire par lots (lot_001.tsv…)
//    npm run i18n -- --fusionner <dossier> → range les traductions (lot_001.trad.tsv :
//                                         « n° ⇥ arabe ⇥ anglais ») dans src/i18n/ar.json et en.json
//
//    Le code du serveur (../safiplus_backend/src) est lu s'il est présent à côté.
// ============================================================
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import process from "node:process";
import { analyserCode, visiter, messageEnfants, nettoyerTexteJSX, normaliser, LETTRES } from "./analyse.js";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dossierI18n = join(racine, "src", "i18n");
const serveur = join(racine, "..", "safiplus_backend", "src");

// ------------------------------------------------------------
// Ce qui ressemble à un texte affiché
// ------------------------------------------------------------
export function ressembleTexte(s, { motSeul = false } = {}) {
  const v = normaliser(s);
  if (v.length < 2 || !LETTRES.test(v)) return false;
  if (/^[A-Z0-9_.:/-]+$/.test(v) && !/^[A-ZÀ-Ý]{2,}( [A-ZÀ-Ý]{2,})+$/.test(v)) return false; // CONSTANTES, codes
  if (/^[a-zà-ÿ][A-Za-zà-ÿ0-9_]*$/.test(v)) return motSeul && MOTS_SEULS.has(v); // identifiant / mot seul (valeur interne)
  if (/^(\/|\.\.?\/|https?:|mailto:|tel:|data:|blob:|#\/|wss?:)/.test(v)) return false; // chemins, liens
  if (/^[\w.-]+\/[\w./:-]*$/.test(v)) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(v) || /^(rgba?|hsla?|var|calc|linear-gradient|radial-gradient|url|translate[XY]?|rotate|scale)\(/.test(v)) return false;
  if (/(\d(px|rem|em|vh|vw|ms|s)\b|\bsolid\b|\bdashed\b|\bdotted\b|ease-in|ease-out|cubic-bezier|!important|\binset\b|\bauto\b.*\bauto\b)/.test(v) && !/[À-ÿ]/.test(v)) return false;
  if (/^-?\d[\d\s.,%a-z()/-]*$/i.test(v) && !/[a-zà-ÿ]{3,}\s+[a-zà-ÿ]{3,}/i.test(v)) return false;
  if (/^[a-z0-9_:-]+(\s+[a-z0-9_:-]+)*$/.test(v) && /[-_:]/.test(v)) return false; // classes CSS
  if (/^[\w$-]+(\.[\w$-]+)+$/.test(v)) return false; // a.b.c
  if (/^(YYYY|AAAA|DD|JJ|MM|HH)\b/.test(v)) return false;
  if (/^[a-z]+\/[a-z0-9.+-]+$/i.test(v)) return false; // types de fichiers
  if (/^[\w-]+=/.test(v) || /^\$[a-z]/.test(v)) return false;
  if (/^[a-z_]+(\s+[a-z_]+)+$/.test(v) && !/\b(de|du|des|le|la|les|un|une|et|en|au|aux|par|pour|sur|ou|à|non|pas)\b/.test(v)) return false; // « nom prenom telephone »
  if (/<\/?[a-z][^>]*>/i.test(v)) return false; // HTML (documents imprimés : traités à part)
  return true;
}

// Mots seuls en minuscules réellement affichés (le reste = valeurs internes : « stock », « mode »…)
const MOTS_SEULS = new Set(["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre", "jours", "jour", "mois", "semaines", "semaine", "ans", "heures", "minutes", "articles", "article", "réparations", "réparation", "clients", "produits", "produit", "pièces", "pièce", "ventes", "vente", "lignes", "ligne", "fois", "sur", "aucun", "aucune", "rupture", "faible", "jamais", "toujours", "oui", "non", "payé", "payée", "soldée", "réglé", "réglée", "reste", "urgent", "normal", "fait"]);

// Attributs JSX jamais affichés
const ATTR_EXCLUS = new Set([
  "className", "class", "style", "id", "key", "type", "variant", "bg", "to", "href", "src", "value", "defaultValue",
  "name", "htmlFor", "role", "size", "as", "placement", "align", "autoComplete", "inputMode", "pattern", "accept",
  "target", "rel", "method", "action", "form", "dataKey", "nameKey", "stroke", "fill", "color", "width", "height",
  "layout", "dir", "lang", "mode", "keyField", "tableId", "cle", "storageKey", "icon", "theme", "position", "sens",
  "xmlns", "viewBox", "d", "points", "transform", "orientation", "interval", "domain", "scale", "offset", "anchor",
  "textAnchor", "dominantBaseline", "fontFamily", "fontWeight", "cursor", "aria-controls", "aria-describedby",
  "aria-labelledby", "aria-haspopup", "aria-expanded", "data-testid", "data-bs-toggle", "data-bs-target", "capture",
  "permission", "module", "statut", "espace", "route", "path", "format", "locale", "stackId", "yAxisId", "xAxisId",
  "radius", "strokeDasharray", "gradientTransform", "clipPath", "mask", "filter", "loading", "decoding", "sizes",
  "srcSet", "media", "crossOrigin", "referrerPolicy", "download", "enterKeyHint", "spellCheck", "wrap", "virgule",
]);
// Propriétés d'objet jamais affichées (style, routes, valeurs…)
const PROP_EXCLUS = new Set([
  "className", "class", "to", "path", "href", "src", "url", "icon", "variant", "bg", "type", "value", "key", "id",
  "field", "dataKey", "selector", "sortField", "color", "background", "backgroundColor", "fill", "stroke", "width",
  "minWidth", "maxWidth", "height", "maxHeight", "minHeight", "format", "mode", "role", "statut", "status", "code",
  "module", "permission", "perm", "permissions", "route", "endpoint", "method", "accept", "pattern", "inputMode",
  "autoComplete", "fontFamily", "fontWeight", "fontSize", "padding", "paddingTop", "paddingBottom", "paddingLeft",
  "paddingRight", "margin", "marginTop", "marginBottom", "marginLeft", "marginRight", "border", "borderTop",
  "borderBottom", "borderLeft", "borderRight", "borderRadius", "borderColor", "boxShadow", "transition", "animation",
  "display", "flex", "flexDirection", "flexWrap", "flexBasis", "gridTemplateColumns", "gridTemplateRows", "gridColumn",
  "gridArea", "position", "top", "left", "right", "bottom", "inset", "zIndex", "opacity", "transform", "cursor",
  "overflow", "overflowX", "overflowY", "whiteSpace", "textAlign", "alignItems", "alignSelf", "justifyContent",
  "gap", "rowGap", "columnGap", "lineHeight", "textTransform", "letterSpacing", "outline", "verticalAlign",
  "wordBreak", "overflowWrap", "objectFit", "textDecoration", "textOverflow", "backgroundImage", "backgroundSize",
  "backgroundPosition", "borderWidth", "borderStyle", "boxSizing", "pointerEvents", "userSelect", "content",
  "fontStyle", "visibility", "accentColor", "aspectRatio", "filter", "backdropFilter", "WebkitLineClamp",
  "WebkitBoxOrient", "tableLayout", "borderCollapse", "listStyle", "resize", "outlineOffset", "willChange",
  "strokeWidth", "storageKey", "cle", "espace", "nameKey", "keyField", "tableId", "direction", "locale", "sens",
  "align", "placement", "size", "tab", "onglet", "champ", "colonne", "sort", "select", "populate", "ref", "enum",
  "unite", "regex", "devise", "methode", "categorieCode", "fontVariantNumeric", "clipPath", "mixBlendMode",
]);
// Fonctions dont les textes ne sont jamais affichés
const APPELS_EXCLUS = new Set([
  "includes", "indexOf", "lastIndexOf", "startsWith", "endsWith", "split", "replace", "replaceAll", "match",
  "matchAll", "search", "test", "exec", "querySelector", "querySelectorAll", "getElementById", "closest",
  "getElementsByClassName", "addEventListener", "removeEventListener", "dispatchEvent", "setAttribute",
  "getAttribute", "removeAttribute", "hasAttribute", "getItem", "setItem", "removeItem", "toggle", "contains",
  "createElement", "toLocaleString", "toLocaleDateString", "toLocaleTimeString", "localeCompare", "padStart",
  "padEnd", "useFiltreMemoire", "usePeriode", "useColonnesMasquees", "require", "fetch", "navigate", "open",
  "select", "populate", "sort", "distinct", "lean", "where", "exists", "findOne", "find", "countDocuments",
  "aggregate", "updateOne", "updateMany", "deleteOne", "deleteMany", "findOneAndUpdate", "findByIdAndUpdate",
  "index", "model", "Schema", "setHeader", "header", "set", "cookie", "clearCookie", "redirect", "sendFile",
  "attachment", "type", "emit", "on", "off", "once", "createHash", "createHmac", "update", "digest", "toString",
  "getPropertyValue", "setProperty", "insertRule", "postMessage", "importScripts", "readFileSync", "writeFileSync",
  "join", "resolve", "existsSync", "mkdirSync", "use", "get", "post", "put", "patch", "delete", "all", "route",
  "listen", "Router", "static", "send", "status", "router", "scrollIntoView", "focus", "animate", "matches",
  "matchMedia", "observe", "getContext", "fillStyle", "font", "measureText", "atob", "btoa", "encodeURIComponent",
  "decodeURIComponent", "parseInt", "parseFloat", "Number", "Boolean", "Symbol", "BigInt", "localStorage",
  "trackEvent", "group", "groupEnd", "time", "timeEnd", "trace", "debug", "warn", "log", "info", "error",
]);
const OBJETS_EXCLUS = new Set([
  "console", "localStorage", "sessionStorage", "JSON", "Object", "Math", "Number", "Date", "RegExp", "document",
  "process", "logger", "crypto", "path", "fs", "Intl", "Reflect", "Promise", "mongoose", "router", "app", "classList",
  "navigator", "history", "location", "URL", "URLSearchParams", "Buffer", "ws", "socket", "io",
]);

const nomCallee = (c) => {
  if (!c) return { obj: null, prop: null };
  if (c.type === "Identifier") return { obj: null, prop: c.name };
  if (c.type === "MemberExpression" || c.type === "OptionalMemberExpression") {
    const o = c.object;
    const obj = o.type === "Identifier" ? o.name : o.type === "MemberExpression" && o.property?.type === "Identifier" ? o.property.name : o.type === "ThisExpression" ? "this" : null;
    return { obj, prop: c.property?.type === "Identifier" ? c.property.name : null };
  }
  return { obj: null, prop: null };
};

/** Le texte (nœud) est-il dans un endroit jamais affiché ? */
function contexteExclu(node, ancetres) {
  let enfant = node;
  for (let i = ancetres.length - 1; i >= 0; i--) {
    const p = ancetres[i];
    switch (p.type) {
      case "ImportDeclaration": case "ExportNamedDeclaration": case "ExportAllDeclaration": case "ImportExpression":
        return true;
      case "ObjectProperty":
        if (p.key === enfant && !p.computed) return true;
        if (p.value === enfant) {
          const k = p.key?.name ?? p.key?.value;
          if (PROP_EXCLUS.has(k) || /^\$/.test(String(k)) || /(Key|Id|Url|Path|Class|Color|Style|Icon|Route|Code)$/.test(String(k))) return true;
          return false;
        }
        break;
      case "MemberExpression": case "OptionalMemberExpression":
        if (p.property === enfant) return true;
        break;
      case "BinaryExpression":
        if (["===", "!==", "==", "!=", "in", "instanceof", "<", ">", "<=", ">="].includes(p.operator)) return true;
        break;
      case "SwitchCase":
        if (p.test === enfant) return true;
        break;
      case "CallExpression": case "OptionalCallExpression": case "NewExpression": {
        if (p.callee === enfant) return true;
        const { obj, prop } = nomCallee(p.callee);
        if (p.type === "NewExpression" && ["RegExp", "Date", "URL", "URLSearchParams", "Intl", "Worker", "WebSocket", "Blob", "File", "Audio", "Image"].includes(prop)) return true;
        if (obj && OBJETS_EXCLUS.has(obj)) return true;
        if (prop && APPELS_EXCLUS.has(prop) && !(prop === "get" && obj === "params")) return true;
        return false;
      }
      case "JSXAttribute": {
        const n = p.name?.name;
        const nom = typeof n === "string" ? n : p.name?.namespace ? `${p.name.namespace.name}:${p.name.name.name}` : "";
        if (ATTR_EXCLUS.has(nom) || /^on[A-Z]/.test(nom) || (/^data-/.test(nom) && nom !== "data-titre" && nom !== "data-label")) return true;
        return false;
      }
      case "AssignmentExpression":
        if (p.left?.type === "MemberExpression" && ["className", "href", "src", "id", "cssText", "innerHTML", "title"].includes(p.left.property?.name) && p.left.property?.name !== "title") return true;
        return false;
      case "VariableDeclarator": case "ReturnStatement": case "ArrowFunctionExpression": case "AssignmentPattern":
      case "ArrayExpression": case "ExpressionStatement": case "JSXExpressionContainer": case "SpreadElement":
        return false;
      default:
        break;
    }
    enfant = p;
  }
  return false;
}

/** Texte dans une expression affichée (enfant JSX, gabarit) : les mots seuls (« articles ») comptent. */
const dansAffichage = (ancetres) => ancetres.some((a) => a.type === "JSXExpressionContainer" || a.type === "TemplateLiteral");

function motifGabarit(tpl) {
  let i = 0;
  let s = "";
  tpl.quasis.forEach((q, k) => {
    s += q.value.cooked ?? q.value.raw;
    if (k < tpl.expressions.length) s += `{${i++}}`;
  });
  return s;
}

function aplatirSomme(node, sortie) {
  if (node.type === "BinaryExpression" && node.operator === "+") {
    aplatirSomme(node.left, sortie);
    aplatirSomme(node.right, sortie);
  } else sortie.push(node);
}

function analyserFichier(code, fichier, ajouterCle, { serveur: estServeur = false } = {}) {
  let ast;
  try { ast = analyserCode(code); } catch (e) { console.warn(`[i18n] analyse impossible : ${fichier} — ${e.message}`); return; }
  const consommes = new Set();
  // Base de connaissances de l'assistant : les fiches sont lues par l'IA (qui répond dans la
  // langue de l'utilisateur) ; seuls les noms de pages sont affichés (boutons « Aller à »)
  const seulementNoms = /assistant\/connaissances\.js$/.test(fichier);
  const ajouter = (cle, node, genre, ancetres) => {
    const c = normaliser(cle);
    if (!c) return;
    if (seulementNoms) {
      const p = ancetres?.at(-1);
      if (!(p?.type === "ObjectProperty" && (p.key?.name === "nom" || p.key?.name === "titre") && p.value === node)) return;
      if (p.key?.name === "titre" && !ancetres.some((a) => a.type === "VariableDeclarator" && a.id?.name === "VIDEOS")) return;
    }
    ajouterCle(c, `${fichier}:${node.loc?.start.line ?? "?"}`, genre);
  };
  visiter(ast.program, {
    enter(node, ancetres) {
      if (!estServeur && (node.type === "JSXElement" || node.type === "JSXFragment")) {
        const nom = node.openingElement?.name?.name;
        if (["style", "script", "code", "pre", "kbd"].includes(nom)) return false;
        const m = messageEnfants(node);
        if (m) {
          ajouter(m.cle, node, "message");
          for (const k of node.children) if (k.type === "JSXExpressionContainer") consommes.add(k.expression);
        } else {
          for (const k of node.children) {
            if (k.type === "JSXText") {
              const v = nettoyerTexteJSX(k.value);
              if (LETTRES.test(v) && ressembleTexte(v, { motSeul: true })) ajouter(v, k, "texte");
            }
          }
        }
        return undefined;
      }
      if (node.type === "JSXAttribute" && node.value?.type === "StringLiteral") {
        if (contexteExclu(node.value, [...ancetres, node])) return undefined;
        if (ressembleTexte(node.value.value, { motSeul: true })) ajouter(node.value.value, node, "attribut");
        consommes.add(node.value);
        return undefined;
      }
      if (node.type === "BinaryExpression" && node.operator === "+" && !(ancetres.at(-1)?.type === "BinaryExpression" && ancetres.at(-1).operator === "+")) {
        const parts = [];
        aplatirSomme(node, parts);
        if (!parts.some((p) => p.type === "StringLiteral" && LETTRES.test(p.value))) return undefined;
        if (contexteExclu(node, ancetres)) { parts.forEach((p) => consommes.add(p)); return undefined; }
        let i = 0;
        const motif = parts.map((p) => {
          if (p.type === "StringLiteral") return p.value;
          if (p.type === "TemplateLiteral") return motifGabarit(p).replace(/\{\d+\}/g, () => `{${i++}}`);
          return `{${i++}}`;
        }).join("");
        parts.forEach((p) => consommes.add(p));
        const lit = motif.replace(/\{\d+\}/g, " ");
        if (ressembleTexte(lit) && /[A-Za-zÀ-ÿ]{2}/.test(lit)) ajouter(motif, node, "somme", ancetres);
        return undefined;
      }
      if (node.type === "TemplateLiteral" && !consommes.has(node)) {
        if (ancetres.at(-1)?.type === "TaggedTemplateExpression") return undefined;
        const motif = motifGabarit(node);
        const lit = motif.replace(/\{\d+\}/g, " ");
        if (!ressembleTexte(lit) || /[{};]\s*$|^\s*[.#@]?[\w-]+\s*\{|:\s*[^;]+;/.test(motif)) return undefined;
        if (contexteExclu(node, ancetres)) return undefined;
        ajouter(motif, node, "gabarit", ancetres);
        return undefined;
      }
      if (node.type === "StringLiteral" && !consommes.has(node)) {
        const parent = ancetres.at(-1);
        if (parent?.type === "JSXAttribute") return undefined;
        if (!ressembleTexte(node.value, { motSeul: !estServeur && dansAffichage(ancetres) })) return undefined;
        if (contexteExclu(node, ancetres)) return undefined;
        ajouter(node.value, node, "chaine", ancetres);
      }
      return undefined;
    },
  });
}

function fichiersDe(dossier, filtre) {
  const out = [];
  const pas = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      const st = statSync(p);
      if (st.isDirectory()) { if (!["node_modules", "i18n", "dist", "uploads", "logs", "backup"].includes(f)) pas(p); }
      else if (filtre(f)) out.push(p);
    }
  };
  pas(dossier);
  return out;
}

// Textes jamais traduits (noms propres, codes affichés tels quels…)
const fichierIgnores = join(racine, "scripts", "i18n", "ignores.json");
const IGNORES = new Set(existsSync(fichierIgnores) ? JSON.parse(readFileSync(fichierIgnores, "utf8")) : []);

export function extraire() {
  const cles = new Map(); // clé → { ou: [], genre }
  const ajouterCle = (c, ou, genre) => {
    if (IGNORES.has(c)) return;
    const e = cles.get(c);
    if (e) { if (e.ou.length < 3) e.ou.push(ou); e.n++; } else cles.set(c, { ou: [ou], genre, n: 1 });
  };
  const front = fichiersDe(join(racine, "src"), (f) => /\.(jsx?|mjs)$/.test(f) && !/\.test\./.test(f));
  for (const f of front) analyserFichier(readFileSync(f, "utf8"), relative(racine, f).replace(/\\/g, "/"), ajouterCle);
  let nbServeur = 0;
  if (existsSync(serveur)) {
    const back = fichiersDe(serveur, (f) => /\.js$/.test(f));
    nbServeur = back.length;
    for (const f of back) analyserFichier(readFileSync(f, "utf8"), `serveur/${relative(serveur, f).replace(/\\/g, "/")}`, ajouterCle, { serveur: true });
  }
  return { cles, nbFront: front.length, nbServeur };
}

const lireDico = (l) => {
  const f = join(dossierI18n, `${l}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {};
};
const ecrireDico = (l, d) => {
  const trie = Object.fromEntries(Object.keys(d).sort((a, b) => a.localeCompare(b, "fr")).map((k) => [k, d[k]]));
  writeFileSync(join(dossierI18n, `${l}.json`), `${JSON.stringify(trie, null, 1)}\n`);
};

// ------------------------------------------------------------
// Ligne de commande
// ------------------------------------------------------------
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
  if (args.includes("--fusionner")) {
    const dossier = opt("--fusionner");
    const ar = lireDico("ar");
    const en = lireDico("en");
    let n = 0;
    const lots = readdirSync(dossier).filter((f) => /^lot_\d+\.tsv$/.test(f));
    for (const lot of lots) {
      const ft = join(dossier, lot.replace(".tsv", ".trad.tsv"));
      if (!existsSync(ft)) continue;
      const src = new Map(readFileSync(join(dossier, lot), "utf8").split("\n").filter(Boolean).map((l) => { const [i, cle] = l.split("\t"); return [i, cle]; }));
      for (const ligne of readFileSync(ft, "utf8").split(/\r?\n/)) {
        if (!ligne.trim() || ligne.startsWith("#")) continue;
        const [i, tAr, tEn] = ligne.split("\t");
        const cle = src.get(i?.trim());
        if (!cle) { console.warn(`[i18n] ${lot} : n° inconnu « ${i} »`); continue; }
        if (tAr?.trim()) ar[cle] = tAr.trim() === "=" ? cle : tAr.trim();
        if (tEn?.trim()) en[cle] = tEn.trim() === "=" ? cle : tEn.trim();
        n++;
      }
    }
    ecrireDico("ar", ar);
    ecrireDico("en", en);
    console.log(`[i18n] ${n} traductions rangées (arabe : ${Object.keys(ar).length}, anglais : ${Object.keys(en).length})`);
  } else {
    const { cles, nbFront, nbServeur } = extraire();
    const ar = lireDico("ar");
    const en = lireDico("en");
    const manquants = [...cles.keys()].filter((c) => !ar[c] || !en[c]);
    writeFileSync(join(racine, "scripts", "i18n", "catalogue.json"), `${JSON.stringify(Object.fromEntries([...cles.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr")).map(([k, v]) => [k, v.ou])), null, 1)}\n`);
    console.log(`[i18n] ${cles.size} textes (${nbFront} fichiers écrans, ${nbServeur} fichiers serveur) — sans traduction : ${manquants.length} (arabe ${[...cles.keys()].filter((c) => !ar[c]).length}, anglais ${[...cles.keys()].filter((c) => !en[c]).length})`);
    if (args.includes("--manquants")) for (const c of manquants) console.log(`  ${c}    ← ${cles.get(c).ou[0]}`);
    const dossier = opt("--lots");
    if (dossier) {
      mkdirSync(dossier, { recursive: true });
      const taille = Number(opt("--taille") || 250);
      // Regroupés par fichier : le contexte aide la traduction
      const ORDRE = [/^src\/components\/layout\//, /^src\/pages\/Login\//, /^src\/components\/common\//, /^src\/(App|main)\.jsx|^src\/pages\/(Hubs|Dashboard|MonDashboard|ChoixBoutique)\//, /^src\//, /^serveur\//];
      const rang = (c) => { const o = cles.get(c).ou[0]; const i = ORDRE.findIndex((r) => r.test(o)); return i < 0 ? ORDRE.length : i; };
      const liste = manquants.sort((a, b) => rang(a) - rang(b) || cles.get(a).ou[0].localeCompare(cles.get(b).ou[0]));
      let k = 0;
      for (let i = 0; i < liste.length; i += taille) {
        k++;
        const lignes = liste.slice(i, i + taille).map((c, j) => `${i + j + 1}\t${c}\t${cles.get(c).ou[0]}`);
        writeFileSync(join(dossier, `lot_${String(k).padStart(3, "0")}.tsv`), `${lignes.join("\n")}\n`);
      }
      console.log(`[i18n] ${k} lots écrits dans ${dossier}`);
    }
  }
}
