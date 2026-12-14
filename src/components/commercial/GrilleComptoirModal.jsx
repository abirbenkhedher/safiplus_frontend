import { useEffect, useState } from "react";
import { FaArrowUp, FaArrowDown, FaTimes, FaGripVertical, FaPlus } from "react-icons/fa";
import { getArticlesComptoir, setGrilleComptoir } from "../../api/ventes";
import { FormModal, Alert } from "../atelier/ui";
import { tnd, errMsg } from "../../utils/atelier";
import { ScanButton } from "../common/ScanCode";

// ============================================================
// ✅ Grille de la vente comptoir : choisir les produits affichés et leur ordre
// (glisser-déposer ou flèches). Liste vide = aucun produit affiché ;
// « Revenir à l'automatique » = produits les plus vendus.
// ============================================================
const MAX = 60;

const GrilleComptoirModal = ({ actuels = [], perso, onClose, onSaved }) => {
  const [liste, setListe] = useState(() => actuels.map((a) => ({ _id: a._id, designation: a.designation, code: a.code, prix: a.prix })));
  const [q, setQ] = useState("");
  const [resultats, setResultats] = useState([]);
  const [glisse, setGlisse] = useState(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  const terme = q.trim();

  useEffect(() => {
    if (!terme) return undefined;
    const t = setTimeout(() => {
      getArticlesComptoir(terme).then((r) => setResultats(r.data.data || [])).catch(() => setResultats([]));
    }, 250);
    return () => clearTimeout(t);
  }, [terme]);
  const choisis = new Set(liste.map((a) => String(a._id)));
  const visibles = terme ? resultats.filter((a) => !choisis.has(String(a._id))) : [];

  const ajouter = (a) => {
    if (liste.length >= MAX) return setErreur(`${MAX} produits au maximum`);
    setListe((l) => [...l, { _id: a._id, designation: a.designation, code: a.code, prix: a.prix }]);
    setQ(""); setResultats([]); setErreur("");
  };
  // Douchette (code + Entrée) ou caméra : le code exact est ajouté directement
  const ajouterCode = async (code) => {
    const c = String(code || "").trim();
    if (!c) return;
    try {
      const list = ((await getArticlesComptoir(c)).data.data || []).filter((a) => !choisis.has(String(a._id)));
      const exact = list.find((a) => a.code && a.code.toLowerCase() === c.toLowerCase());
      if (exact || list.length === 1) ajouter(exact || list[0]);
      else { setQ(c); setResultats(list); if (!list.length) setErreur(`Aucun produit (ou déjà sur la grille) pour « ${c} »`); }
    } catch (e) { setErreur(errMsg(e)); }
  };
  const deplacer = (de, vers) => setListe((l) => {
    if (vers < 0 || vers >= l.length || de === vers) return l;
    const n = [...l];
    const [x] = n.splice(de, 1);
    n.splice(vers, 0, x);
    return n;
  });
  const retirer = (i) => setListe((l) => l.filter((_, j) => j !== i));

  const enregistrer = async (articles, automatique = false) => {
    setBusy(true); setErreur("");
    try {
      await setGrilleComptoir(articles, automatique);
      onSaved();
    } catch (e) { setErreur(errMsg(e)); setBusy(false); }
  };

  return (
    <FormModal show size="lg" title="Produits de la caisse" onClose={onClose} busy={busy}
      submitLabel="Enregistrer la grille" onSubmit={() => enregistrer(liste.map((a) => a._id))}
      extraButtons={perso ? (
        <button type="button" className="btn-modern btn-modern-outline" disabled={busy}
          onClick={() => enregistrer([], true)} title="Afficher automatiquement les produits les plus vendus">
          Revenir à l'automatique
        </button>
      ) : null}>
      <p className="at-muted mb-2">
        Choisissez les produits affichés sur la caisse et leur ordre. Glissez une ligne ou utilisez les flèches.
        {!perso && " La grille actuelle est automatique (produits les plus vendus) : modifiez-la pour la fixer."}
      </p>
      {erreur && <Alert type="danger" msg={erreur} />}

      <div className="at-picker mb-3">
        <div className="scan-group">
          <input className="form-control-modern" placeholder="Ajouter un produit : scanner ou écrire le code, ou le nom…" value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (terme) ajouterCode(terme); } }} />
          <ScanButton onScan={ajouterCode} />
        </div>
        {visibles.length > 0 && (
          <div className="at-picker-list">
            {visibles.map((a) => (
              <div key={a._id} role="button" className="at-picker-item" onClick={() => ajouter(a)}>
                <FaPlus size={10} /> <b>{a.designation}</b>{a.code ? ` · ${a.code}` : ""} — {tnd(a.prix)}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="d-flex justify-content-between at-muted mb-1" style={{ fontSize: 12 }}>
        <span>{liste.length} produit(s) sur la grille</span>
        {liste.length > 0 && <button type="button" className="at-link" onClick={() => setListe([])}>Tout retirer</button>}
      </div>
      {liste.length === 0 && <div className="at-muted">Aucun produit : la caisse affichera les plus vendus.</div>}
      <div className="grille-config">
        {liste.map((a, i) => (
          <div key={a._id} className={`grille-config-ligne${glisse === i ? " grille-config-glisse" : ""}`} draggable
            onDragStart={(e) => { setGlisse(i); e.dataTransfer.effectAllowed = "move"; }}
            onDragOver={(e) => { e.preventDefault(); if (glisse !== null && glisse !== i) { deplacer(glisse, i); setGlisse(i); } }}
            onDragEnd={() => setGlisse(null)}>
            <FaGripVertical className="at-muted" style={{ cursor: "grab", flexShrink: 0 }} />
            <span className="at-muted" style={{ width: 22, textAlign: "right", flexShrink: 0 }}>{i + 1}</span>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              <b>{a.designation}</b>{a.code ? <span className="at-muted"> · {a.code}</span> : null}
            </span>
            <span className="at-muted" style={{ flexShrink: 0 }}>{tnd(a.prix)}</span>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" aria-label="Monter" title="Monter" disabled={i === 0} onClick={() => deplacer(i, i - 1)}><FaArrowUp size={10} /></button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" aria-label="Descendre" title="Descendre" disabled={i === liste.length - 1} onClick={() => deplacer(i, i + 1)}><FaArrowDown size={10} /></button>
            <button type="button" className="btn-modern btn-modern-outline btn-sm" aria-label="Retirer" title="Retirer de la grille" onClick={() => retirer(i)}><FaTimes size={10} /></button>
          </div>
        ))}
      </div>
    </FormModal>
  );
};

export default GrilleComptoirModal;
