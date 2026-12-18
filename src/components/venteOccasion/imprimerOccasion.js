// ============================================================
// ✅ Bon de vente / réservation occasion (fenêtre d'impression du navigateur)
//    avec l'échéancier : à remettre et faire signer au client.
// ============================================================
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const m3 = (v) => Number(v || 0).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const d = (v) => (v ? new Date(v).toLocaleDateString("fr-FR") : "");
const MODES = { ESPECES: "Espèces", CARTE: "Carte", CHEQUE: "Chèque", VIREMENT: "Virement" };

export const imprimerVenteOccasion = (v, boutique = {}) => {
  const titre = v.statut === "reserve" ? "BON DE RÉSERVATION" : v.statut === "annule" ? "VENTE ANNULÉE" : "BON DE VENTE";
  const appareil = [v.objet?.nom, v.marque?.nom, v.modele?.nom].filter(Boolean).join(" ");
  const ech = (v.echeances || []).map((e, i) => `<tr>
      <td>${i + 1}</td><td>${d(e.date)}</td><td class="r">${m3(e.montant)}</td>
      <td class="r">${m3(e.montantPaye)}</td><td>${d(e.encaisseLe || e.payeeLe)}</td><td>${Number(e.montantPaye) >= Number(e.montant) ? "Payée" : ""}</td></tr>`).join("");
  const pai = (v.paiements || []).map((p) => `<tr>
      <td>${d(p.date)}</td><td>${p.type === "acompte" ? "Acompte" : p.type === "remboursement" ? "Remboursement" : "Tranche"}</td>
      <td>${esc(MODES[p.mode] || p.mode)}</td><td class="r">${m3(p.montant)}</td></tr>`).join("");

  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(v.numero)}</title>
<style>
  body { font-family: Arial, sans-serif; font-size: 12px; color: #111; margin: 24px; }
  h1 { font-size: 18px; margin: 0 0 4px; } h2 { font-size: 13px; margin: 18px 0 6px; }
  .entete { display: flex; justify-content: space-between; gap: 16px; border-bottom: 2px solid #111; padding-bottom: 10px; }
  .bloc { border: 1px solid #ccc; border-radius: 6px; padding: 8px 10px; margin-top: 10px; }
  table { width: 100%; border-collapse: collapse; } th, td { border: 1px solid #ccc; padding: 5px 6px; text-align: left; }
  th { background: #f3f3f3; } .r { text-align: right; }
  .totaux { margin-top: 10px; width: 260px; margin-left: auto; } .totaux td { border: none; padding: 3px 0; }
  .signatures { display: flex; justify-content: space-between; margin-top: 40px; } .signatures div { width: 45%; border-top: 1px solid #999; padding-top: 6px; text-align: center; }
  .note { font-size: 11px; color: #444; margin-top: 12px; }
</style></head><body>
  <div class="entete">
    <div><h1>${esc(boutique.nom || "")}</h1>${esc(boutique.adresse || "")}<br>${String(boutique.telephone || "").split("\n").filter(Boolean).map(esc).join("<br>")}</div>
    <div style="text-align:right"><h1>${titre}</h1>N° <b>${esc(v.numero)}</b><br>Date : ${d(v.createdAt)}</div>
  </div>
  <div class="bloc"><b>Client :</b> ${esc(v.client?.nom)} ${v.client?.phone ? `— Tél. ${esc(v.client.phone)}` : ""}</div>
  <div class="bloc">
    <b>Appareil :</b> ${esc(appareil)} (${esc(v.categorie?.nom)})<br>
    ${v.numeroSerie ? `<b>IMEI / N° de série :</b> ${esc(v.numeroSerie)}<br>` : ""}
    <b>État :</b> ${esc(v.etat)}${v.accessoires ? `<br><b>Accessoires :</b> ${esc(v.accessoires)}` : ""}
  </div>
  <table class="totaux">
    <tr><td>Prix de vente</td><td class="r"><b>${m3(v.prix)} TND</b></td></tr>
    <tr><td>Payé</td><td class="r">${m3(v.paye)} TND</td></tr>
    <tr><td>Reste à payer</td><td class="r"><b>${m3(v.reste)} TND</b></td></tr>
  </table>
  ${ech ? `<h2>Échéancier</h2><table><tr><th>#</th><th>Échéance</th><th class="r">Montant</th><th class="r">Payé</th><th>Payé le</th><th></th></tr>${ech}</table>` : ""}
  ${pai ? `<h2>Paiements reçus</h2><table><tr><th>Date</th><th>Type</th><th>Mode</th><th class="r">Montant</th></tr>${pai}</table>` : ""}
  ${v.statut === "reserve" ? `<p class="note">L'appareil reste en dépôt au magasin jusqu'au paiement complet. Il est remis au client une fois le reste réglé.</p>` : ""}
  ${v.statut === "annule" ? `<p class="note">Annulée le ${d(v.annulation?.date)} : ${esc(v.annulation?.motif)} — remboursé : ${m3(v.annulation?.rembourse)} TND</p>` : ""}
  <div class="signatures"><div>Signature du client</div><div>Cachet et signature du magasin</div></div>
  <script>window.onload = () => { window.print(); };</script>
</body></html>`;
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
};
