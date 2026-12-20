import { useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaShoppingCart, FaSync } from "react-icons/fa";
import { getPropositionsAchat, creerCommandesProposition } from "../../api/atelier";
import { Alert, Kpi } from "../../components/atelier/ui";
import { tnd, dateFr, errMsg } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import Pagination from "../../components/common/Pagination";
import { usePagination } from "../../utils/pagination";

// ============================================================
// ✅ §2.3 lot 3 — « QUE COMMANDER ? » (proposition d'achat)
//   Besoin = ventes par jour × jours à couvrir − stock − déjà commandé.
//   À commander / Suffisant / Surstock / Dormant. On coche, on corrige, puis
//   « Créer les bons de commande » : un bon BROUILLON par fournisseur.
// ============================================================
const CLE = "safiteckPropositionAchat";
const lireReglages = () => {
  try { return { periode: 30, couvrir: 30, surstock: 90, dormant: 90, ...JSON.parse(localStorage.getItem(CLE) || "{}") }; } catch { return { periode: 30, couvrir: 30, surstock: 90, dormant: 90 }; }
};
const DECISIONS = {
  commander: ["danger", "À commander"], suffisant: ["success", "Suffisant"], surstock: ["warning", "Surstock"], dormant: ["gray", "Dormant"],
};
const nb = (v) => Number(v || 0).toLocaleString("fr-FR", { maximumFractionDigits: 2 });

