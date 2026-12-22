import { useCallback, useEffect, useMemo, useState } from "react";
import { FaTags, FaPlus, FaStop, FaTimes } from "react-icons/fa";
import { getPromotions, creerPromotion, arreterPromotion } from "../../api/promotions";
import { useAuth } from "../../context/AuthContext";
import { useArticles } from "../../hooks/useAtelierRefs";
import { ArticleSelect } from "../../components/atelier/pickers";
import { Page, PageHeader, Alert, Table, FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { tnd, errMsg, nomArticle } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { confirmer } from "../../utils/dialog";

// ============================================================
// ✅ PRIX PROMOTIONNELS PROGRAMMÉS
// Un article est vendu à un autre prix du … au … ; le prix normal n'est jamais
// modifié : après la date de fin, la vente reprend automatiquement le prix normal.
// ============================================================
const ETATS = {
  en_cours: ["En cours", "#047857", "#d1fae5"],
  a_venir: ["Programmée", "#1d4ed8", "#dbeafe"],
  terminee: ["Terminée", "#475569", "#e2e8f0"],
  arretee: ["Arrêtée", "#b91c1c", "#fee2e2"],
};
const jourIso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dansJours = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return jourIso(d); };
const jourFr = (j) => (j ? j.split("-").reverse().join("/") : "—");
const prixNormalDe = (a) => Number(a?.prixVente ?? a?.prixIndicatif) || 0;
const r3 = (v) => Math.round(Number(v) * 1000) / 1000;

const Badge = ({ etat }) => {
  const [lb, c, bg] = ETATS[etat] || [etat, "#334155", "#e2e8f0"];
  return <span style={{ padding: "2px 8px", borderRadius: 10, fontSize: 12, fontWeight: 700, color: c, background: bg, whiteSpace: "nowrap" }}>{lb}</span>;
};

