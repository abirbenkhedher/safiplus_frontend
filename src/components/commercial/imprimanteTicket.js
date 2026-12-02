import { modeLabel } from "../../api/ventes";
import { calcLigne } from "./calculs";

// ============================================================
// ✅ Impression des tickets de caisse — réglée PAR POSTE (chaque caisse a son imprimante)
// - largeur du papier : 80 mm ou 58 mm
// - méthode « navigateur » (PC / caisse Windows) : impression dans un cadre caché de la page,
//   sans fenêtre ; avec Chrome lancé en « --kiosk-printing », le ticket part directement
// - méthode « rawbt » (caisse / tablette Android) : le ticket est envoyé en ESC/POS à
//   l'application RawBT, sans aucune fenêtre ; elle peut aussi ouvrir le tiroir-caisse
// Le réglage vit dans le navigateur du poste (localStorage) ; à défaut : 80 mm, navigateur.
// ============================================================
const CLE = "safiteckImprimantePoste";
export const REGLAGES_DEFAUT = { largeur: 80, methode: "navigateur", tiroir: false };

export const lireReglagesPoste = () => {
  try {
    const r = JSON.parse(localStorage.getItem(CLE) || "null");
    if (!r || typeof r !== "object") return { ...REGLAGES_DEFAUT };
    return {
      largeur: Number(r.largeur) === 58 ? 58 : 80,
      methode: r.methode === "rawbt" ? "rawbt" : "navigateur",
      tiroir: !!r.tiroir,
    };
  } catch { return { ...REGLAGES_DEFAUT }; }
};
export const ecrireReglagesPoste = (r) => {
  try { localStorage.setItem(CLE, JSON.stringify(r)); return true; } catch { return false; }
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Espaces fines (séparateur de milliers fr-FR) → espace simple : lisible partout, imprimantes comprises
const m3 = (v) => Number(v || 0).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).replace(/[\u202f\u00a0]/g, " ");
const estMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

/** Contenu du ticket, indépendant de la façon de l'imprimer. */
export const contenuTicket = (doc, { params = {}, recu = null, rendu = null } = {}) => {
  const v = doc.vendeurSnapshot?.raisonSociale || doc.vendeurSnapshot?.boutique ? doc.vendeurSnapshot : (params.commerce || {});
  const c = doc.clientSnapshot || doc.client || {};
  return {
    nom: v.raisonSociale || v.boutique || "",
    entete: [v.adresse, [v.telephone, v.telephone2].map((x) => String(x || "").trim()).filter(Boolean).join(" / "), v.matriculeFiscal ? `MF ${v.matriculeFiscal}` : ""].filter(Boolean),
    numero: doc.numero || "",
    date: doc.date ? new Date(doc.date).toLocaleString("fr-FR") : "",
    client: c.nom && !/comptoir/i.test(c.nom) ? c.nom : "",
    lignes: (doc.lignes || []).map((l) => ({
      designation: l.designation || "",
      detail: `${l.quantite} × ${m3(l.prixUnitaire)}${l.remisePct ? ` -${l.remisePct}%` : ""}`,
      total: m3(calcLigne(l, doc.prixSaisis).ttc),
    })),
    totaux: [["Total HT", m3(doc.totalHT)], ["TVA", m3(doc.totalTVA)]],
    total: m3(doc.netAPayer),
    reglements: [
      ...(doc.reglements || []).filter((r) => r.statut !== "annule").map((r) => [modeLabel(r.mode), m3(r.montantFacture ?? r.montant)]),
      ...((doc.reglements || []).length && recu !== null ? [["Reçu", m3(recu)]] : []),
      ...((doc.reglements || []).length && rendu ? [["Rendu", m3(rendu)]] : []),
    ],
    reste: doc.paiement?.reste > 0 ? m3(doc.paiement.reste) : "",
    pied: v.piedPage || "Merci de votre visite",
  };
};

