import { useEffect, useState } from "react";
import { FaExchangeAlt, FaClipboardCheck, FaWarehouse, FaSave } from "react-icons/fa";
import { transfertStock, inventaireStock, getParametresAtelier } from "../../api/atelier";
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
  const [tr, setTr] = useState({ stockId: "", boutiqueDestination: "", quantite: 1, motif: "" });
  const [counts, setCounts] = useState({});
  const [msg, setMsg] = useState(null);

  useEffect(() => { getParametresAtelier().then((r) => setParams(r.data.data)).catch((e) => setMsg({ text: errMsg(e) })); }, []);
  const detaille = params?.modeStock === "detaille";
  const autres = (boutiques || []).filter((b) => b._id !== activeBoutique);

  const transfert = async (e) => {
    e.preventDefault();
    if (!tr.stockId) { setMsg({ text: "Choisissez l'article (nom, ou code écrit / scanné)" }); return; }
    if (envoi) return; // ✅ pas de double transfert sur double clic
    setEnvoi(true);
    try {
      const r = await transfertStock(tr);
      setMsg({ type: "success", text: `${r.data.message} (coût unitaire ${tnd(r.data.data.coutUnitaire)})` });
      setVersion((v) => v + 1); // quantités à jour
    } catch (err) { setMsg({ text: errMsg(err) }); }
    finally { setEnvoi(false); }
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

      <Card title="Transfert vers une autre boutique" icon={<FaExchangeAlt />} style={{ marginBottom: 16 }}>
        {autres.length === 0 ? (
          <p className="at-muted mb-0">Aucune autre boutique accessible.</p>
        ) : (
          <form className="row g-3 align-items-end" onSubmit={transfert}>
            <Field label="Article" col="col-12 col-lg-5"><ArticleSelect articles={transferables} value={tr.stockId} onChange={(v) => setTr({ ...tr, stockId: v })} /></Field>
            <Field label="Boutique de destination" col="col-12 col-md-6 col-lg-3">
              <select required className="form-control-modern" value={tr.boutiqueDestination} onChange={(e) => setTr({ ...tr, boutiqueDestination: e.target.value })}>
                <option value="">— Choisir —</option>
                {autres.map((b) => <option key={b._id} value={b._id}>{b.nom}</option>)}
              </select>
            </Field>
            <Field label="Quantité" col="col-6 col-md-3 col-lg-2"><input type="number" min="1" step="1" className="form-control-modern" value={tr.quantite} onChange={(e) => setTr({ ...tr, quantite: e.target.value })} /></Field>
            <div className="col-6 col-md-3 col-lg-2"><button className="btn-modern btn-modern-primary w-100 justify-content-center" disabled={!detaille || envoi}><FaExchangeAlt /> {envoi ? "Transfert…" : "Transférer"}</button></div>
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
