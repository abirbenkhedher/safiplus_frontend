import { useEffect, useMemo, useState } from "react";
import { FaChartLine, FaFileExcel, FaPrint, FaTimes, FaSort, FaSortUp, FaSortDown } from "react-icons/fa";
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { useAuth } from "../../context/AuthContext";
import { useCatalogue } from "../../hooks/useCatalogue";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { getPalmares, getSante, getEvolution, getComparaison, telechargerAnalyse } from "../../api/analyses";
import { Page, PageHeader, Alert, Kpi, Tabs } from "../../components/atelier/ui";
import MultiSelect from "../../components/common/MultiSelect";
import Pagination from "../../components/common/Pagination";
import { usePagination, TOUS } from "../../utils/pagination";
import { tnd, errMsg, dateFr, isoDay } from "../../utils/atelier";

// ============================================================
// ✅ ANALYSES COMMERCIALES (cahier Commerce déc. 2026, Parties IV et V)
//   Palmarès (articles, rayons, familles…, clients, vendeurs, boutiques), santé des articles
//   (rotation, dormants, vendus à perte), comparaison de deux périodes, graphiques, Excel, impression.
//   Coûts / marges / valeur du stock : masqués par le serveur sans autorisation.
// ============================================================
const nb = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 3 }));
const pc = (v) => (v === null || v === undefined ? "—" : `${String(v).replace(".", ",")} %`);
const evo = (v) => (v === null || v === undefined ? "nouveau" : `${v > 0 ? "▲ +" : v < 0 ? "▼ " : ""}${String(v).replace(".", ",")} %`);
const classeEvo = (v) => (v > 0 ? "an-hausse" : v < 0 ? "an-baisse" : "");

// Périodes rapides (jour, semaine, mois, trimestre, année, 90 jours)
const aujourdhui = () => new Date();
const PRESETS = [
  ["jour", "Aujourd'hui", () => { const d = aujourdhui(); return [d, d]; }],
  ["semaine", "Cette semaine", () => { const d = aujourdhui(); const l = new Date(d); l.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return [l, d]; }],
  ["mois", "Ce mois", () => { const d = aujourdhui(); return [new Date(d.getFullYear(), d.getMonth(), 1), d]; }],
  ["trimestre", "Ce trimestre", () => { const d = aujourdhui(); return [new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1), d]; }],
  ["annee", "Cette année", () => { const d = aujourdhui(); return [new Date(d.getFullYear(), 0, 1), d]; }],
  ["90j", "90 derniers jours", () => { const d = aujourdhui(); const f = new Date(d); f.setDate(d.getDate() - 89); return [f, d]; }],
];
const periodeDe = (k) => { const p = PRESETS.find((x) => x[0] === k); const [a, b] = p[2](); return { from: isoDay(a), to: isoDay(b) }; };

// Couleurs des graphiques (validées daltonisme / contraste, clair et sombre)
const couleurs = () => (document.documentElement.getAttribute("data-theme") === "dark"
  ? { ca: "#3987e5", marge: "#d95926", grille: "#2f3445", texte: "#c3c2b7" }
  : { ca: "#2a78d6", marge: "#eb6834", grille: "#e5e7eb", texte: "#52514e" });

/** Impression / PDF : seulement la zone .an-imprimable (le navigateur propose « Enregistrer en PDF »). */
const imprimer = () => {
  document.body.classList.add("an-impression");
  const fin = () => { document.body.classList.remove("an-impression"); window.removeEventListener("afterprint", fin); };
  window.addEventListener("afterprint", fin);
  window.print();
  setTimeout(fin, 1000);
};

