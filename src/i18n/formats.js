// ============================================================
// ✅ Dates et nombres selon la langue choisie.
//    Le code écrit « toLocaleDateString('fr-FR') » partout : on remplace « fr-FR » par la
//    langue de l'interface, sans toucher aux autres langues demandées explicitement.
//    • Arabe : mois et jours en arabe du Maghreb (جانفي، فيفري…), chiffres 0-9,
//      nombres écrits comme en Tunisie (1 234,500 — jamais 1.234 qui se lirait 1,234 DT).
//    • Anglais : format britannique (23/12/2026, 1,234.500).
// ============================================================
import { LANGUE } from "./langue.js";

const estFrancais = (loc) => loc === undefined || loc === null || /^fr\b/i.test(String(Array.isArray(loc) ? loc[0] : loc));

const avecTexte = (o) => !!o && (o.month === "long" || o.month === "short" || o.month === "narrow" || !!o.weekday || !!o.era || !!o.dayPeriod);

function localeDate(loc, opts) {
  if (!estFrancais(loc)) return [loc, opts];
  if (LANGUE === "en") return ["en-GB", opts];
  // Arabe : nombres latins, 24 h
  if (avecTexte(opts)) {
    const o = { numberingSystem: "latn", ...opts };
    if ((o.hour !== undefined || o.timeStyle) && o.hour12 === undefined && o.hourCycle === undefined) o.hourCycle = "h23";
    return ["ar-TN", o];
  }
  return ["fr-FR", opts];
}
const localeNombre = (loc) => (estFrancais(loc) && LANGUE === "en" ? "en-GB" : loc);

if (LANGUE !== "fr") {
  const D = Date.prototype;
  const dDate = D.toLocaleDateString;
  const dTout = D.toLocaleString;
  const dHeure = D.toLocaleTimeString;
  D.toLocaleDateString = function (loc, opts) { const [l, o] = localeDate(loc, opts); return dDate.call(this, l, o); };
  D.toLocaleString = function (loc, opts) { const [l, o] = localeDate(loc, opts); return dTout.call(this, l, o); };
  D.toLocaleTimeString = function (loc, opts) { const [l, o] = localeDate(loc, opts); return dHeure.call(this, l, o); };

  if (LANGUE === "en") {
    const nTout = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function (loc, opts) { return nTout.call(this, localeNombre(loc), opts); };
  }

  const DTF = Intl.DateTimeFormat;
  const DateTimeFormat = function (loc, opts) {
    const [l, o] = localeDate(loc, opts);
    return new DTF(l, o);
  };
  DateTimeFormat.prototype = DTF.prototype;
  DateTimeFormat.supportedLocalesOf = DTF.supportedLocalesOf.bind(DTF);
  Intl.DateTimeFormat = DateTimeFormat;

  if (LANGUE === "en") {
    const NF = Intl.NumberFormat;
    const NumberFormat = function (loc, opts) { return new NF(localeNombre(loc), opts); };
    NumberFormat.prototype = NF.prototype;
    NumberFormat.supportedLocalesOf = NF.supportedLocalesOf.bind(NF);
    Intl.NumberFormat = NumberFormat;
  }
}