const PropositionAchat = ({ fournisseurs = [], onCommandesCreees }) => {
  const [reglages, setReglages] = useState(lireReglages);
  const [data, setData] = useState(null);
  const [filtre, setFiltre] = useFiltreMemoire("proposition-achat:filtre", "commander");
  const [choix, setChoix] = useState({}); // id → { coche, quantite, fournisseurRef, prix }
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const charger = () => {
    try { localStorage.setItem(CLE, JSON.stringify(reglages)); } catch { /* facultatif */ }
    setBusy(true);
    getPropositionsAchat(reglages).then((r) => {
      const d = r.data.data;
      setData(d);
      setChoix(Object.fromEntries(d.lignes.filter((l) => l.decision === "commander").map((l) => [l._id, {
        coche: true, quantite: l.besoin, fournisseurRef: l.fournisseurRef || "", prix: l.prixAchatHT ?? "",
      }])));
    }).catch((e) => setMsg({ text: errMsg(e) })).finally(() => setBusy(false));
  };
  useEffect(() => { charger(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const lignes = useMemo(() => (data?.lignes || []).filter((l) => !filtre || l.decision === filtre), [data, filtre]);
  const pg = usePagination(lignes);
  const coches = Object.entries(choix).filter(([, c]) => c.coche && Number(c.quantite) > 0);
  const montant = coches.reduce((s, [, c]) => s + Number(c.quantite) * (Number(c.prix) || 0), 0);
  const majChoix = (id, patch) => setChoix((x) => ({ ...x, [id]: { ...x[id], ...patch } }));

  const creer = async () => {
    if (!coches.length) { setMsg({ text: "Cochez au moins un article avec une quantité" }); return; }
    const nbFour = new Set(coches.map(([, c]) => c.fournisseurRef || "")).size;
    const ok = await confirmer({
      title: "Créer les bons de commande",
      message: `${coches.length} article(s) → ${nbFour} bon(s) de commande fournisseur en brouillon (${tnd(montant)} HT estimés). Vous pourrez les vérifier avant de les envoyer.`,
      confirmText: "Créer",
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await creerCommandesProposition(coches.map(([stock, c]) => ({
        stock, quantite: Number(c.quantite), fournisseurRef: c.fournisseurRef || null, prixUnitaire: c.prix === "" ? undefined : Number(c.prix),
      })));
      setMsg({ type: "success", text: r.data.message });
      onCommandesCreees?.(r.data.data);
      charger();
    } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };

  const champ = (k, label, max = 365) => (
    <div>
      <label className="form-label">{label}</label>
      <input type="number" min="1" max={max} className="form-control-modern" style={{ width: 110 }} value={reglages[k]} onChange={(e) => setReglages({ ...reglages, [k]: e.target.value })} />
    </div>
  );

  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal", margin: 0 }}>
        Le logiciel calcule, pour chaque article : <b>ventes par jour × jours à couvrir − stock − déjà commandé</b>. C'est une proposition : vérifiez et corrigez avant de créer les commandes.
      </div>
      <div className="d-flex flex-wrap gap-3 align-items-end mb-3">
        <div>
          <label className="form-label">Ventes analysées</label>
          <select className="form-control-modern" value={reglages.periode} onChange={(e) => setReglages({ ...reglages, periode: e.target.value })}>
            {[[30, "30 derniers jours"], [60, "60 derniers jours"], [90, "90 derniers jours"], [180, "6 derniers mois"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {champ("couvrir", "Jours à couvrir")}
        {champ("surstock", "Surstock au-delà de (j)", 730)}
        {champ("dormant", "Dormant sans vente depuis (j)", 730)}
        <button type="button" className="btn-modern btn-modern-outline" disabled={busy} onClick={charger}><FaSync /> Calculer</button>
      </div>

      {data && (
        <>
          <div className="row g-3 mb-3">
            {Object.entries(DECISIONS).map(([k, [tone, label]]) => (
              <div key={k} className="col-6 col-lg-3" style={{ cursor: "pointer" }} onClick={() => setFiltre(k)}>
                <Kpi tone={tone} label={label} value={data.resume[k]}
                  hint={k === "commander" ? `≈ ${tnd(data.resume.montantEstime)} HT` : filtre === k ? "affiché" : "cliquer pour voir"} />
              </div>
            ))}
          </div>
          <div className="card-modern at-table-wrap">
            <table className="at-table">
              <thead>
                <tr>
                  {filtre === "commander" && <th style={{ width: 30 }} />}
                  <th>Article</th><th className="text-end">Vendus / jour</th><th className="text-end">Stock</th><th className="text-end">En commande</th>
                  <th className="text-end">Couverture</th><th>Décision</th>
                  {filtre === "commander" ? <><th className="text-end" style={{ width: 100 }}>Quantité</th><th>Fournisseur</th><th className="text-end" style={{ width: 110 }}>Prix HT</th></> : <th>Dernière vente</th>}
                </tr>
              </thead>
              <tbody>
                {lignes.length === 0 && <tr><td colSpan={10} className="at-muted text-center py-3">Aucun article dans cette case</td></tr>}
                {pg.visibles.map((l) => {
                  const c = choix[l._id];
                  const [tone, label] = DECISIONS[l.decision];
                  return (
                    <tr key={l._id}>
                      {filtre === "commander" && <td><input type="checkbox" checked={!!c?.coche} onChange={(e) => majChoix(l._id, { coche: e.target.checked })} /></td>}
                      <td>
                        <b>{l.nom}</b>
                        <div className="at-muted" style={{ fontSize: 11.5 }}>
                          {l.reference && <span style={{ fontFamily: "monospace" }}>{l.reference}</span>}{l.catalogue && <> · 📂 {l.catalogue}</>}
                        </div>
                      </td>
                      <td className="text-end" title={`${nb(l.vendus)} vendus${l.atelier ? ` + ${nb(l.atelier)} atelier` : ""} sur ${data.reglages.periode} j`}>{nb(l.parJour)}</td>
                      <td className="text-end">{nb(l.stock)}</td>
                      <td className="text-end">{l.enCommande ? nb(l.enCommande) : "—"}</td>
                      <td className="text-end">{l.couverture === null ? "—" : `${nb(l.couverture)} j`}</td>
                      <td><span className={`badge-modern badge-modern-${tone}`}>{label}</span></td>
                      {filtre === "commander" ? (
                        <>
                          <td><input type="number" min="0" step="1" className="form-control-modern" value={c?.quantite ?? ""} onChange={(e) => majChoix(l._id, { quantite: e.target.value })} /></td>
                          <td>
                            <select className="form-control-modern" value={c?.fournisseurRef || ""} onChange={(e) => majChoix(l._id, { fournisseurRef: e.target.value })}>
                              <option value="">— à choisir —</option>
                              {fournisseurs.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
                            </select>
                          </td>
                          <td><input type="number" min="0" step="0.001" className="form-control-modern" value={c?.prix ?? ""} onChange={(e) => majChoix(l._id, { prix: e.target.value })} /></td>
                        </>
                      ) : <td>{l.derniereVente ? dateFr(l.derniereVente) : <span className="at-muted">aucune</span>}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination pagination={pg} />
          </div>
          {filtre === "commander" && data.resume.commander > 0 && (
            <div className="d-flex justify-content-end align-items-center gap-3 mt-3">
              <span className="at-total">{coches.length} article(s) · {tnd(montant)} HT</span>
              <button type="button" className="btn-modern btn-modern-primary" disabled={busy || !coches.length} onClick={creer}><FaShoppingCart /> Créer les bons de commande</button>
            </div>
          )}
          {filtre === "surstock" && <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Surstock : ne pas racheter ; pensez à une promotion.</div>}
          {filtre === "dormant" && <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Dormant : aucune vente sur la durée choisie ; ne plus racheter, déstocker.</div>}
        </>
      )}
    </>
  );
};

export default PropositionAchat;
