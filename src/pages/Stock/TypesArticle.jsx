import { useEffect, useState } from "react";
import { FaCheck, FaPlus, FaTimes } from "react-icons/fa";
import { getTypeArticles, updateTypeArticle, majTvaType } from "../../api/typeArticles";
import { getQualites, createQualite, deleteQualite } from "../../api/qualites";
import { Alert, Table, IconBtn } from "../../components/atelier/ui";
import { errMsg } from "../../utils/atelier";

// ============================================================
// ✅ Types d'article : préfixe des références internes (§2.2)
//    Chargeur → CHA → CHA-0001, CHA-0002… Changer un préfixe ne modifie
//    que les PROCHAINS articles : les références existantes restent.
// ✅ + Qualités de chaque type (LCD : Original / OLED / TFT ; Batterie : Original / Adaptable)
// ============================================================
const TypesArticle = () => {
  const [rows, setRows] = useState([]);
  const [qualites, setQualites] = useState([]);
  const [saisie, setSaisie] = useState({});
  const [ajout, setAjout] = useState({}); // typeId → nom de la qualité en cours de saisie
  const [msg, setMsg] = useState(null);
  const load = () => Promise.all([getTypeArticles(), getQualites()])
    .then(([t, q]) => { setRows(t.data.data || []); setQualites(q.data.data || []); })
    .catch((e) => setMsg({ text: errMsg(e) }));
  useEffect(() => { load(); }, []);

  const enregistrer = async (t) => {
    try {
      await updateTypeArticle(t._id, { prefixeReference: saisie[t._id] });
      setMsg({ type: "success", text: `${t.nom} : préfixe ${String(saisie[t._id]).toUpperCase()} (pour les prochains articles)` });
      setSaisie((s) => { const x = { ...s }; delete x[t._id]; return x; });
      load();
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  const ajouterQualite = async (t) => {
    const nom = (ajout[t._id] || "").trim();
    if (!nom) return;
    try {
      await createQualite({ nom, typeArticle: t._id });
      setAjout((a) => { const x = { ...a }; delete x[t._id]; return x; });
      load();
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  const supprimerQualite = async (q, t) => {
    if (!window.confirm(`Supprimer la qualité « ${q.nom} » de ${t.nom} ?`)) return;
    try {
      await deleteQualite(q._id);
      load();
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  const qualitesDe = (t) => qualites.filter((q) => String(q.typeArticle?._id || q.typeArticle) === String(t._id));

  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        Chaque article reçoit une référence interne unique : préfixe du type + numéro (ex. : CHA-0045). Changer un préfixe ne modifie pas les références déjà données.
        <br />
        <b>Qualités</b> : variantes d'une même pièce (ex. LCD : Original, OLED, TFT — Batterie : Original, Adaptable).
        En réparation, le stock disponible s'affiche par qualité.
      </div>
      <Table rows={rows} empty="Aucun type d'article" cols={[
        { label: "Type d'article", render: (t) => <b>{t.nom}</b> },
        {
          label: "Préfixe des références", render: (t) => (
            <div className="d-flex gap-2 align-items-center" style={{ maxWidth: 260 }}>
              <input className="form-control-modern" maxLength={6} style={{ fontFamily: "monospace", textTransform: "uppercase" }}
                placeholder={t.prefixeReference || "automatique"} value={saisie[t._id] ?? (t.prefixeReference || "")}
                onChange={(e) => setSaisie({ ...saisie, [t._id]: e.target.value.toUpperCase() })} />
              {saisie[t._id] !== undefined && saisie[t._id] !== (t.prefixeReference || "") && (
                <IconBtn title="Enregistrer" tone="success" onClick={() => enregistrer(t)}><FaCheck /></IconBtn>
              )}
            </div>
          ),
        },
        // ✅ §2.8 Taux de TVA de la catégorie (articles non classés dans le catalogue)
        {
          label: "TVA", render: (t) => (
            <select className="form-control-modern" style={{ width: 120 }} value={t.tauxTVA ?? ""} title="Taux des articles de ce type qui suivent leur catégorie (s'ils ne sont pas classés dans le catalogue)"
              onChange={async (e) => {
                const v = e.target.value === "" ? null : Number(e.target.value);
                try { const r = await majTvaType(t._id, v); if (r) { setMsg({ type: "success", text: r.data.message }); load(); } } catch (err) { setMsg({ text: errMsg(err) }); }
              }}>
              <option value="">— non renseigné —</option>
              {[0, 7, 13, 19].map((x) => <option key={x} value={x}>{x} %</option>)}
            </select>
          ),
        },
        { label: "Exemple", render: (t) => <span style={{ fontFamily: "monospace" }}>{(saisie[t._id] || t.prefixeReference || "…")}-0001</span> },
        {
          label: "Qualités", render: (t) => (
            <div className="d-flex flex-wrap gap-1 align-items-center" style={{ minWidth: 220 }}>
              {qualitesDe(t).map((q) => (
                <span key={q._id} className="badge d-inline-flex align-items-center gap-1"
                  style={{ background: "var(--info-light, #e0f2fe)", color: "var(--info, #0369a1)", fontWeight: 600, fontSize: 12 }}>
                  {q.nom}
                  <FaTimes size={10} style={{ cursor: "pointer" }} title="Supprimer" onClick={() => supprimerQualite(q, t)} />
                </span>
              ))}
              {ajout[t._id] === undefined ? (
                <IconBtn title="Ajouter une qualité" onClick={() => setAjout({ ...ajout, [t._id]: "" })}><FaPlus /></IconBtn>
              ) : (
                <span className="d-inline-flex gap-1 align-items-center">
                  <input className="form-control-modern" autoFocus style={{ width: 130 }} placeholder="Ex : OLED"
                    value={ajout[t._id]} onChange={(e) => setAjout({ ...ajout, [t._id]: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") ajouterQualite(t);
                      if (e.key === "Escape") setAjout((a) => { const x = { ...a }; delete x[t._id]; return x; });
                    }} />
                  <IconBtn title="Ajouter" tone="success" onClick={() => ajouterQualite(t)}><FaCheck /></IconBtn>
                </span>
              )}
            </div>
          ),
        },
      ]} />
    </>
  );
};

export default TypesArticle;
