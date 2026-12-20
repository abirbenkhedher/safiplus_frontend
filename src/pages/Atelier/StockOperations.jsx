import { useEffect, useState } from "react";
import { FaExchangeAlt, FaClipboardCheck, FaWarehouse, FaSave, FaTrash, FaPrint } from "react-icons/fa";
import { transfertStock, inventaireStock, getParametresAtelier, getArticlesTransfert } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { peutVoirCouts } from "../../utils/droitsCouts";
import { ArticleSelect } from "../../components/atelier/pickers";
import { useArticles } from "../../hooks/useAtelierRefs";
import { Page, PageHeader, Card, Alert, Table, Field } from "../../components/atelier/ui";
import { tnd, errMsg, articleLabel } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import { ScanButton } from "../../components/common/ScanCode";
import HistoriqueStock from "../../components/atelier/HistoriqueStock";
/** Stock détaillé : transferts entre boutiques et inventaire. */
const StockOperations = () => {
  const { boutiques, activeBoutique, hasPermission } = useAuth();
  const voitCouts = peutVoirCouts(hasPermission); // ✅ §3.1
  const [version, setVersion] = useState(0);
  const articles = useArticles(undefined, version);
  // ✅ Appareils d'occasion : non transférables (leur fiche ne suit pas)
  const transferables = articles.filter((a) => a.usage !== "occasion");
  const [envoi, setEnvoi] = useState(false);
  const [params, setParams] = useState(null);
  // ✅ Bon de transfert : « De » et « Vers » au choix (envoyer OU récupérer), plusieurs articles
  const [tr, setTr] = useState(() => ({
    // Vue « toutes les boutiques » : pas de boutique « De » par défaut
    boutiqueSource: (boutiques || []).some((b) => b._id === activeBoutique) ? activeBoutique : "", boutiqueDestination: "", motif: "",
  }));
  const [lignes, setLignes] = useState([]); // [{ stockId, quantite, article }]
  const [articlesAutre, setArticlesAutre] = useState([]); // articles d'une AUTRE boutique « De »
  const [dernierBon, setDernierBon] = useState(null);
  const [counts, setCounts] = useState({});
  const [msg, setMsg] = useState(null);

  useEffect(() => { getParametresAtelier().then((r) => setParams(r.data.data)).catch((e) => setMsg({ text: errMsg(e) })); }, []);
  const detaille = params?.modeStock === "detaille";
  const mesBoutiques = boutiques || [];
  const autres = mesBoutiques.filter((b) => b._id !== activeBoutique);
  const nomBoutique = (id) => mesBoutiques.find((b) => b._id === id)?.nom || "";
  const sourceCourante = !tr.boutiqueSource || tr.boutiqueSource === activeBoutique;

  // Articles de la boutique « De » : la boutique actuelle, ou une autre boutique accessible
  useEffect(() => {
    if (sourceCourante) return undefined;
    let vivant = true;
    getArticlesTransfert(tr.boutiqueSource)
      .then((r) => vivant && setArticlesAutre(r.data.data || []))
      .catch((e) => { if (vivant) { setArticlesAutre([]); setMsg({ text: errMsg(e) }); } });
    return () => { vivant = false; };
  }, [tr.boutiqueSource, sourceCourante, version]);
  const articlesSource = sourceCourante ? transferables : articlesAutre;

  const changerSource = (b) => {
    setLignes([]); // les articles appartiennent à la boutique « De »
    setTr((t) => ({ ...t, boutiqueSource: b, boutiqueDestination: t.boutiqueDestination === b ? "" : t.boutiqueDestination }));
  };
  const inverser = () => {
    if (!tr.boutiqueDestination) return;
    setLignes([]);
    setTr((t) => ({ ...t, boutiqueSource: t.boutiqueDestination, boutiqueDestination: t.boutiqueSource }));
  };
  const ajouterArticle = (id) => {
    if (!id) return;
    const a = articlesSource.find((x) => x._id === id);
    if (!a) return;
    setLignes((l) => (l.some((x) => x.stockId === id)
      ? l.map((x) => (x.stockId === id ? { ...x, quantite: Number(x.quantite || 0) + 1 } : x))
      : [...l, { stockId: id, quantite: 1, article: a }]));
  };
  const totalUnites = lignes.reduce((t, l) => t + (Number(l.quantite) || 0), 0);

  const transfert = async (e) => {
    e.preventDefault();
    if (!tr.boutiqueSource || !tr.boutiqueDestination) { setMsg({ text: "Choisissez la boutique de départ (De) et d'arrivée (Vers)" }); return; }
    if (!lignes.length) { setMsg({ text: "Ajoutez au moins un article (nom, ou code écrit / scanné)" }); return; }
    const trop = lignes.find((l) => !(Number(l.quantite) >= 1) || Number(l.quantite) > Number(l.article?.quantite || 0));
    if (trop) { setMsg({ text: `Quantité invalide pour « ${articleLabel(trop.article)} » (disponible : ${trop.article?.quantite ?? 0})` }); return; }
    if (!(await confirmer({
      title: "Bon de transfert",
      message: `Transférer ${totalUnites} unité(s) (${lignes.length} article(s)) de « ${nomBoutique(tr.boutiqueSource)} » vers « ${nomBoutique(tr.boutiqueDestination)} » ?`,
      confirmText: "Transférer",
    }))) return;
    if (envoi) return; // ✅ pas de double transfert sur double clic
    setEnvoi(true);
    try {
      const r = await transfertStock({ ...tr, lignes: lignes.map((l) => ({ stockId: l.stockId, quantite: Number(l.quantite) })) });
      setMsg({ type: "success", text: r.data.message });
      setDernierBon({ ...r.data.data, motif: tr.motif, date: new Date() });
      setLignes([]);
      setTr((t) => ({ ...t, motif: "" }));
      setVersion((v) => v + 1); // quantités et historique à jour
    } catch (err) { setMsg({ text: errMsg(err) }); }
    finally { setEnvoi(false); }
  };

  // Impression du bon (à joindre à la marchandise)
  const imprimerBon = (b) => {
    const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(b.numero)}</title>
<style>body{font-family:Arial,sans-serif;font-size:12px;margin:24px}h1{font-size:18px;margin:0 0 6px}table{width:100%;border-collapse:collapse;margin-top:12px}
th,td{border:1px solid #ccc;padding:6px}th{background:#f3f3f3;text-align:left}.r{text-align:right}.sig{display:flex;justify-content:space-between;margin-top:40px}
.sig div{width:45%;border-top:1px solid #999;padding-top:6px;text-align:center}</style></head><body>
<h1>BON DE TRANSFERT ${esc(b.numero)}</h1>
<div>Date : ${esc(new Date(b.date).toLocaleString("fr-FR"))}</div>
<div>De : <b>${esc(b.de?.nom)}</b> → Vers : <b>${esc(b.vers?.nom)}</b></div>
${b.motif ? `<div>Motif : ${esc(b.motif)}</div>` : ""}
<table><tr><th>#</th><th>Référence</th><th>Article</th><th class="r">Quantité</th></tr>
${(b.lignes || []).map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.reference)}</td><td>${esc(l.nom)}</td><td class="r">${l.quantite}</td></tr>`).join("")}
<tr><td colspan="3"><b>Total</b></td><td class="r"><b>${(b.lignes || []).reduce((t, l) => t + l.quantite, 0)}</b></td></tr></table>
<div class="sig"><div>Remis par (${esc(b.de?.nom)})</div><div>Reçu par (${esc(b.vers?.nom)})</div></div>
<script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  };

  // ✅ Inventaire au scan : chaque code lu (douchette, caméra ou écrit + Entrée) compte +1
  const [codeInv, setCodeInv] = useState("");
  const compterCode = (code) => {
    const c = String(code || "").trim().toLowerCase();
    if (!c) return;
    const a = articles.find((x) => x.code && x.code.toLowerCase() === c);
    setCodeInv("");
    if (!a) { setMsg({ text: `Aucun article pour le code ${code}` }); return; }
    setCounts((m) => ({ ...m, [a._id]: String((Number(m[a._id]) || 0) + 1) }));
    setMsg({ type: "success", text: `${articleLabel(a)} : ${(Number(counts[a._id]) || 0) + 1} compté(s)` });
  };

  const nbSaisis = Object.values(counts).filter((v) => v !== "").length;
  const inventaire = async () => {
    const lignes = Object.entries(counts).filter(([, v]) => v !== "").map(([stockId, v]) => ({ stockId, quantiteComptee: Number(v) }));
    if (!lignes.length) { setMsg({ text: "Saisissez au moins une quantité comptée" }); return; }
    if (!(await confirmer({ title: "Inventaire", message: `Enregistrer l'inventaire de ${lignes.length} article(s) ? Les écarts seront ajustés et tracés.`, confirmText: "Enregistrer" }))) return;
    try {
      const r = await inventaireStock({ lignes, motif: "Inventaire" });
      setCounts({});
      setVersion((v) => v + 1); // quantités et historique à jour
      const n = r.data.data.ecarts.filter((x) => x.ecart).length;
      setMsg({ type: "success", text: `Inventaire enregistré — ${n} écart(s), valeur ${tnd(r.data.data.valeurEcarts)}` });
    } catch (err) { setMsg({ text: errMsg(err) }); }
  };

  return (
    <Page>
      <PageHeader icon={<FaWarehouse />} title="Transferts et inventaire" subtitle="Opérations du stock détaillé, tracées et valorisées au coût courant" />
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      {params && !detaille && <Alert type="warning" msg={`Mode de stock de la boutique : « ${params.modeStock} ». Ces opérations nécessitent le mode détaillé (Paramètres de l'atelier).`} />}

      <Card title="Bon de transfert entre boutiques" icon={<FaExchangeAlt />} style={{ marginBottom: 16 }}
        actions={dernierBon && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => imprimerBon(dernierBon)}><FaPrint /> Imprimer {dernierBon.numero}</button>}>
        {autres.length === 0 ? (
          <p className="at-muted mb-0">Aucune autre boutique accessible : pour transférer, il faut avoir accès aux deux boutiques.</p>
        ) : (
          <form onSubmit={transfert}>
            <div className="row g-3 align-items-end">
              <Field label="De (le stock sort de)" col="col-12 col-md-5">
                <select required className="form-control-modern" value={tr.boutiqueSource} onChange={(e) => changerSource(e.target.value)}>
                  {!tr.boutiqueSource && <option value="">— Choisir —</option>}
                  {mesBoutiques.map((b) => <option key={b._id} value={b._id}>{b.nom}{b._id === activeBoutique ? " (ici)" : ""}</option>)}
                </select>
              </Field>
              <div className="col-12 col-md-2 d-flex justify-content-center">
                <button type="button" className="btn-modern btn-modern-outline w-100 justify-content-center" onClick={inverser}
                  disabled={!tr.boutiqueDestination} title="Inverser : récupérer le stock au lieu de l'envoyer" aria-label="Inverser De et Vers">
                  <FaExchangeAlt /> Inverser
                </button>
              </div>
              <Field label="Vers (le stock entre dans)" col="col-12 col-md-5">
                <select required className="form-control-modern" value={tr.boutiqueDestination} onChange={(e) => setTr({ ...tr, boutiqueDestination: e.target.value })}>
                  <option value="">— Choisir —</option>
                  {mesBoutiques.filter((b) => b._id !== tr.boutiqueSource).map((b) => <option key={b._id} value={b._id}>{b.nom}{b._id === activeBoutique ? " (ici)" : ""}</option>)}
                </select>
              </Field>
            </div>
            {!sourceCourante && (
              <div className="at-muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                ↩ Transfert inverse : vous récupérez du stock de « {nomBoutique(tr.boutiqueSource)} » (ses quantités sont affichées).
              </div>
            )}
            <div className="row g-3 align-items-end mt-1">
              <Field label={`Ajouter un article de « ${nomBoutique(tr.boutiqueSource)} » (chaque scan = +1)`} col="col-12 col-lg-7">
                <ArticleSelect articles={articlesSource} value="" onChange={ajouterArticle} />
              </Field>
              <Field label="Motif (facultatif)" col="col-12 col-lg-5">
                <input className="form-control-modern" value={tr.motif} maxLength={120} placeholder="Ex. réassort, marchandise reçue…" onChange={(e) => setTr({ ...tr, motif: e.target.value })} />
              </Field>
            </div>
            {lignes.length > 0 && (
              <div className="mt-3">
                <Table
                  pagination={false}
                  rows={lignes}
                  cols={[
                    { label: "Article", render: (l) => articleLabel(l.article) },
                    { label: `Disponible (${nomBoutique(tr.boutiqueSource)})`, right: true, render: (l) => l.article?.quantite ?? 0 },
                    { label: "Quantité", right: true, render: (l) => (
                      <input type="number" min="1" step="1" style={{ width: 90 }} className="form-control-modern" value={l.quantite}
                        onChange={(e) => setLignes((ls) => ls.map((x) => (x.stockId === l.stockId ? { ...x, quantite: e.target.value } : x)))} />
                    ) },
                    { label: "", id: "suppr", render: (l) => (
                      <button type="button" className="at-icon-btn danger" title="Retirer" aria-label="Retirer"
                        onClick={() => setLignes((ls) => ls.filter((x) => x.stockId !== l.stockId))}><FaTrash /></button>
                    ) },
                  ]}
                />
              </div>
            )}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
              <span className="at-muted">{lignes.length} article(s) · {totalUnites} unité(s)</span>
              <button className="btn-modern btn-modern-primary" disabled={(sourceCourante && !detaille) || envoi || !lignes.length || !tr.boutiqueDestination}>
                <FaExchangeAlt /> {envoi ? "Transfert…" : "Valider le transfert"}
              </button>
            </div>
          </form>
        )}
      </Card>

      <Card
        title="Inventaire"
        icon={<FaClipboardCheck />}
        actions={<button className="btn-modern btn-modern-primary" disabled={!detaille || !nbSaisis} onClick={inventaire}><FaSave /> Enregistrer ({nbSaisis})</button>}
      >
        <p className="at-muted">Saisissez la quantité comptée, ou scannez chaque pièce (+1 par scan) ; laissez vide les articles non inventoriés.</p>
        <div className="scan-group mb-3" style={{ maxWidth: 460 }}>
          <input className="form-control-modern" placeholder="Scanner ou écrire un code puis Entrée (+1)" value={codeInv} disabled={!detaille}
            onChange={(e) => setCodeInv(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); compterCode(codeInv); } }} />
          <ScanButton disabled={!detaille} onScan={compterCode} />
        </div>
        <Table
          rows={articles}
          empty="Aucun article en stock"
          cols={[
            { label: "Article", render: (a) => articleLabel(a) },
            { label: "Stock théorique", right: true, render: (a) => <b>{a.quantite}</b> },
            ...(!voitCouts ? [] : [{ label: "Prix d'achat moyen", right: true, render: (a) => (a.cmp === null || a.cmp === undefined ? "—" : <><b>{tnd(Number(a.cmp) * (1 + (Number(a.tauxTVA ?? 19) || 0) / 100))} TTC</b><div className="at-muted" style={{ fontSize: 11.5 }}>{tnd(a.cmp)} HT</div></>) }]),
            { label: "Quantité comptée", right: true, render: (a) => {
              const v = counts[a._id] ?? "";
              const ecart = v === "" ? null : Number(v) - a.quantite;
              return (
                <div className="d-flex gap-2 justify-content-end align-items-center">
                  {ecart !== null && ecart !== 0 && <span className={`badge-modern badge-modern-${ecart > 0 ? "success" : "danger"}`}>{ecart > 0 ? `+${ecart}` : ecart}</span>}
                  <input type="number" min="0" step="1" style={{ width: 100 }} className="form-control-modern" disabled={!detaille}
                    value={v} onChange={(e) => setCounts({ ...counts, [a._id]: e.target.value })} />
                </div>
              );
            } },
          ]}
        />
      </Card>

      {/* ✅ Historique des inventaires et des transferts */}
      <HistoriqueStock version={version} />
    </Page>
  );
};

export default StockOperations;