// ---------- 1. HTML (imprimante Windows / pilote) ----------
export const ticketHTML = (t, largeur = 80, { autoPrint = false } = {}) => {
  const etroit = largeur === 58;
  const lignes = t.lignes.map((l) => `<tr><td colspan="2">${esc(l.designation)}</td></tr>
      <tr><td>${esc(l.detail)}</td><td class="r">${l.total}</td></tr>`).join("");
  const tab = (rows) => rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td class="r">${esc(b)}</td></tr>`).join("");
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>${esc(t.numero || "Ticket")}</title>
<style>
  @page { size: ${largeur}mm auto; margin: ${etroit ? 2 : 3}mm; }
  body { font-family: "Courier New", monospace; font-size: ${etroit ? 11 : 12}px; width: ${etroit ? 48 : 72}mm; margin: 0 auto; color: #000; }
  .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
  table { width: 100%; border-collapse: collapse; } td { padding: 1px 0; vertical-align: top; }
  hr { border: 0; border-top: 1px dashed #000; margin: 6px 0; }
  .big td { font-size: ${etroit ? 13 : 15}px; font-weight: bold; }
</style></head><body>
<div class="c"><b style="font-size:${etroit ? 13 : 14}px">${esc(t.nom)}</b>${t.entete.map((x) => `<br/>${esc(x)}`).join("")}</div>
<hr/>
<div>Ticket <b>${esc(t.numero)}</b><br/>${esc(t.date)}${t.client ? `<br/>Client : ${esc(t.client)}` : ""}</div>
<hr/>
<table>${lignes}</table>
<hr/>
<table>${tab(t.totaux)}<tr class="big"><td>TOTAL TTC</td><td class="r">${t.total}</td></tr></table>
${t.reglements.length ? `<hr/><table>${tab(t.reglements)}</table>` : ""}
${t.reste ? `<div>Reste à payer : <b>${t.reste}</b></div>` : ""}
<hr/><div class="c">${esc(t.pied)}</div>
${autoPrint ? `<script>window.onload = function () { window.print(); };</script>` : ""}
</body></html>`;
};

/**
 * Impression d'une page HTML.
 * PC : cadre caché dans la page (pas de fenêtre, pas de bloqueur de fenêtres ;
 *      avec « --kiosk-printing », aucune boîte de dialogue).
 * Téléphone / tablette : nouvelle fenêtre (les navigateurs mobiles n'impriment pas un cadre).
 */
export const imprimerHTML = (htmlSansScript, htmlAvecScript) => {
  if (estMobile()) {
    const w = window.open("", "_blank", "width=420,height=640");
    if (!w) return false;
    w.document.open(); w.document.write(htmlAvecScript); w.document.close();
    return true;
  }
  const f = document.createElement("iframe");
  f.setAttribute("aria-hidden", "true");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  f.onload = () => {
    try { f.contentWindow.focus(); f.contentWindow.print(); } catch { /* ignoré */ }
    setTimeout(() => f.remove(), 2000);
  };
  f.srcdoc = htmlSansScript;
  document.body.appendChild(f);
  return true;
};

