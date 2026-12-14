import { modeLabel, typeDocDe } from "../../api/ventes";
import { calcLigne, montantEnLettres, remiseLabel } from "./calculs";

// ============================================================
// ✅ Impression A4 d'un document de vente (fenêtre d'impression du navigateur
//    → imprimante ou « Enregistrer au format PDF »).
// ============================================================
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const m3 = (v) => Number(v || 0).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const d = (v) => (v ? new Date(v).toLocaleDateString("fr-FR") : "");
/** Téléphones de la boutique, sans « Tél » : un par ligne (le 2e sous le premier), déjà échappés. */
const telsVendeur = (v) => [v?.telephone, v?.telephone2].map((x) => String(x || "").trim()).filter(Boolean).map(esc).join("<br/>");

/** Ticket de caisse (58 / 80 mm, PC ou RawBT) : selon le réglage du poste — voir imprimanteTicket.js */
export { imprimerTicketPoste as imprimerTicket } from "./imprimanteTicket";

/** Style A4 commun : documents de vente ET documents d'achat (même présentation). */
const STYLE_A4 = `<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 11.5px; color: #111; margin: 0; }
  .head { display: flex; justify-content: space-between; gap: 20px; margin-bottom: 18px; }
  .vendeur b { font-size: 15px; }
  .titre { text-align: right; }
  .titre h1 { margin: 0 0 6px; font-size: 22px; letter-spacing: 1px; }
  .box { border: 1px solid #999; border-radius: 4px; padding: 8px 10px; }
  .client { width: 48%; margin-left: auto; margin-bottom: 16px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #bbb; padding: 5px 6px; vertical-align: top; }
  th { background: #f1f1f1; font-weight: bold; text-align: left; }
  .r { text-align: right; white-space: nowrap; }
  .bas { display: flex; justify-content: space-between; gap: 16px; margin-top: 14px; align-items: flex-start; }
  .tva { width: 45%; }
  .tot { width: 42%; }
  .tot td:first-child { font-weight: bold; }
  .net td { font-size: 14px; font-weight: bold; background: #f1f1f1; }
  .lettres { margin-top: 14px; font-style: italic; }
  .pay { margin-top: 10px; }
  .sign { display: flex; justify-content: space-between; margin-top: 36px; }
  .sign div { width: 40%; text-align: center; border-top: 1px dashed #999; padding-top: 6px; }
  .pied { margin-top: 28px; border-top: 1px solid #ccc; padding-top: 6px; font-size: 10px; color: #444; text-align: center; }
  .wm { position: fixed; top: 40%; left: 0; right: 0; text-align: center; font-size: 90px; color: rgba(200,0,0,.12); transform: rotate(-25deg); z-index: -1; }
</style>`;

