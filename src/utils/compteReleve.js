// ============================================================
// ✅ Cahier V1.9 §7 / §9 / §15 — outils communs des comptes client et fournisseur :
//   montants, période du relevé (solde antérieur, final, actuel), relevé imprimable / PDF.
// ============================================================
export const dt = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }));
export const jour = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");
export const heure = (d) => (d ? new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "");
export const somme = (rows, k) => rows.reduce((s, r) => s + Math.round((Number(r[k]) || 0) * 1000), 0) / 1000;
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

/** Lignes d'un relevé entre du et au (AAAA-MM-JJ), avec les soldes antérieur, final et actuel. */
export const periodeReleve = (tout, du, au) => {
  const debut = du ? new Date(`${du}T00:00:00`) : null;
  const fin = au ? new Date(`${au}T23:59:59.999`) : null;
  const zero = { libre: 0, titres: 0, creance: 0 };
  const avant = debut ? tout.filter((e) => new Date(e.date) < debut) : [];
  const rows = tout.filter((e) => (!debut || new Date(e.date) >= debut) && (!fin || new Date(e.date) <= fin));
  const anterieur = avant[avant.length - 1] || zero;
  return { rows, anterieur, final: rows[rows.length - 1] || anterieur, actuel: tout[tout.length - 1] || zero };
};

/**
 * Relevé imprimable (ou « Enregistrer en PDF ») : seulement les opérations du tiers.
 * { titre, tiers: { nom, code, phone }, cases: [[libellé, valeur]], p, du, au, echeances, portee, colTitres, colTotal }
 */
export const imprimerReleve = ({ titre, tiers, cases = [], p, du, au, echeances, portee, colTitres = "Titres", colTotal = "Total" }) => {
  const w = window.open("", "_blank");
  if (!w) return;
  const solde = (l, s) => `<tr class="s"><td colspan="3">${esc(l)}</td><td class="r">${dt(s.libre)}</td><td class="r">${dt(s.titres)}</td><td class="r">${dt(s.creance)}</td></tr>`;
  const lignes = p.rows.map((e) => `<tr><td>${jour(e.date)}</td><td>${esc(e.operation)}</td><td>${esc(e.boutique)}</td><td class="r">${dt(e.libre)}</td><td class="r">${dt(e.titres)}</td><td class="r">${dt(e.creance)}</td></tr>`).join("");
  const ech = (echeances || []).map((e) => `<tr><td>${e.date ? jour(e.date) : "Sans échéance"}</td><td>${esc(e.type)}</td><td>${esc(e.numero)}</td><td>${esc((e.documents || []).join(", "))}</td><td class="r">${dt(e.montant)}</td><td>${esc(e.statut)}</td></tr>`).join("");
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>${esc(titre)} ${esc(tiers?.nom || "")}</title>
<style>@page{size:A4;margin:12mm}body{font-family:Arial,sans-serif;font-size:11px}table{width:100%;border-collapse:collapse;margin-bottom:12px}th,td{border:1px solid #bbb;padding:4px 5px}th{background:#f1f1f1;text-align:left}.r{text-align:right;white-space:nowrap}.s td{font-weight:bold;background:#fafafa}.k{display:flex;gap:18px;flex-wrap:wrap;margin:8px 0 12px}.k b{font-size:13px}</style></head><body>
<h2 style="margin:0 0 4px">${esc(titre)}</h2>
<p style="margin:0 0 6px"><b>${esc(tiers?.nom || "")}</b>${tiers?.code ? ` (${esc(tiers.code)})` : ""}${tiers?.phone ? ` · ${esc(tiers.phone)}` : ""}<br/>Période : ${du ? jour(du) : "début"} → ${au ? jour(au) : "aujourd'hui"}${portee ? ` · ${esc(portee)}` : ""} · édité le ${new Date().toLocaleDateString("fr-FR")}</p>
<div class="k">${cases.map(([l, v]) => `<span>${esc(l)}<br/><b>${dt(v)}</b></span>`).join("")}</div>
<table><thead><tr><th>Date</th><th>Opération</th><th>Boutique</th><th class="r">Crédit libre</th><th class="r">${esc(colTitres)}</th><th class="r">${esc(colTotal)}</th></tr></thead><tbody>
${du ? solde("Solde antérieur", p.anterieur) : ""}${lignes}${solde(du || au ? "Solde final de la période" : "Solde final", p.final)}${du || au ? solde("Solde actuel", p.actuel) : ""}</tbody></table>
${ech ? `<h3 style="margin:6px 0">Échéances</h3><table><thead><tr><th>Échéance</th><th>Type</th><th>N°</th><th>Documents</th><th class="r">Montant</th><th>Statut</th></tr></thead><tbody>${ech}</tbody></table>` : ""}
<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
};