const Analyses = () => {
  const { hasPermission } = useAuth();
  const { niveaux = [], noeuds = [] } = useCatalogue();
  const [onglet, setOnglet] = useFiltreMemoire("analyses:onglet", "palmares");
  const [range, setRange] = useFiltreMemoire("analyses:periode", () => periodeDe("mois"));
  const [f, setF] = useFiltreMemoire("analyses:filtres", { inclure: [], exclure: [], typeDoc: "", recherche: "", clients: [], vendeurs: [], libelles: {} });
  const optionsNoeuds = noeuds.map((n) => ({ value: String(n._id), label: `${n.chemin}${n.isActive === false ? " (archivé)" : ""}`, group: niveaux[n.niveau - 1] || `Niveau ${n.niveau}` }));
  const params = {
    from: range.from, to: range.to,
    ...(f.inclure.length ? { inclure: f.inclure.join(",") } : {}),
    ...(f.exclure.length ? { exclure: f.exclure.join(",") } : {}),
    ...(f.typeDoc ? { typeDoc: f.typeDoc } : {}),
    ...(f.recherche ? { recherche: f.recherche } : {}),
    ...(f.clients.length ? { clients: f.clients.join(",") } : {}),
    ...(f.vendeurs.length ? { vendeurs: f.vendeurs.join(",") } : {}),
  };
  const effacer = () => setF({ inclure: [], exclure: [], typeDoc: "", recherche: "", clients: [], vendeurs: [], libelles: {} });
  const filtresActifs = f.inclure.length + f.exclure.length + f.clients.length + f.vendeurs.length + (f.typeDoc ? 1 : 0) + (f.recherche ? 1 : 0);

  return (
    <Page>
      <div className="an-root">
        <PageHeader icon={<FaChartLine />} title="Analyses des ventes"
          subtitle="Palmarès, santé des articles et comparaison de périodes. Ventes nettes des retours ; coût = coût moyen figé à la vente." />
        <Tabs tabs={[["palmares", "Palmarès"], ["sante", "Santé des articles"], ["comparaison", "Comparer deux périodes"]]} value={onglet} onChange={setOnglet} />

        {/* Filtres communs (une seule ligne au-dessus des tableaux) */}
        <div className="card-modern an-filtres">
          {onglet !== "comparaison" && onglet !== "sante" && (
            <>
              <label>Du<input type="date" className="form-control-modern" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
              <label>Au<input type="date" className="form-control-modern" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
              <label>Période
                <select className="form-control-modern" value="" onChange={(e) => e.target.value && setRange(periodeDe(e.target.value))}>
                  <option value="">Choisir…</option>
                  {PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
            </>
          )}
          <div className="an-multi"><MultiSelect label="Seulement" options={optionsNoeuds} value={f.inclure} onChange={(v) => setF({ ...f, inclure: v })} placeholder="Toutes les collections / familles" /></div>
          <div className="an-multi"><MultiSelect label="Sauf" options={optionsNoeuds} value={f.exclure} onChange={(v) => setF({ ...f, exclure: v })} placeholder="Aucune exclusion" /></div>
          <label>Type de vente
            <select className="form-control-modern" value={f.typeDoc} onChange={(e) => setF({ ...f, typeDoc: e.target.value })}>
              <option value="">Factures et tickets</option>
              <option value="FACTURE">Factures seulement</option>
              <option value="TICKET">Tickets de caisse seulement</option>
            </select>
          </label>
          <label>Recherche<input className="form-control-modern" value={f.recherche} placeholder="Article, référence…" onChange={(e) => setF({ ...f, recherche: e.target.value })} /></label>
          {(f.clients.length > 0 || f.vendeurs.length > 0) && (
            <div className="an-puces">
              {f.clients.map((c) => <span key={c} className="badge-modern badge-modern-primary">Client : {f.libelles?.[c] || "?"} <button type="button" onClick={() => setF({ ...f, clients: f.clients.filter((x) => x !== c) })} aria-label="Retirer"><FaTimes /></button></span>)}
              {f.vendeurs.map((c) => <span key={c} className="badge-modern badge-modern-primary">Vendeur : {f.libelles?.[c] || "?"} <button type="button" onClick={() => setF({ ...f, vendeurs: f.vendeurs.filter((x) => x !== c) })} aria-label="Retirer"><FaTimes /></button></span>)}
            </div>
          )}
          {filtresActifs > 0 && <button type="button" className="btn-modern btn-modern-outline btn-sm an-effacer" onClick={effacer}><FaTimes /> Effacer les filtres</button>}
        </div>

        {onglet === "palmares" && <Palmares params={params} niveaux={niveaux} f={f} setF={setF} />}
        {onglet === "sante" && <Sante params={params} />}
        {onglet === "comparaison" && <Comparaison params={params} niveaux={niveaux} statsFinancieres={hasPermission("statistiques")} />}
      </div>
      <style>{STYLES}</style>
    </Page>
  );
};

// ============================================================
// PALMARÈS
// ============================================================
const axesDe = (niveaux) => [
  ["article", "Articles"],
  ...niveaux.map((n, i) => [`niveau${i + 1}`, n]),
  ["client", "Clients"], ["vendeur", "Vendeurs"], ["boutique", "Boutiques"],
];
const TRI_COLONNE = { qte: "qte", ca_ht: "ca", marge: "marge", taux_marge: "taux" };

export const Palmares = ({ params, niveaux, f, setF }) => {
  const [axe, setAxe] = useFiltreMemoire("analyses:axe", "niveau1");
  const [tri, setTri] = useState("ca");
  const [ordre, setOrdre] = useState("desc");
  const [chemin, setChemin] = useState([]); // descente : [{ noeud, nom, niveau }]
  const [r, setR] = useState(null);
  const [ev, setEv] = useState(null);
  const pgPal = usePagination(r?.lignes);
  const [msg, setMsg] = useState(null);
  const dernier = chemin[chemin.length - 1];
  const p = { ...params, axe, tri, ordre, ...(dernier ? { inclure: dernier.noeud } : {}) };
  const cleP = JSON.stringify(p);
  useEffect(() => {
    let actif = true;
    getPalmares(p).then((x) => { if (actif) { setR(x.data.data); setMsg(null); } }).catch((e) => actif && setMsg(errMsg(e)));
    getEvolution({ ...p, axe: undefined }).then((x) => actif && setEv(x.data.data)).catch(() => {});
    return () => { actif = false; };
  }, [cleP]); // eslint-disable-line react-hooks/exhaustive-deps

  const choisirAxe = (a) => { setAxe(a); if (!a.startsWith("niveau")) setChemin([]); };
  const trierPar = (col) => {
    const t = TRI_COLONNE[col];
    if (!t) return;
    if (tri === t) setOrdre(ordre === "desc" ? "asc" : "desc"); else { setTri(t); setOrdre("desc"); }
  };
  const ouvrir = (l) => {
    if (axe.startsWith("niveau") && l.noeud) {
      const k = Number(axe.slice(6));
      setChemin([...chemin, { noeud: l.noeud, nom: l.nom, niveau: k }]);
      setAxe(k < 4 && niveaux[k] ? `niveau${k + 1}` : "article");
    } else if (axe === "client" && l.cle !== "__sans__") {
      setF({ ...f, clients: [...new Set([...f.clients, l.cle])], libelles: { ...f.libelles, [l.cle]: l.nom } }); setAxe("article");
    } else if (axe === "vendeur" && l.cle !== "__sans__") {
      setF({ ...f, vendeurs: [...new Set([...f.vendeurs, l.cle])], libelles: { ...f.libelles, [l.cle]: l.nom } }); setAxe("article");
    }
  };
  const remonter = (i) => {
    const c = chemin.slice(0, i);
    setChemin(c);
    setAxe(`niveau${(c[c.length - 1]?.niveau || 0) + 1}`);
  };
  const cliquable = (l) => (axe.startsWith("niveau") && l.noeud) || ((axe === "client" || axe === "vendeur") && l.cle !== "__sans__");
  const m = r?.marges;
  const avecStock = axe === "article" || axe.startsWith("niveau");

  return (
    <>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="an-barre">
        <Tabs tabs={axesDe(niveaux)} value={axe} onChange={choisirAxe} />
        <div className="an-actions">
          <select className="form-control-modern" value={`${tri}:${ordre}`} onChange={(e) => { const [t, o] = e.target.value.split(":"); setTri(t); setOrdre(o); }} aria-label="Classer par">
            <option value="qte:desc">Les plus vendus (quantité)</option>
            <option value="qte:asc">Les moins vendus (quantité)</option>
            <option value="ca:desc">Chiffre d'affaires ↓</option>
            <option value="ca:asc">Chiffre d'affaires ↑</option>
            {m !== false && <option value="marge:desc">Marge brute ↓ (les plus rentables)</option>}
            {m !== false && <option value="marge:asc">Marge brute ↑ (les moins rentables)</option>}
            {m !== false && <option value="taux:desc">Taux de marge ↓</option>}
          </select>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => telechargerAnalyse("palmares", p, `palmares-${axe}-${params.from}-${params.to}`).catch((e) => setMsg(errMsg(e)))}><FaFileExcel /> Excel</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimer}><FaPrint /> Imprimer / PDF</button>
        </div>
      </div>

      {chemin.length > 0 && (
        <div className="an-chemin">
          <button type="button" className="an-lien" onClick={() => remonter(0)}>Tout</button>
          {chemin.map((c, i) => <span key={c.noeud}> › <button type="button" className="an-lien" onClick={() => remonter(i + 1)}>{c.nom}</button></span>)}
          {axe !== "article" && <button type="button" className="btn-modern btn-modern-outline btn-sm ms-2" onClick={() => setAxe("article")}>Voir tous les articles de « {dernier.nom} »</button>}
        </div>
      )}

      {r && (
        <div className="an-imprimable">
          <h2 className="an-titre-impression">Palmarès — {axesDe(niveaux).find((a) => a[0] === axe)?.[1]} — du {dateFr(params.from)} au {dateFr(params.to)}{dernier ? ` — ${dernier.nom}` : ""}</h2>
          <div className="an-kpis">
            <Kpi label="Quantité vendue nette" value={nb(r.total.qte)} hint="ventes − retours" />
            <Kpi label="Chiffre d'affaires TTC" value={tnd(r.total.ca_ttc)} hint={`HT ${tnd(r.total.ca_ht)}`} />
            {m && <Kpi label="Marge brute" value={tnd(r.total.marge)} hint={`${pc(r.total.taux_marge)} du CA · coût ${tnd(r.total.cout)}`} />}
            {avecStock && <Kpi label="Stock actuel" value={nb(r.total.stock)} hint={m ? `valeur ${tnd(r.total.valeur_stock)}` : undefined} />}
          </div>

          <Graphiques ev={ev} lignes={r.lignes} marges={m} />

          <div className="card-modern an-carte">
            <div className="table-responsive">
              <table className="table an-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{axesDe(niveaux).find((a) => a[0] === axe)?.[1]}</th>
                    <ColonneTri col="qte" tri={tri} ordre={ordre} onTri={trierPar}>Qté nette</ColonneTri>
                    <ColonneTri col="ca_ht" tri={tri} ordre={ordre} onTri={trierPar}>CA TTC</ColonneTri>
                    <th className="text-end">CA HT</th>
                    {m && <th className="text-end">Coût HT</th>}
                    {m && <ColonneTri col="marge" tri={tri} ordre={ordre} onTri={trierPar}>Marge</ColonneTri>}
                    {m && <ColonneTri col="taux_marge" tri={tri} ordre={ordre} onTri={trierPar}>Marge %</ColonneTri>}
                    <th className="text-end">Part CA</th>
                    {avecStock && <th className="text-end">Stock</th>}
                    {avecStock && m && <th className="text-end">Valeur stock</th>}
                    <th className="text-end">Dernière vente</th>
                  </tr>
                </thead>
                <tbody>
                  {pgPal.visibles.map((l, i) => (
                    <tr key={l.cle} className={l.marge < 0 ? "an-perte" : ""}>
                      <td className="an-muet">{(pgPal.parPage === TOUS ? 0 : (pgPal.page - 1) * pgPal.parPage) + i + 1}</td>
                      <td>
                        {cliquable(l) ? <button type="button" className="an-lien" onClick={() => ouvrir(l)}>{l.nom}</button> : l.nom}
                        {l.archive && <span className="an-muet"> (archivé)</span>}
                        {l.reference && <span className="an-ref"> {l.reference}</span>}
                        {l.classement?.length > 0 && <div className="an-muet an-petit">{l.classement.join(" › ")}</div>}
                        {l.marge < 0 && <div className="an-petit an-baisse">⚠ vendu à perte</div>}
                      </td>
                      <td className="text-end">{nb(l.qte)}</td>
                      <td className="text-end"><b>{tnd(l.ca_ttc)}</b></td>
                      <td className="text-end an-muet">{tnd(l.ca_ht)}</td>
                      {m && <td className="text-end">{tnd(l.cout)}</td>}
                      {m && <td className="text-end">{tnd(l.marge)}</td>}
                      {m && <td className="text-end">{pc(l.taux_marge)}</td>}
                      <td className="text-end">{pc(l.part_ca)}</td>
                      {avecStock && <td className="text-end">{nb(l.stock)}</td>}
                      {avecStock && m && <td className="text-end">{tnd(l.valeur_stock)}</td>}
                      <td className="text-end">{l.derniere_vente ? dateFr(l.derniere_vente) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="an-total">
                    <td /><td>Total ({r.nb} ligne{r.nb > 1 ? "s" : ""})</td>
                    <td className="text-end">{nb(r.total.qte)}</td>
                    <td className="text-end"><b>{tnd(r.total.ca_ttc)}</b></td>
                    <td className="text-end an-muet">{tnd(r.total.ca_ht)}</td>
                    {m && <td className="text-end">{tnd(r.total.cout)}</td>}
                    {m && <td className="text-end">{tnd(r.total.marge)}</td>}
                    {m && <td className="text-end">{pc(r.total.taux_marge)}</td>}
                    <td className="text-end">100 %</td>
                    {avecStock && <td className="text-end">{nb(r.total.stock)}</td>}
                    {avecStock && m && <td className="text-end">{tnd(r.total.valeur_stock)}</td>}
                    <td />
                  </tr>
                </tfoot>
              </table>
              <Pagination pagination={pgPal} />
            </div>
            {r.nb > r.lignes.length && <p className="an-muet an-petit">{r.lignes.length} premières lignes sur {r.nb} (affinez les filtres).</p>}
            {r.lignes.length === 0 && <p className="an-muet">Aucune vente avec ces filtres.</p>}
            {(axe.startsWith("niveau") || axe === "client" || axe === "vendeur") && r.lignes.length > 0 && (
              <p className="an-muet an-petit">Cliquez sur un nom pour voir le détail{axe.startsWith("niveau") ? " (niveau suivant, puis les articles)" : " (ses articles)"}.</p>
            )}
          </div>
        </div>
      )}
    </>
  );
};

/** En-tête de colonne triable (clic : trier, re-clic : inverser). */
const ColonneTri = ({ col, tri, ordre, onTri, children }) => {
  const t = TRI_COLONNE[col];
  const actif = t && tri === t;
  return (
    <th className={`text-end ${t ? "an-tri" : ""}`} onClick={() => onTri(col)} aria-sort={actif ? (ordre === "asc" ? "ascending" : "descending") : undefined}>
      {children} {t && (actif ? (ordre === "asc" ? <FaSortUp /> : <FaSortDown />) : <FaSort className="an-muet" />)}
    </th>
  );
};

/** Évolution (CA et marge, même unité : un seul axe) + répartition du CA (8 premiers + autres). */
const Graphiques = ({ ev, lignes, marges }) => {
  const c = couleurs();
  const repartition = useMemo(() => {
    const pos = lignes.filter((l) => l.ca_ttc > 0);
    const top = pos.slice().sort((a, b) => b.ca_ttc - a.ca_ttc).slice(0, 8).map((l) => ({ nom: l.nom.length > 28 ? `${l.nom.slice(0, 27)}…` : l.nom, ca: l.ca_ttc, marge: l.marge }));
    const reste = pos.slice().sort((a, b) => b.ca_ttc - a.ca_ttc).slice(8);
    if (reste.length) top.push({ nom: `Autres (${reste.length})`, ca: reste.reduce((t, l) => t + l.ca_ttc, 0), marge: reste.reduce((t, l) => t + (l.marge || 0), 0) });
    return top;
  }, [lignes]);
  const fmt = (v) => `${Math.round(v).toLocaleString("fr-FR")}`;
  const tip = (v, nom) => [tnd(v), nom];
  if (!ev?.points?.length && !repartition.length) return null;
  return (
    <div className="an-graphes">
      {ev?.points?.length > 0 && (
        <div className="card-modern an-carte">
          <div className="an-graphe-titre">Évolution {ev.pas === "mois" ? "par mois" : ev.pas === "semaine" ? "par semaine" : "par jour"} (CA TTC, marge HT)</div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={ev.points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={c.grille} vertical={false} />
              <XAxis dataKey="periode" tick={{ fontSize: 11, fill: c.texte }} tickFormatter={(v) => (v.length === 10 ? `${v.slice(8, 10)}/${v.slice(5, 7)}` : `${v.slice(5, 7)}/${v.slice(0, 4)}`)} />
              <YAxis tick={{ fontSize: 11, fill: c.texte }} tickFormatter={fmt} width={56} />
              <Tooltip formatter={tip} labelFormatter={(v) => (v.length === 10 ? dateFr(v) : v)} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="ca_ttc" name="CA TTC" stroke={c.ca} strokeWidth={2} dot={ev.points.length < 15 ? { r: 4 } : false} activeDot={{ r: 5 }} />
              {marges && <Line type="monotone" dataKey="marge" name="Marge brute" stroke={c.marge} strokeWidth={2} dot={ev.points.length < 15 ? { r: 4 } : false} activeDot={{ r: 5 }} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {repartition.length > 1 && (
        <div className="card-modern an-carte">
          <div className="an-graphe-titre">Répartition du chiffre d'affaires{marges ? " et de la marge" : ""}</div>
          <ResponsiveContainer width="100%" height={Math.max(160, repartition.length * 30 + 40)}>
            <BarChart data={repartition} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={c.grille} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: c.texte }} tickFormatter={fmt} />
              <YAxis type="category" dataKey="nom" width={150} tick={{ fontSize: 11, fill: c.texte }} />
              <Tooltip formatter={tip} />
              {marges && <Legend wrapperStyle={{ fontSize: 12 }} />}
              <Bar dataKey="ca" name="CA TTC" fill={c.ca} radius={[0, 4, 4, 0]} maxBarSize={12} />
              {marges && <Bar dataKey="marge" name="Marge brute" fill={c.marge} radius={[0, 4, 4, 0]} maxBarSize={12} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

// ============================================================
// SANTÉ DES ARTICLES
// ============================================================
const VUES_SANTE = [
  ["tous", "Tous", null],
  ["plus_vendus", "Les plus vendus", null],
  ["moins_vendus", "Les moins vendus", null],
  ["plus_rentables", "Les plus rentables", "marge"],
  ["moins_rentables", "Les moins rentables", "marge"],
  ["a_perte", "Vendus à perte", "marge"],
  ["dormant", "Stock dormant", null],
  ["faible", "Faible rotation", null],
  ["reappro", "À réapprovisionner", null],
  ["forte", "Forte rotation", null],
  ["rupture", "Vendus, plus en stock", null],
];
// (même logique que filtrerSante du serveur, utilisée pour l'export Excel)
const filtrerSante = (articles, vue, critere = "marge") => {
  const l = articles.slice();
  const val = (a) => Number(critere === "taux" ? a.taux_marge : a.marge) || 0;
  if (vue === "plus_vendus") return l.filter((a) => a.vendus > 0).sort((a, b) => b.vendus - a.vendus);
  if (vue === "moins_vendus") return l.filter((a) => a.stock > 0).sort((a, b) => a.vendus - b.vendus || b.stock - a.stock);
  if (vue === "plus_rentables") return l.filter((a) => a.vendus > 0).sort((a, b) => val(b) - val(a) || (b.marge || 0) - (a.marge || 0));
  if (vue === "moins_rentables") return l.filter((a) => a.vendus > 0).sort((a, b) => val(a) - val(b) || (a.marge || 0) - (b.marge || 0));
  if (vue === "a_perte") return l.filter((a) => a.a_perte).sort((a, b) => (a.marge || 0) - (b.marge || 0));
  if (vue === "tous") return l;
  return l.filter((a) => a.observation === vue);
};
const TON = { dormant: "danger", faible: "warning", reappro: "primary", forte: "success", normale: "gray", rupture: "warning" };

export const Sante = ({ params }) => {
  const [periode, setPeriode] = useFiltreMemoire("analyses:sante:periode", () => periodeDe("90j"));
  const [vue, setVue] = useFiltreMemoire("analyses:sante:vue", "tous");
  // ✅ Plus / moins rentables : classés par marge en DT ou par taux de marge (%)
  const [critere, setCritere] = useFiltreMemoire("analyses:sante:critere", "marge");
  const parMarge = vue === "plus_rentables" || vue === "moins_rentables";
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState(null);
  const p = { ...params, from: periode.from, to: periode.to };
  const cleP = JSON.stringify(p);
  useEffect(() => {
    let actif = true;
    getSante(p).then((x) => { if (actif) { setR(x.data.data); setMsg(null); } }).catch((e) => actif && setMsg(errMsg(e)));
    return () => { actif = false; };
  }, [cleP]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = r?.marges;
  const lignes = r ? filtrerSante(r.articles, vue, critere) : [];
  const pgSante = usePagination(lignes);
  const compte = (k) => (r ? filtrerSante(r.articles, k).length : 0);
  return (
    <>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="an-barre">
        <div className="an-periode">
          <label>Du<input type="date" className="form-control-modern" value={periode.from} onChange={(e) => setPeriode({ ...periode, from: e.target.value })} /></label>
          <label>Au<input type="date" className="form-control-modern" value={periode.to} onChange={(e) => setPeriode({ ...periode, to: e.target.value })} /></label>
          <select className="form-control-modern" value="" onChange={(e) => e.target.value && setPeriode(periodeDe(e.target.value))} aria-label="Période rapide">
            <option value="">Période…</option>
            {PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div className="an-actions">
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => telechargerAnalyse("sante", { ...p, vue, critere }, `sante-articles-${vue}-${p.from}-${p.to}`).catch((e) => setMsg(errMsg(e)))}><FaFileExcel /> Excel</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimer}><FaPrint /> Imprimer / PDF</button>
        </div>
      </div>
      <div className="an-puces-vues" role="tablist">
        {VUES_SANTE.filter(([, , besoin]) => !besoin || m).map(([k, l]) => (
          <button key={k} type="button" role="tab" className={`an-vue ${vue === k ? "on" : ""}`} onClick={() => setVue(k)}>
            {l} <span className="an-compte">{compte(k)}</span>
          </button>
        ))}
      </div>
      {m && parMarge && (
        <div className="an-critere">
          <span>Classer par</span>
          <button type="button" className={`an-vue ${critere === "marge" ? "on" : ""}`} onClick={() => setCritere("marge")}>Marge en DT</button>
          <button type="button" className={`an-vue ${critere === "taux" ? "on" : ""}`} onClick={() => setCritere("taux")}>Taux de marge %</button>
          <span className="an-muet an-petit">
            {critere === "marge" ? "ce que l'article vous a rapporté en dinars sur la période" : "marge ÷ CA HT : ce que rapporte chaque dinar vendu"}
          </span>
        </div>
      )}
      {r && (
        <div className="an-imprimable">
          <h2 className="an-titre-impression">Santé des articles — {VUES_SANTE.find((v) => v[0] === vue)?.[1]}{parMarge ? ` (par ${critere === "taux" ? "taux de marge" : "marge en DT"})` : ""} — du {dateFr(p.from)} au {dateFr(p.to)}</h2>
          <div className="an-kpis">
            <Kpi label="Articles analysés" value={nb(r.resume.articles)} hint={`sur ${r.periode.jours} jours`} />
            <Kpi label="Stock dormant" value={nb(r.resume.dormant)} hint={m ? `valeur ${tnd(r.resume.valeur_dormante)}` : "en stock, aucune vente"} />
            <Kpi label="Faible rotation" value={nb(r.resume.faible)} hint={`plus de ${r.seuils.faible} jours de stock`} />
            <Kpi label="À réapprovisionner" value={nb(r.resume.reappro + r.resume.rupture)} hint={`moins de ${r.seuils.reappro} jours de stock ou épuisé`} />
          </div>
          <div className="card-modern an-carte">
            <div className="table-responsive">
              <table className="table an-table">
                <thead>
                  <tr>
                    <th>Article</th><th className="text-end">Stock</th>{m && <th className="text-end">Valeur</th>}
                    <th className="text-end">Vendus</th><th className="text-end">Atelier</th><th className="text-end">CA TTC</th>
                    {m && <th className="text-end">Marge</th>}{m && <th className="text-end">%</th>}
                    <th className="text-end">Jours de stock</th><th className="text-end">Dernière vente</th><th>Observation</th>
                  </tr>
                </thead>
                <tbody>
                  {pgSante.visibles.map((a) => (
                    <tr key={a.cle}>
                      <td>{a.nom} {a.reference && <span className="an-ref">{a.reference}</span>}{a.classement?.length > 0 && <div className="an-muet an-petit">{a.classement.join(" › ")}</div>}</td>
                      <td className="text-end">{nb(a.stock)}</td>{m && <td className="text-end">{tnd(a.valeur_stock)}</td>}
                      <td className="text-end">{nb(a.vendus)}</td><td className="text-end">{a.atelier ? nb(a.atelier) : "—"}</td><td className="text-end"><b>{tnd(a.ca_ttc ?? a.ca_ht)}</b><div className="an-muet an-petit">HT {tnd(a.ca_ht)}</div></td>
                      {m && <td className={`text-end ${a.a_perte ? "an-baisse" : ""}`}>{tnd(a.marge)}</td>}{m && <td className="text-end">{pc(a.taux_marge)}</td>}
                      <td className="text-end">{a.couverture_jours === null ? "—" : nb(a.couverture_jours)}</td>
                      <td className="text-end">{a.derniere_vente ? dateFr(a.derniere_vente) : "jamais"}</td>
                      <td>
                        <span className={`badge-modern badge-modern-${TON[a.observation] || "gray"}`}>{a.libelle}</span>
                        {a.a_perte && <span className="badge-modern badge-modern-danger ms-1">à perte</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination pagination={pgSante} />
            </div>
            {lignes.length === 0 && <p className="an-muet">Aucun article dans cette vue.</p>}
            <p className="an-muet an-petit">
              Jours de stock = stock ÷ (ventes + pièces posées à l'atelier) par jour sur la période. Moins de {r.seuils.reappro} j : réapprovisionner ;
              moins de {r.seuils.forte} j : forte rotation ; plus de {r.seuils.faible} j : faible rotation ; aucune sortie : stock dormant.
            </p>
          </div>
        </div>
      )}
    </>
  );
};

// ============================================================
// COMPARAISON DE DEUX PÉRIODES
// ============================================================
const PRESETS_COMPARAISON = [
  ["mois", "Mois précédent / mois en cours", () => {
    const d = aujourdhui();
    return [new Date(d.getFullYear(), d.getMonth() - 1, 1), new Date(d.getFullYear(), d.getMonth(), 0), new Date(d.getFullYear(), d.getMonth(), 1), d];
  }],
  ["mois_complets", "Les deux derniers mois complets", () => {
    const d = aujourdhui();
    return [new Date(d.getFullYear(), d.getMonth() - 2, 1), new Date(d.getFullYear(), d.getMonth() - 1, 0), new Date(d.getFullYear(), d.getMonth() - 1, 1), new Date(d.getFullYear(), d.getMonth(), 0)];
  }],
  ["an", "Ce mois / même mois l'an dernier", () => {
    const d = aujourdhui();
    return [new Date(d.getFullYear() - 1, d.getMonth(), 1), new Date(d.getFullYear() - 1, d.getMonth() + 1, 0), new Date(d.getFullYear(), d.getMonth(), 1), d];
  }],
  ["trimestre", "Trimestre précédent / trimestre en cours", () => {
    const d = aujourdhui(); const q = Math.floor(d.getMonth() / 3) * 3;
    return [new Date(d.getFullYear(), q - 3, 1), new Date(d.getFullYear(), q, 0), new Date(d.getFullYear(), q, 1), d];
  }],
];
const periodesComparees = (k) => { const [a, b, c, d] = PRESETS_COMPARAISON.find((x) => x[0] === k)[2](); return { from: isoDay(a), to: isoDay(b), from2: isoDay(c), to2: isoDay(d) }; };

export const Comparaison = ({ params, niveaux, statsFinancieres }) => {
  const { hasModule } = useAuth();
  const [per, setPer] = useFiltreMemoire("analyses:comparaison:periodes", () => periodesComparees("mois"));
  const [axe, setAxe] = useFiltreMemoire("analyses:comparaison:axe", "niveau1");
  const [activite, setActivite] = useState(hasModule("commercial") ? "commerce" : "atelier");
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState(null);
  const p = { ...params, ...per, axe, activite };
  const cleP = JSON.stringify(p);
  useEffect(() => {
    let actif = true;
    getComparaison(p).then((x) => { if (actif) { setR(x.data.data); setMsg(null); } }).catch((e) => actif && setMsg(errMsg(e)));
    return () => { actif = false; };
  }, [cleP]); // eslint-disable-line react-hooks/exhaustive-deps
  const m = r?.marges;
  const libA = `${dateFr(per.from)} – ${dateFr(per.to)}`;
  const libB = `${dateFr(per.from2)} – ${dateFr(per.to2)}`;
  const champs = m ? [["qte", "Qté", nb], ["ca_ttc", "CA TTC", tnd], ["marge", "Marge", tnd]] : [["qte", "Qté", nb], ["ca_ttc", "CA TTC", tnd]];
  return (
    <>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card-modern an-filtres">
        <label>Comparer<select className="form-control-modern" value="" onChange={(e) => e.target.value && setPer(periodesComparees(e.target.value))}>
          <option value="">Choisir…</option>
          {PRESETS_COMPARAISON.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></label>
        <label>A : du<input type="date" className="form-control-modern" value={per.from} onChange={(e) => setPer({ ...per, from: e.target.value })} /></label>
        <label>au<input type="date" className="form-control-modern" value={per.to} onChange={(e) => setPer({ ...per, to: e.target.value })} /></label>
        <label>B : du<input type="date" className="form-control-modern" value={per.from2} onChange={(e) => setPer({ ...per, from2: e.target.value })} /></label>
        <label>au<input type="date" className="form-control-modern" value={per.to2} onChange={(e) => setPer({ ...per, to2: e.target.value })} /></label>
        <label>Par<select className="form-control-modern" value={axe} onChange={(e) => setAxe(e.target.value)}>
          {axesDe(niveaux).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select></label>
        {statsFinancieres && hasModule("atelier") && hasModule("commercial") && (
          <label>Résultat de<select className="form-control-modern" value={activite} onChange={(e) => setActivite(e.target.value)}>
            <option value="commerce">Commerce</option><option value="atelier">Atelier</option><option value="global">Global</option>
          </select></label>
        )}
        <div className="an-actions">
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => telechargerAnalyse("comparaison", p, `comparaison-${per.from}-${per.to2}`).catch((e) => setMsg(errMsg(e)))}><FaFileExcel /> Excel</button>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimer}><FaPrint /> Imprimer / PDF</button>
        </div>
      </div>
      {r && (
        <div className="an-imprimable">
          <h2 className="an-titre-impression">Comparaison — A : {libA} · B : {libB}</h2>
          {r.indicateurs && (
            <div className="card-modern an-carte">
              <div className="an-graphe-titre">Résultat ({activite === "global" ? "Global" : activite === "atelier" ? "Atelier" : "Commerce"})</div>
              <div className="table-responsive">
                <table className="table an-table">
                  <thead><tr><th>Indicateur</th><th className="text-end">A · {libA}</th><th className="text-end">B · {libB}</th><th className="text-end">Écart</th><th className="text-end">Évolution</th></tr></thead>
                  <tbody>
                    {r.indicateurs.map((x) => (
                      <tr key={x.cle}>
                        <td>{x.libelle}</td><td className="text-end">{tnd(x.a)}</td><td className="text-end">{tnd(x.b)}</td>
                        <td className="text-end">{tnd(x.ecart)}</td>
                        <td className={`text-end ${x.cle === "depenses" ? classeEvo(-x.evolution) : classeEvo(x.evolution)}`}>{evo(x.evolution)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="card-modern an-carte">
            <div className="an-graphe-titre">Ventes par {(axesDe(niveaux).find((a) => a[0] === axe)?.[1] || "").toLowerCase()} (écarts les plus importants en premier)</div>
            <div className="table-responsive">
              <table className="table an-table">
                <thead>
                  <tr>
                    <th rowSpan={2}>Libellé</th>
                    {champs.map(([k, l]) => <th key={k} colSpan={3} className="text-center">{l}</th>)}
                  </tr>
                  <tr>{champs.map(([k]) => [<th key={`${k}a`} className="text-end">A</th>, <th key={`${k}b`} className="text-end">B</th>, <th key={`${k}e`} className="text-end">Évol.</th>])}</tr>
                </thead>
                <tbody>
                  {r.lignes.map((l) => (
                    <tr key={l.cle}>
                      <td>{l.nom} {l.reference && <span className="an-ref">{l.reference}</span>}</td>
                      {champs.map(([k, , fmt]) => [
                        <td key={`${k}a`} className="text-end">{fmt(l.a[k])}</td>,
                        <td key={`${k}b`} className="text-end">{fmt(l.b[k])}</td>,
                        <td key={`${k}e`} className={`text-end ${classeEvo(l.evolution[k])}`}>{evo(l.evolution[k])}</td>,
                      ])}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="an-total">
                    <td>Total</td>
                    {champs.map(([k, , fmt]) => [
                      <td key={`${k}a`} className="text-end">{fmt(r.total.a[k])}</td>,
                      <td key={`${k}b`} className="text-end">{fmt(r.total.b[k])}</td>,
                      <td key={`${k}e`} className={`text-end ${classeEvo(r.total.evolution[k])}`}>{evo(r.total.evolution[k])}</td>,
                    ])}
                  </tr>
                </tfoot>
              </table>
            </div>
            {r.lignes.length === 0 && <p className="an-muet">Aucune vente sur ces deux périodes avec ces filtres.</p>}
            <p className="an-muet an-petit">Évolution = (B − A) ÷ A. « nouveau » : rien en A.</p>
          </div>
        </div>
      )}
    </>
  );
};

const STYLES = `
  .an-filtres { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; padding: 12px 14px; margin: 12px 0; }
  .an-filtres label, .an-periode label { display: flex; flex-direction: column; font-size: 11.5px; color: var(--gray-500); gap: 3px; }
  .an-filtres .form-control-modern, .an-periode .form-control-modern { height: 38px; min-width: 130px; }
  .an-multi { min-width: 220px; flex: 1 1 220px; max-width: 320px; }
  .an-puces { display: flex; gap: 6px; flex-wrap: wrap; }
  .an-puces button { background: none; border: none; color: inherit; cursor: pointer; padding: 0 0 0 4px; }
  .an-effacer { height: 38px; }
  .an-barre { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-bottom: 10px; }
  .an-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-left: auto; }
  .an-actions select { height: 34px; min-width: 220px; }
  .an-periode { display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; }
  .an-chemin { font-size: 13px; margin: 0 0 10px; display: flex; align-items: center; flex-wrap: wrap; gap: 2px; }
  .an-lien { background: none; border: none; padding: 0; color: var(--primary); cursor: pointer; font: inherit; text-align: left; }
  .an-lien:hover { text-decoration: underline; }
  .an-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 12px; }
  .an-carte { padding: 12px 14px; margin-bottom: 14px; }
  .an-table { margin: 0; font-size: 12.5px; }
  .an-table th { white-space: nowrap; font-size: 11.5px; color: var(--gray-500); }
  .an-table td { vertical-align: top; }
  .an-tri { cursor: pointer; user-select: none; }
  .an-critere { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: -4px 0 12px; font-size: 13px; font-weight: 600; }
  .an-total td { font-weight: 700; border-top: 2px solid var(--gray-200); }
  .an-ref { font-family: monospace; font-size: 11px; color: var(--gray-500); }
  .an-muet { color: var(--gray-500); }
  .an-petit { font-size: 11.5px; }
  .an-hausse { color: var(--success); font-weight: 600; }
  .an-baisse { color: var(--danger); font-weight: 600; }
  .an-perte td { background: var(--danger-light); }
  .an-graphes { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 14px; }
  .an-graphe-titre { font-size: 13px; font-weight: 700; margin-bottom: 6px; }
  .an-puces-vues { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px; }
  .an-vue { border: 1px solid var(--gray-200); background: var(--surface); color: inherit; border-radius: 999px; padding: 5px 12px; font-size: 12.5px; cursor: pointer; }
  .an-vue.on { border-color: var(--primary); background: var(--primary-light); color: var(--primary); font-weight: 600; }
  .an-compte { display: inline-block; min-width: 20px; padding: 0 6px; border-radius: 999px; background: var(--gray-100); color: var(--gray-700); font-size: 11px; margin-left: 4px; }
  .an-titre-impression { display: none; }
  @media (max-width: 640px) {
    .an-filtres label, .an-periode label { flex: 1 1 100%; }
    .an-filtres .form-control-modern, .an-periode .form-control-modern { width: 100%; }
    .an-multi { max-width: none; }
    .an-actions { margin-left: 0; }
    .an-actions select { min-width: 0; width: 100%; }
  }
  @media print {
    body.an-impression * { visibility: hidden !important; }
    body.an-impression .an-imprimable, body.an-impression .an-imprimable * { visibility: visible !important; }
    body.an-impression .an-imprimable { position: absolute; left: 0; top: 0; width: 100%; }
    body.an-impression .an-titre-impression { display: block; font-size: 15px; margin: 0 0 8px; }
    body.an-impression .table-responsive { overflow: visible !important; }
    body.an-impression .an-lien { color: #000; }
  }
`;

export default Analyses;
