import { useEffect, useState } from "react";
import { FaStore, FaSearch, FaPlus } from "react-icons/fa";
import { getDisponibiliteBoutiques, getStockReferentiels } from "../../api/stock";
import apiClient from "../../api/client";
import ProduitForm from "./ProduitForm";
import { informer } from "../../utils/dialog";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Alert, Card } from "../../components/atelier/ui";
import { ScanButton } from "../../components/common/ScanCode";
import { tnd, errMsg } from "../../utils/atelier";

// ============================================================
// ✅ STOCK DES BOUTIQUES — consultation seule (droit « voir le stock des autres boutiques »)
// Un vendeur reste dans sa boutique et voit, pour un article (nom, référence, code-barres),
// la quantité et le prix de vente dans chaque boutique de l'organisation.
// Jamais de coût d'achat, de ventes ni de caisse. Même article = même référence.
// ============================================================
const StockBoutiques = () => {
  const { activeBoutique, hasPermission } = useAuth();
  const peutAjouter = hasPermission("stock");
  const [ajout, setAjout] = useState(null); // { modele, referentiels } : « Ajouter ici »
  // ✅ « Ajouter ici » : même fiche (même référence) créée dans MA boutique, sans transfert
  const ajouterIci = async (reference) => {
    try {
      const [m, refs] = await Promise.all([apiClient.get("/stock/boutiques/modele", { params: { reference } }), getStockReferentiels()]);
      const d = m.data.data;
      if (d?.dejaIci) { informer({ title: "Déjà là", message: `La référence ${reference} existe déjà dans cette boutique (« ${d.dejaIci.designation} »).`, variant: "info" }); return; }
      if (!d?.fiche) { informer({ title: "Introuvable", message: `Aucune fiche « ${reference} » dans les autres boutiques.`, variant: "warning" }); return; }
      setAjout({ modele: d, referentiels: refs.data.data });
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const chercher = async (terme) => {
    const t = String(terme ?? search).trim();
    if (t.length < 2) { setData(null); return; }
    setBusy(true);
    try { setData((await getDisponibiliteBoutiques(t)).data.data); setMsg(null); } catch (e) { setMsg({ text: errMsg(e) }); }
    setBusy(false);
  };
  useEffect(() => {
    const t = setTimeout(() => chercher(search), 400);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const ici = String(activeBoutique?._id || activeBoutique || "");
  const boutiques = data?.boutiques || [];
  // Boutique où je travaille en premier, puis les autres
  const ordre = [...boutiques].sort((a, b) => (String(a._id) === ici ? -1 : String(b._id) === ici ? 1 : 0));

  return (
    <Page>
      <PageHeader icon={<FaStore />} title="Stock des boutiques" subtitle="Quantité et prix de vente d'un article dans chaque boutique (consultation seule)" />
      <Alert msg={msg?.text} onClose={() => setMsg(null)} />
      <Card>
        <div className="scan-group" style={{ maxWidth: 560 }}>
          <input className="form-control-modern" autoFocus placeholder="Nom, référence ou code-barres de l'article…" value={search}
            onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); chercher(); } }} />
          <ScanButton onScan={(c) => { setSearch(c); chercher(c); }} />
        </div>
        <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
          Un même article est reconnu d'une boutique à l'autre par sa <b>référence</b>. Pour le faire venir, demandez un transfert à la boutique concernée.
        </div>
      </Card>

      {busy && <div className="at-muted mt-3"><FaSearch /> Recherche…</div>}
      {data && !busy && (
        data.articles.length === 0 ? <div className="at-muted mt-3">Aucun article trouvé.</div> : (<>
          {data.correction && <div className="at-alert at-alert-info mt-3" role="status"><span>Aucun résultat exact — résultats pour « <b>{data.correction}</b> ».</span></div>}
          <div className="card-modern at-table-wrap mt-3">
            <table className="at-table">
              <thead>
                <tr>
                  <th>Article</th>
                  <th>Référence</th>
                  {ordre.map((b) => (
                    <th key={b._id} className="text-end" style={String(b._id) === ici ? { background: "var(--primary-light, #eef2ff)" } : undefined}>
                      {b.nom}{String(b._id) === ici ? " (ici)" : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.articles.map((a, i) => (
                  <tr key={i}>
                    <td><b>{a.designation}</b>{a.categorie && <div className="at-muted" style={{ fontSize: 11.5 }}>{a.categorie}</div>}</td>
                    <td>{a.reference || <span className="at-muted">—</span>}{a.code && <div className="at-muted" style={{ fontSize: 11.5 }}>{a.code}</div>}</td>
                    {ordre.map((b) => {
                      const x = a.parBoutique[String(b._id)];
                      return (
                        <td key={b._id} className="text-end at-num" style={String(b._id) === ici ? { background: "var(--primary-light, #eef2ff)" } : undefined}>
                          {x ? (
                            <>
                              <b style={{ color: Number(x.quantite) > 0 ? "#059669" : "#dc2626" }}>{x.quantite} {x.unite}</b>
                              {x.prix != null && <div className="at-muted" style={{ fontSize: 11.5 }}>{tnd(x.prix)}</div>}
                            </>
                          ) : String(b._id) === ici && peutAjouter && a.reference ? (
                            <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Créer la même fiche dans cette boutique (même référence, sans transfert)"
                              onClick={() => ajouterIci(a.reference)}><FaPlus /> Ajouter ici</button>
                          ) : <span className="at-muted" title="Article absent de cette boutique (ou référence différente)">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>)
      )}
      {ajout && (
        <ProduitForm referentiels={ajout.referentiels} modele={ajout.modele} onClose={() => setAjout(null)}
          onSaved={() => { setAjout(null); chercher(); }} />
      )}
    </Page>
  );
};

export default StockBoutiques;