// ---------- 2. ESC/POS (RawBT, Android) ----------
const CP1252 = { "€": 0x80, "’": 0x27, "‘": 0x27, "“": 0x22, "”": 0x22, "–": 0x2d, "—": 0x2d, "…": 0x2e, "×": 0xd7 };
const octets = (texte) => {
  const out = [];
  for (const ch of String(texte)) {
    const code = ch.charCodeAt(0);
    if (code < 0x80) out.push(code);
    else if (CP1252[ch] !== undefined) out.push(CP1252[ch]);
    else if (code >= 0xa0 && code <= 0xff) out.push(code); // Latin-1 = CP1252 sur cette plage (é, à, ç…)
    else {
      const simple = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      out.push(...[...simple].map((x) => (x.charCodeAt(0) < 0x80 ? x.charCodeAt(0) : 0x3f)));
    }
  }
  return out;
};
const ESC = 0x1b; const GS = 0x1d;
const CMD = {
  init: [ESC, 0x40], cp1252: [ESC, 0x74, 16],
  gauche: [ESC, 0x61, 0], centre: [ESC, 0x61, 1],
  gras: [ESC, 0x45, 1], normal: [ESC, 0x45, 0],
  grand: [GS, 0x21, 0x11], petit: [GS, 0x21, 0x00],
  coupe: [ESC, 0x64, 4, GS, 0x56, 0x42, 0],
  tiroir: [ESC, 0x70, 0, 25, 250], // impulsion sur la broche 2 du tiroir branché à l'imprimante
};
const coupeTexte = (s, n) => {
  const mots = String(s).split(/\s+/); const lignes = []; let cur = "";
  for (const m of mots) {
    if (!cur) cur = m.slice(0, n);
    else if ((cur + " " + m).length <= n) cur += " " + m;
    else { lignes.push(cur); cur = m.slice(0, n); }
  }
  if (cur) lignes.push(cur);
  return lignes;
};
const deuxCols = (a, b, n) => {
  const droite = String(b);
  const place = Math.max(1, n - droite.length - 1);
  const gauche = String(a).length > place ? String(a).slice(0, place) : String(a);
  return gauche + " ".repeat(n - gauche.length - droite.length) + droite;
};

export const ticketESCPOS = (t, largeur = 80, { tiroir = false } = {}) => {
  const n = largeur === 58 ? 32 : 48;
  const b = [...CMD.init, ...CMD.cp1252];
  const txt = (s) => b.push(...octets(s), 0x0a);
  const trait = () => txt("-".repeat(n));
  if (tiroir) b.push(...CMD.tiroir);
  b.push(...CMD.centre, ...CMD.gras); coupeTexte(t.nom, n).forEach(txt); b.push(...CMD.normal);
  t.entete.forEach((x) => coupeTexte(x, n).forEach(txt));
  b.push(...CMD.gauche); trait();
  txt(`Ticket ${t.numero}`); if (t.date) txt(t.date); if (t.client) txt(`Client : ${t.client}`);
  trait();
  t.lignes.forEach((l) => { coupeTexte(l.designation, n).forEach(txt); txt(deuxCols(l.detail, l.total, n)); });
  trait();
  t.totaux.forEach(([a, v]) => txt(deuxCols(a, v, n)));
  b.push(...CMD.gras); txt(deuxCols("TOTAL TTC", t.total, n)); b.push(...CMD.normal);
  if (t.reglements.length) { trait(); t.reglements.forEach(([a, v]) => txt(deuxCols(a, v, n))); }
  if (t.reste) txt(deuxCols("Reste à payer", t.reste, n));
  trait();
  b.push(...CMD.centre); coupeTexte(t.pied, n).forEach(txt);
  b.push(...CMD.coupe);
  return new Uint8Array(b);
};

const base64 = (u8) => { let s = ""; u8.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); };
/** Envoie des octets ESC/POS à l'application RawBT (Android) : aucune fenêtre d'impression. */
export const envoyerRawBT = (u8) => {
  window.location.href = `intent:base64,${base64(u8)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
  return true;
};

/**
 * Imprime un ticket de caisse selon le réglage du poste.
 * ouvrirTiroir : true seulement au moment d'un encaissement (pas sur une réimpression).
 */
export const imprimerTicketPoste = (doc, { params = {}, recu = null, rendu = null, ouvrirTiroir = false } = {}) => {
  const r = lireReglagesPoste();
  const t = contenuTicket(doc, { params, recu, rendu });
  if (r.methode === "rawbt") return envoyerRawBT(ticketESCPOS(t, r.largeur, { tiroir: ouvrirTiroir && r.tiroir }));
  return imprimerHTML(ticketHTML(t, r.largeur), ticketHTML(t, r.largeur, { autoPrint: true }));
};

/** Ouvre seulement le tiroir (vente encaissée sans ticket imprimé) — RawBT uniquement. */
export const ouvrirTiroirPoste = () => {
  const r = lireReglagesPoste();
  if (r.methode !== "rawbt" || !r.tiroir) return false;
  return envoyerRawBT(new Uint8Array([...CMD.init, ...CMD.tiroir]));
};