export const imprimerDocument = (doc, params = {}) => {
  const v = doc.statut === "brouillon" || !doc.vendeurSnapshot?.raisonSociale
    ? { ...(params.commerce || {}), raisonSociale: params.commerce?.raisonSociale || "" }
    : doc.vendeurSnapshot;
  const c = doc.statut === "brouillon" || !doc.clientSnapshot?.nom ? (doc.client || {}) : doc.clientSnapshot;
  const t = typeDocDe(doc);
  const ttc = doc.prixSaisis === "TTC";

  const lignes = (doc.lignes || []).map((l) => {
    const x = calcLigne(l, doc.prixSaisis);
    return `<tr>
      <td>${esc(l.code)}</td>
      <td>${esc(l.designation)}</td>
      <td class="r">${esc(l.quantite)}</td>
      <td class="r">${m3(l.prixUnitaire)}</td>
      <td class="r">${esc(remiseLabel(l))}</td>
      <td class="r">${esc(l.tauxTVA)} %</td>
      <td class="r">${m3(x.ht)}</td>
      <td class="r">${m3(x.ttc)}</td>
    </tr>`;
  }).join("");

  const tva = (doc.tvaParTaux || []).map((x) =>
    `<tr><td>${esc(x.taux)} %</td><td class="r">${m3(x.base)}</td><td class="r">${m3(x.montant)}</td></tr>`).join("");

  const regl = ["FACTURE", "TICKET"].includes(doc.type) && doc.paiement
    ? `<div class="pay">Réglé : <b>${m3(doc.paiement.regle)}</b> TND · Reste à payer : <b>${m3(doc.paiement.reste)}</b> TND
       ${(doc.reglements || []).filter((r) => r.statut === "valide").map((r) => `<br/>${d(r.date)} — ${esc(r.numero)} (${esc(modeLabel(r.mode))}${r.reference ? ` ${esc(r.reference)}` : ""}) : ${m3(r.montantFacture)} TND`).join("")}</div>`
    : "";

  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"/>
<title>${esc(t.titre)} ${esc(doc.numero || "BROUILLON")}</title>
${STYLE_A4}</head><body>
${doc.statut === "brouillon" ? '<div class="wm">BROUILLON</div>' : ""}
${doc.statut === "annule" ? '<div class="wm">ANNULÉ</div>' : ""}
<div class="head">
  <div class="vendeur">
    <b>${esc(v.raisonSociale || v.boutique || "")}</b><br/>
    ${v.adresse ? `${esc(v.adresse)}<br/>` : ""}
    ${telsVendeur(v) ? `${telsVendeur(v)}<br/>` : ""}
    ${v.email ? `${esc(v.email)}<br/>` : ""}
    ${v.matriculeFiscal ? `MF : ${esc(v.matriculeFiscal)}<br/>` : ""}
    ${v.registreCommerce ? `RC : ${esc(v.registreCommerce)}` : ""}
  </div>
  <div class="titre">
    <h1>${esc(t.titre)}</h1>
    <div>N° <b>${esc(doc.numero || "—")}</b></div>
    <div>Date : ${d(doc.date)}</div>
    ${doc.type === "DEVIS" && doc.dateValidite ? `<div>Valable jusqu'au : ${d(doc.dateValidite)}</div>` : ""}
    ${doc.type === "FACTURE" && doc.dateEcheance ? `<div>Échéance : ${d(doc.dateEcheance)}</div>` : ""}
    ${doc.factureOrigine?.numero ? `<div>Sur facture : ${esc(doc.factureOrigine.numero)}</div>` : ""}
    ${doc.type === "FACTURE_TICKETS" && doc.periodeVente?.du ? `<div>Ventes du ${d(doc.periodeVente.du)}${d(doc.periodeVente.au) !== d(doc.periodeVente.du) ? ` au ${d(doc.periodeVente.au)}` : ""}</div>` : ""}
  </div>
</div>
<div class="box client">
  <b>Client :</b> ${esc(c.nom)}${c.code ? ` (${esc(c.code)})` : ""}<br/>
  ${c.adresse ? `${esc(c.adresse)}<br/>` : ""}
  ${c.phone ? `Tél : ${esc(c.phone)}<br/>` : ""}
  ${c.matriculeFiscal ? `MF : ${esc(c.matriculeFiscal)}` : ""}
</div>
<table>
  <thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Qté</th><th class="r">PU ${ttc ? "TTC" : "HT"}</th><th class="r">Remise</th><th class="r">TVA</th><th class="r">Total HT</th><th class="r">Total TTC</th></tr></thead>
  <tbody>${lignes}</tbody>
</table>
<div class="bas">
  <table class="tva"><thead><tr><th>Taux TVA</th><th class="r">Base HT</th><th class="r">Montant TVA</th></tr></thead><tbody>${tva}</tbody></table>
  <table class="tot">
    ${Number(doc.remiseGlobaleMontant) > 0 ? `<tr><td>Total avant remise ${doc.prixSaisis === "TTC" ? "TTC" : "HT"}</td><td class="r">${m3(doc.totalAvantRemise)}</td></tr>
    <tr><td>Remise globale${doc.remiseGlobaleType === "pct" ? ` (${esc(doc.remiseGlobaleValeur)} %)` : ""}</td><td class="r">− ${m3(doc.remiseGlobaleMontant)}</td></tr>` : ""}
    <tr><td>Total HT</td><td class="r">${m3(doc.totalHT)}</td></tr>
    <tr><td>Total TVA</td><td class="r">${m3(doc.totalTVA)}</td></tr>
    ${doc.type === "FACTURE" && Number(doc.timbreFiscal) ? `<tr><td>Timbre fiscal</td><td class="r">${m3(doc.timbreFiscal)}</td></tr>` : ""}
    <tr class="net"><td>${doc.type === "AVOIR" ? "Total avoir TTC" : "Net à payer TTC"}</td><td class="r">${m3(doc.netAPayer)} TND</td></tr>
  </table>
</div>
${doc.type === "FACTURE_TICKETS" ? `<div class="pay">Tickets repris : ${esc((doc.tickets || []).map((x) => x.numero || "").filter(Boolean).join(", "))} — montant déjà réglé lors de la vente.</div>` : ""}
<div class="lettres">Arrêté${["FACTURE", "FACTURE_TICKETS"].includes(doc.type) ? "e la présente facture" : doc.type === "AVOIR" ? (doc.nature === "retour" ? " le présent bon de retour" : " le présent avoir") : doc.type === "DEVIS" ? " le présent devis" : doc.type === "TICKET" ? " le présent ticket" : " le présent bon"} à la somme de : <b>${esc(montantEnLettres(doc.netAPayer))}</b>.</div>
${regl}
${doc.modePaiement ? `<div class="pay">Mode de paiement : <b>${esc(modeLabel(doc.modePaiement))}</b>${doc.modePaiement === "TRAITE" && doc.dateEcheance ? ` — échéance ${d(doc.dateEcheance)}` : ""}</div>` : ""}
${doc.conditionsPaiement ? `<div class="pay">Conditions : ${esc(doc.conditionsPaiement)}</div>` : ""}
${doc.observation ? `<div class="pay">${esc(doc.observation)}</div>` : ""}
${v.rib && doc.type === "FACTURE" ? `<div class="pay">RIB : ${esc(v.rib)}</div>` : ""}
<div class="sign"><div>Cachet et signature</div><div>${doc.type === "BL" ? "Reçu par le client" : doc.type === "DEVIS" ? "Bon pour accord (client)" : "Client"}</div></div>
${v.piedPage ? `<div class="pied">${esc(v.piedPage)}</div>` : ""}
<script>window.onload = function () { window.print(); };</script>
</body></html>`;

  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
};

// ============================================================
// ✅ Documents d'achat (facture d'achat, bon de commande, bon de livraison fournisseur)
//    imprimés avec EXACTEMENT la même mise en page que les documents de vente :
//    en-tête de la boutique, cadre « Fournisseur » (à la place du client), lignes,
//    récapitulatif TVA, totaux, montant en lettres, mode de paiement, signatures.
// ============================================================
const MODES_ACHAT = { ESPECES: "Espèces", CHEQUE: "Chèque", TRAITE: "Traite", VIREMENT: "Virement", CARTE: "Carte" };
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;

/** doc = { titre, numero, statut (brouillon|annule…), date, infos: [[libellé, valeur]], fournisseur,
 *  lignes: [{ code, designation, quantite, pu, remise, tauxTVA, ht, tva, ttc }], baseTTC,
 *  remiseGlobale, ht, tva, timbre, net, lettres, mode, conditions, observation, signature } */
const imprimerAchatA4 = (doc, params = {}) => {
  const v = params.commerce || {};
  const f = doc.fournisseur || {};
  const lignes = doc.lignes.map((l) => `<tr>
      <td>${esc(l.code || "")}</td>
      <td>${esc(l.designation)}</td>
      <td class="r">${esc(l.quantite)}</td>
      <td class="r">${m3(l.pu)}</td>
      <td class="r">${Number(l.remise) ? m3(l.remise) : ""}</td>
      <td class="r">${esc(l.tauxTVA ?? 0)} %</td>
      <td class="r">${m3(l.ht)}</td>
      <td class="r">${m3(l.ttc)}</td>
    </tr>`).join("");
  const parTaux = new Map();
  doc.lignes.forEach((l) => {
    const t = Number(l.tauxTVA) || 0;
    const p = parTaux.get(t) || { base: 0, montant: 0 };
    p.base += Number(l.ht || 0); p.montant += Number(l.tva || 0);
    parTaux.set(t, p);
  });
  const tva = [...parTaux.entries()].sort((a, b) => a[0] - b[0])
    .map(([t, p]) => `<tr><td>${esc(t)} %</td><td class="r">${m3(p.base)}</td><td class="r">${m3(p.montant)}</td></tr>`).join("");
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"/>
<title>${esc(doc.titre)} ${esc(doc.numero || "BROUILLON")}</title>
${STYLE_A4}</head><body>
${doc.statut === "brouillon" ? '<div class="wm">BROUILLON</div>' : ""}
${["annule", "annulee"].includes(doc.statut) ? '<div class="wm">ANNULÉ</div>' : ""}
<div class="head">
  <div class="vendeur">
    <b>${esc(v.raisonSociale || "")}</b><br/>
    ${v.adresse ? `${esc(v.adresse)}<br/>` : ""}
    ${telsVendeur(v) ? `${telsVendeur(v)}<br/>` : ""}
    ${v.email ? `${esc(v.email)}<br/>` : ""}
    ${v.matriculeFiscal ? `MF : ${esc(v.matriculeFiscal)}<br/>` : ""}
    ${v.registreCommerce ? `RC : ${esc(v.registreCommerce)}` : ""}
  </div>
  <div class="titre">
    <h1>${esc(doc.titre)}</h1>
    <div>N° <b>${esc(doc.numero || "—")}</b></div>
    <div>Date : ${d(doc.date)}</div>
    ${(doc.infos || []).filter(([, x]) => x).map(([k, x]) => `<div>${esc(k)} : ${esc(x)}</div>`).join("")}
  </div>
</div>
<div class="box client">
  <b>Fournisseur :</b> ${esc(f.nom || "—")}<br/>
  ${f.adresse ? `${esc(f.adresse)}<br/>` : ""}
  ${f.telephone ? `Tél : ${esc(f.telephone)}<br/>` : ""}
  ${f.matriculeFiscal ? `MF : ${esc(f.matriculeFiscal)}` : ""}
</div>
<table>
  <thead><tr><th>Réf.</th><th>Désignation</th><th class="r">Qté</th><th class="r">PU ${doc.baseTTC ? "TTC" : "HT"}</th><th class="r">Remise</th><th class="r">TVA</th><th class="r">Total HT</th><th class="r">Total TTC</th></tr></thead>
  <tbody>${lignes}</tbody>
</table>
<div class="bas">
  <table class="tva"><thead><tr><th>Taux TVA</th><th class="r">Base HT</th><th class="r">Montant TVA</th></tr></thead><tbody>${tva}</tbody></table>
  <table class="tot">
    ${Number(doc.remiseGlobale) > 0 ? `<tr><td>Remise globale</td><td class="r">− ${m3(doc.remiseGlobale)}</td></tr>` : ""}
    <tr><td>Total HT</td><td class="r">${m3(doc.ht)}</td></tr>
    <tr><td>Total TVA</td><td class="r">${m3(doc.tva)}</td></tr>
    ${Number(doc.timbre) ? `<tr><td>Timbre fiscal</td><td class="r">${m3(doc.timbre)}</td></tr>` : ""}
    <tr class="net"><td>${esc(doc.libelleNet || "Net à payer TTC")}</td><td class="r">${m3(doc.net)} TND</td></tr>
  </table>
</div>
<div class="lettres">${esc(doc.lettres)} à la somme de : <b>${esc(montantEnLettres(doc.net))}</b>.</div>
${doc.mode ? `<div class="pay">Mode de paiement : <b>${esc(doc.mode)}</b></div>` : ""}
${doc.conditions ? `<div class="pay">Conditions : ${esc(doc.conditions)}</div>` : ""}
${doc.observation ? `<div class="pay">${esc(doc.observation)}</div>` : ""}
<div class="sign"><div>Cachet et signature</div><div>${esc(doc.signature || "Fournisseur")}</div></div>
${v.piedPage ? `<div class="pied">${esc(v.piedPage)}</div>` : ""}
<script>window.onload = function () { window.print(); };</script>
</body></html>`;
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
};