const CreerModal = ({ onClose, onDone, articleInitial }) => {
  const { orgBoutiques = [], activeBoutique } = useAuth();
  const articles = useArticles("vente").filter((a) => a.usage !== "occasion");
  const [libelle, setLibelle] = useState("");
  const [dateDebut, setDateDebut] = useState(jourIso());
  const [dateFin, setDateFin] = useState(dansJours(14));
  const [lignes, setLignes] = useState(articleInitial ? [{ stock: articleInitial, typePromo: "prix", valeurPromo: "" }] : []);
  const [choix, setChoix] = useState("");
  // ✅ Toutes les boutiques cochées par défaut (même référence = même article)
  const [boutiques, setBoutiques] = useState(() => orgBoutiques.map((b) => b._id));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const parId = useMemo(() => new Map(articles.map((a) => [a._id, a])), [articles]);

  const ajouter = (id) => {
    setChoix("");
    if (!id || lignes.some((l) => l.stock === id)) return;
    setLignes((ls) => [...ls, { stock: id, typePromo: "prix", valeurPromo: "" }]);
  };
  const setLigne = (i, patch) => setLignes((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const prixPromo = (l) => {
    const n = prixNormalDe(parId.get(l.stock));
    const v = Number(l.valeurPromo);
    if (l.valeurPromo === "" || !(v >= 0)) return null;
    return l.typePromo === "remise" ? r3(n * (1 - v / 100)) : v;
  };

  const envoyer = async (confirmerSousCout = false) => {
    await creerPromotion({
      libelle, dateDebut, dateFin, confirmerSousCout,
      boutiques: orgBoutiques.length > 1 ? boutiques : [activeBoutique],
      articles: lignes.map((l) => ({ stock: l.stock, typePromo: l.typePromo, valeurPromo: Number(l.valeurPromo) })),
    }).then((r) => {
      const d = r.data.data;
      onDone(`${d.crees} promotion(s) programmée(s) du ${jourFr(dateDebut)} au ${jourFr(dateFin)}${d.absents?.length ? ` — absent : ${d.absents.join(", ")}` : ""}`);
    });
  };
  const valider = async () => {
    if (!lignes.length) { setErr("Ajoutez au moins un article"); return; }
    if (lignes.some((l) => prixPromo(l) === null)) { setErr("Indiquez le prix promo (ou la remise) de chaque article"); return; }
    if (orgBoutiques.length > 1 && !boutiques.length) { setErr("Cochez au moins une boutique"); return; }
    setBusy(true); setErr(null);
    try {
      await envoyer(false);
    } catch (e) {
      if (e?.response?.data?.code === "PROMO_SOUS_COUT") {
        const ok = await confirmer({ title: "Vente à perte ?", message: e.response.data.message, confirmText: "Oui, programmer quand même", cancelText: "Non, corriger le prix" });
        if (ok) {
          try { await envoyer(true); return; } catch (e2) { setErr(errMsg(e2)); }
        }
      } else setErr(errMsg(e));
      setBusy(false);
    }
  };

  return (
    <FormModal show size="lg" title="Programmer une promotion" onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Programmer la promotion">
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        Pendant la période, la caisse et les factures proposent le prix promo. Le prix normal n'est pas modifié :
        le lendemain de la date de fin, il revient tout seul.
      </div>
      <div className="row g-3">
        <Field label="Nom (facultatif)" col="col-12 col-md-6">
          <input className="form-control-modern" placeholder="Soldes d'hiver, Fête des mères…" value={libelle} onChange={(e) => setLibelle(e.target.value)} />
        </Field>
        <Field label="Du" col="col-6 col-md-3">
          <input type="date" className="form-control-modern" value={dateDebut} min={jourIso()} onChange={(e) => setDateDebut(e.target.value)} />
        </Field>
        <Field label="Au (inclus)" col="col-6 col-md-3">
          <input type="date" className="form-control-modern" value={dateFin} min={dateDebut || jourIso()} onChange={(e) => setDateFin(e.target.value)} />
        </Field>
        <Field label="Ajouter un article" col="col-12"><ArticleSelect articles={articles} value={choix} onChange={ajouter} /></Field>
      </div>

      {lignes.length > 0 && (
        <div className="table-responsive mt-3">
          <table className="table table-sm align-middle">
            <thead><tr><th>Article</th><th className="text-end">Prix normal</th><th>Promo en</th><th>Valeur</th><th className="text-end">Prix promo</th><th /></tr></thead>
            <tbody>
              {lignes.map((l, i) => {
                const a = parId.get(l.stock);
                const p = prixPromo(l);
                return (
                  <tr key={l.stock}>
                    <td>{a ? nomArticle(a) : "…"}{a?.reference ? <span className="at-muted"> · {a.reference}</span> : null}</td>
                    <td className="text-end">{tnd(prixNormalDe(a))}</td>
                    <td>
                      <select className="form-control-modern" style={{ minWidth: 110 }} value={l.typePromo} onChange={(e) => setLigne(i, { typePromo: e.target.value })}>
                        <option value="prix">Nouveau prix</option>
                        <option value="remise">Remise %</option>
                      </select>
                    </td>
                    <td><input type="number" min="0" step={l.typePromo === "remise" ? "1" : "0.001"} className="form-control-modern" style={{ width: 110, fontWeight: 700 }}
                      placeholder={l.typePromo === "remise" ? "%" : "Prix"} value={l.valeurPromo} onChange={(e) => setLigne(i, { valeurPromo: e.target.value })} /></td>
                    <td className="text-end"><b style={{ color: "#b91c1c" }}>{p === null ? "—" : tnd(p)}</b></td>
                    <td><IconBtn title="Retirer" tone="danger" onClick={() => setLignes((ls) => ls.filter((_, j) => j !== i))}><FaTimes /></IconBtn></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {orgBoutiques.length > 1 && (
        <div className="mt-2">
          <div className="form-label">Boutiques</div>
          <div className="d-flex flex-wrap gap-3">
            {orgBoutiques.map((b) => (
              <label key={b._id} className="d-flex align-items-center gap-1" style={{ cursor: "pointer" }}>
                <input type="checkbox" checked={boutiques.includes(b._id)}
                  onChange={(e) => setBoutiques((bs) => (e.target.checked ? [...bs, b._id] : bs.filter((x) => x !== b._id)))} />
                {b.nom}
              </label>
            ))}
          </div>
          <div className="at-hint" style={{ fontStyle: "normal" }}>Dans chaque boutique, l'article de même référence reçoit la promotion (un « Nouveau prix » est le même partout ; une remise % suit le prix de chaque boutique).</div>
        </div>
      )}
    </FormModal>
  );
};

const Promotions = () => {
  const { hasPermission } = useAuth();
  const peutAgir = hasPermission("stock");
  const [etat, setEtat] = useFiltreMemoire("promotions:etat", "actives");
  const [search, setSearch] = useFiltreMemoire("promotions:search", "");
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  const [creer, setCreer] = useState(false);

  const charger = useCallback(() => {
    const e = etat === "actives" ? undefined : etat;
    getPromotions({ etat: e, search: search.trim() || undefined })
      .then((r) => {
        const d = r.data.data || [];
        setRows(etat === "actives" ? d.filter((p) => ["en_cours", "a_venir"].includes(p.etat)) : d);
      })
      .catch((err) => setMsg({ text: errMsg(err) }));
  }, [etat, search]);
  useEffect(() => {
    const t = setTimeout(charger, 250);
    return () => clearTimeout(t);
  }, [charger]);

  const fini = (texte) => { setCreer(false); setMsg({ type: "success", text: texte }); charger(); };
  const arreter = async (p) => {
    const ok = await confirmer({
      title: "Arrêter la promotion ?",
      message: p.etat === "a_venir" ? `La promotion sur « ${p.designation} » n'a pas commencé : elle sera supprimée.` : `« ${p.designation} » revient tout de suite à son prix normal (${tnd(p.prixNormal)}).`,
      confirmText: "Oui, arrêter", cancelText: "Non",
    });
    if (!ok) return;
    try {
      await arreterPromotion(p._id);
      fini(`Promotion arrêtée : ${p.designation}`);
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  return (
    <Page>
      <PageHeader icon={<FaTags />} title="Promotions"
        subtitle="Prix promotionnel programmé : vendu à un autre prix du … au …, puis retour automatique au prix normal">
        {peutAgir && <button type="button" className="btn-modern btn-modern-primary" onClick={() => setCreer(true)}><FaPlus /> Programmer une promotion</button>}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />

      <div className="card-modern p-3 mb-3 d-flex flex-wrap gap-2 align-items-end">
        <label className="form-label mb-0">État
          <select className="form-control-modern" value={etat} onChange={(e) => setEtat(e.target.value)}>
            <option value="actives">En cours et programmées</option>
            <option value="en_cours">En cours</option>
            <option value="a_venir">Programmées (pas encore commencées)</option>
            <option value="terminee">Terminées / arrêtées</option>
            <option value="toutes">Toutes</option>
          </select>
        </label>
        <label className="form-label mb-0" style={{ flex: "1 1 220px" }}>Recherche
          <input className="form-control-modern" placeholder="Article, référence, code, nom de la promotion…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setEtat("actives"); setSearch(""); }}>Effacer</button>
      </div>

      <Table
        tableId="promotions"
        rows={rows}
        empty="Aucune promotion"
        cols={[
          { label: "Article", fixe: true, render: (p) => (
            <div>
              <b>{p.designation}</b>{p.reference ? <span className="at-muted"> · {p.reference}</span> : null}
              {p.libelle && <div className="at-muted" style={{ fontSize: 12 }}>{p.libelle}</div>}
            </div>
          ) },
          { label: "Prix normal", right: true, render: (p) => <span style={{ textDecoration: "line-through", color: "#64748b" }}>{tnd(p.prixNormal)}</span> },
          { label: "Prix promo", right: true, render: (p) => (
            <div style={{ lineHeight: 1.3 }}>
              <b style={{ color: "#b91c1c" }}>{tnd(p.prixPromo)}</b>
              {p.typePromo === "remise" && <div className="at-muted" style={{ fontSize: 11.5 }}>−{p.valeurPromo} %</div>}
            </div>
          ) },
          { label: "Période", render: (p) => <span style={{ whiteSpace: "nowrap" }}>du {jourFr(p.dateDebut)} au {jourFr(p.dateFin)}</span> },
          { label: "État", render: (p) => <Badge etat={p.etat} /> },
          { label: "Vendu en promo", right: true, render: (p) => (
            <div style={{ lineHeight: 1.3 }}>
              <b>{p.vendu?.quantite || 0}</b>
              {p.vendu?.montantTTC > 0 && <div className="at-muted" style={{ fontSize: 11.5 }}>{tnd(p.vendu.montantTTC)} TTC</div>}
            </div>
          ) },
          peutAgir && { label: "Actions", id: "actions", render: (p) => (["en_cours", "a_venir"].includes(p.etat)
            ? <IconBtn title="Arrêter la promotion" tone="danger" onClick={() => arreter(p)}><FaStop /></IconBtn> : null) },
        ]}
      />
      <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
        Le prix normal de l'article ne change jamais. Une vente faite pendant la promotion garde son prix promo, même si le document est modifié plus tard.
        Un prix changé à la main à la caisse n'est pas compté comme une vente en promo.
      </div>

      {creer && <CreerModal onClose={() => setCreer(false)} onDone={fini} />}
    </Page>
  );
};

export default Promotions;