/** Lignes simples (prix HT, sans remise) : bon de commande, bon de livraison. */
const lignesHT = (lignes) => (lignes || []).map((l) => {
  const ht = r3(Number(l.prixUnitaire) * Number(l.quantite));
  const tv = r3((ht * (Number(l.tauxTVA) || 0)) / 100);
  return { designation: l.designation, quantite: l.quantite, pu: l.prixUnitaire, remise: 0, tauxTVA: l.tauxTVA, ht, tva: tv, ttc: r3(ht + tv) };
});
const totauxHT = (lignes) => {
  const ht = r3(lignes.reduce((s, l) => s + l.ht, 0));
  const tv = r3(lignes.reduce((s, l) => s + l.tva, 0));
  return { ht, tva: tv, net: r3(ht + tv) };
};

/** Facture d'achat (dépense ACHAT : lignes et totaux calculés par le serveur). */
export const imprimerFactureAchat = (dep, params = {}) => {
  const baseTTC = dep.prixSaisis === "TTC";
  const lignes = (dep.lignes || []).map((l) => {
    const t = Number(l.tauxTVA) || 0;
    const saisi = l.prixSaisis || dep.prixSaisis;
    const pu = saisi === (baseTTC ? "TTC" : "HT") ? Number(l.prixUnitaire)
      : baseTTC ? r3(Number(l.prixUnitaire) * (1 + t / 100)) : r3(Number(l.prixUnitaire) / (1 + t / 100));
    return { designation: l.designation, quantite: l.quantite, pu, remise: l.remise, tauxTVA: t, ht: l.montantHT, tva: l.montantTVA, ttc: l.montant };
  });
  return imprimerAchatA4({
    titre: "FACTURE D'ACHAT", numero: dep.numero, statut: dep.statut === "validee" ? "valide" : dep.statut, date: dep.dateDepense,
    infos: [["N° facture fournisseur", dep.factureNumero], ["Échéance", dep.dateEcheance ? d(dep.dateEcheance) : ""]],
    fournisseur: dep.fournisseurRef?.nom ? dep.fournisseurRef : { nom: dep.fournisseur },
    lignes, baseTTC, remiseGlobale: dep.remiseGlobaleMontant, ht: dep.montantHT, tva: dep.montantTVA, timbre: dep.timbreFiscal, net: dep.montant,
    lettres: "Arrêtée la présente facture d'achat",
    mode: dep.paiementDiffere ? "À crédit (à payer au fournisseur)" : MODES_ACHAT[dep.modePaiement] || dep.modePaiement,
    conditions: dep.conditionsPaiement, observation: dep.observation, signature: "Fournisseur",
  }, params);
};

/** Bon de commande fournisseur. */
export const imprimerBonCommandeFournisseur = (cmd, params = {}) => {
  const lignes = lignesHT(cmd.lignes);
  return imprimerAchatA4({
    titre: "BON DE COMMANDE", numero: cmd.numero, statut: cmd.statut === "annulee" ? "annule" : cmd.statut, date: cmd.date,
    infos: [["Livraison souhaitée", cmd.dateLivraisonPrevue ? d(cmd.dateLivraisonPrevue) : ""]],
    fournisseur: cmd.fournisseurRef?.nom ? cmd.fournisseurRef : { nom: cmd.fournisseur },
    lignes, ...totauxHT(lignes), libelleNet: "Total TTC",
    lettres: "Arrêté le présent bon de commande", observation: cmd.observation, signature: "Fournisseur",
  }, params);
};

/** Bon de livraison fournisseur (réception). */
export const imprimerBonLivraisonFournisseur = (rec, params = {}) => {
  const lignes = lignesHT(rec.lignes);
  return imprimerAchatA4({
    titre: "BON DE LIVRAISON FOURNISSEUR", numero: rec.numero, statut: rec.statut === "annule" ? "annule" : "valide", date: rec.date,
    infos: [["N° bon de livraison fournisseur", rec.referenceFournisseur], ["Bon de commande", rec.commande?.numero || ""], ["Facture", rec.facture?.numero || ""]],
    fournisseur: rec.fournisseurRef?.nom ? rec.fournisseurRef : { nom: rec.fournisseur },
    lignes, ...totauxHT(lignes), libelleNet: "Total TTC",
    lettres: "Arrêté le présent bon de livraison", observation: rec.observation, signature: "Livré par (fournisseur)",
  }, params);
};
