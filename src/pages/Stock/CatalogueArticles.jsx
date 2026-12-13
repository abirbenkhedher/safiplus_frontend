import { useState } from "react";
import { FaPlus, FaPen, FaTrash, FaArrowsAlt, FaArchive, FaBoxOpen, FaSitemap, FaLink } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { useCatalogue } from "../../hooks/useCatalogue";
import {
  setCatalogueParametres, createNoeudCatalogue, updateNoeudCatalogue, deleteNoeudCatalogue, rattacherNoeuds,
} from "../../api/catalogue";
import { Alert, IconBtn, FormModal, Field } from "../../components/atelier/ui";
import { errMsg } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";

// ============================================================
// ✅ §2.3 RAYONS & FAMILLES D'ARTICLES (à la manière de Sage) — cahier déc. 2026 Partie III :
//   Rayon › Famille › Catégorie › Sous-catégorie ; plusieurs familles rattachées d'un coup à un rayon
//   Arbre libre, facultatif, 4 niveaux au plus, pour des statistiques détaillées :
//   Chargeurs › Type C › Inkax › 20W. Les noms des niveaux sont au choix de la société.
// ============================================================
const MAX = 4;

const CatalogueArticles = () => {
  const { isAdmin, hasPermission } = useAuth();
  const peutGerer = hasPermission("stock");
  const { actif, niveaux, noeuds, recharger } = useCatalogue();
  const [msg, setMsg] = useState(null);
  const [reglage, setReglage] = useState(null); // { actif, niveaux } en cours de modification
  const [deplacer, setDeplacer] = useState(null); // { noeud, parent }
  const [coches, setCoches] = useState(() => new Set()); // niveaux cochés (rattachement groupé)
  const [rattacher, setRattacher] = useState(null); // { parent }
  const cocher = (id) => setCoches((c) => { const x = new Set(c); if (x.has(id)) x.delete(id); else x.add(id); return x; });

  const run = async (fn, ok) => {
    try { const r = await fn(); setMsg({ type: "success", text: r?.data?.message || ok }); recharger(); return true; } catch (e) { setMsg({ text: errMsg(e) }); return false; }
  };
  const nomNiveau = (n) => niveaux[n - 1] || `Niveau ${n}`;
  const ajouter = async (parent) => {
    const niveau = parent ? parent.niveau + 1 : 1;
    const nom = await demander({ title: `Nouveau : ${nomNiveau(niveau)}`, message: parent ? `Sous « ${parent.chemin} »` : "Premier niveau du catalogue", label: "Nom", placeholder: niveau === 1 ? "Ex. : Chargeurs" : "" });
    if (nom) run(() => createNoeudCatalogue({ nom, parent: parent?._id || null }));
  };
  const renommer = async (n) => {
    const nom = await demander({ title: "Renommer", label: "Nom", defaultValue: n.nom });
    if (nom && nom !== n.nom) run(() => updateNoeudCatalogue(n._id, { nom }), "Renommé");
  };
  const supprimer = async (n) => {
    if (await confirmer({ message: `Supprimer « ${n.chemin} » ?`, variant: "danger", confirmText: "Supprimer" })) run(() => deleteNoeudCatalogue(n._id));
  };

  // Profondeur du sous-arbre (pour proposer seulement les destinations possibles)
  const profondeur = (n) => Math.max(0, ...noeuds.filter((x) => (x.ancetres || []).map(String).includes(String(n._id))).map((x) => x.niveau - n.niveau));
  const destinations = (n) => noeuds.filter((p) => p.isActive !== false
    && String(p._id) !== String(n._id) && !(p.ancetres || []).map(String).includes(String(n._id))
    && p.niveau + 1 + profondeur(n) <= MAX);
  // Rattachement groupé : destinations valables pour TOUS les niveaux cochés
  const choisis = noeuds.filter((n) => coches.has(String(n._id)));
  const destinationsGroupe = noeuds.filter((p) => choisis.length && choisis.every((n) => destinations(n).some((d) => String(d._id) === String(p._id))));
  const lancerRattachement = async () => {
    try {
      const r = await rattacherNoeuds([...coches], rattacher.parent);
      const refus = r.data.data.refus || [];
      setMsg({ type: refus.length ? "warning" : "success", text: r.data.message + (refus.length ? ` — ${refus.map((x) => `${x.nom} : ${x.message}`).join(" ; ")}` : "") });
      setRattacher(null); setCoches(new Set()); recharger();
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };

  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />

      {/* Réglage de la société */}
      <div className="card-modern p-3 mb-3">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <b><FaSitemap /> Rayons & familles d'articles : {actif ? "activé" : "désactivé"}</b>
            <div className="at-muted" style={{ fontSize: 13 }}>
              Facultatif. Classez vos articles sur 4 niveaux au plus ({niveaux.join(" › ")}) pour des statistiques détaillées : par exemple tout le rayon « SILICONE », ou seulement « Silicone Samsung ». Indépendant des familles et catégories de l'atelier (réparations).
            </div>
          </div>
          {isAdmin() && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setReglage({ actif, niveaux: [...niveaux] })}>Régler</button>}
        </div>
      </div>

      {actif && (
        <>
          <div className="d-flex justify-content-between align-items-center mb-2">
            <div className="at-card-title" style={{ margin: 0 }}>Classement</div>
            <div className="d-flex gap-2 flex-wrap">
              {peutGerer && coches.size > 0 && (
                <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setRattacher({ parent: "" })}>
                  <FaLink /> Rattacher la sélection ({coches.size}) à…
                </button>
              )}
              {peutGerer && <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => ajouter(null)}><FaPlus /> {nomNiveau(1)}</button>}
            </div>
          </div>
          {noeuds.length === 0 ? (
            <div className="at-hint" style={{ fontStyle: "normal" }}>Rien n'est encore classé. Commencez par un {nomNiveau(1).toLowerCase()}, par exemple « SILICONE », « BATTERIES », « GLASS NANO ».</div>
          ) : (
            <div className="card-modern">
              {noeuds.map((n) => (
                <div key={n._id} className="d-flex align-items-center justify-content-between gap-2 px-3 py-2" style={{ borderBottom: "1px solid var(--gray-100)", opacity: n.isActive === false ? 0.5 : 1 }}>
                  <div style={{ paddingLeft: (n.niveau - 1) * 26, minWidth: 0 }}>
                    {peutGerer && (
                      <input type="checkbox" className="me-2" aria-label={`Sélectionner ${n.nom}`} checked={coches.has(String(n._id))} onChange={() => cocher(String(n._id))} />
                    )}
                    <span style={{ fontWeight: n.niveau === 1 ? 700 : 500 }}>{n.niveau > 1 ? "└ " : ""}{n.nom}</span>
                    <span className="at-muted" style={{ fontSize: 12 }}> · {nomNiveau(n.niveau)}{n.articlesTotal ? ` · ${n.articlesTotal} article(s)` : ""}{n.isActive === false ? " · archivé" : ""}</span>
                  </div>
                  {peutGerer && (
                    <div className="at-actions" style={{ flexShrink: 0 }}>
                      {n.niveau < MAX && n.isActive !== false && <IconBtn title={`Ajouter : ${nomNiveau(n.niveau + 1)}`} onClick={() => ajouter(n)}><FaPlus /></IconBtn>}
                      <IconBtn title="Renommer" onClick={() => renommer(n)}><FaPen /></IconBtn>
                      <IconBtn title="Déplacer" onClick={() => setDeplacer({ noeud: n, parent: n.parent ? String(n.parent) : "" })}><FaArrowsAlt /></IconBtn>
                      <IconBtn title={n.isActive === false ? "Désarchiver" : "Archiver (plus proposé dans les fiches ; familles, articles et statistiques conservés)"} onClick={() => run(() => updateNoeudCatalogue(n._id, { isActive: n.isActive === false }), n.isActive === false ? "Désarchivé" : "Archivé")}>
                        {n.isActive === false ? <FaBoxOpen /> : <FaArchive />}
                      </IconBtn>
                      <IconBtn title="Supprimer (seulement s'il est vide)" tone="danger" onClick={() => supprimer(n)}><FaTrash /></IconBtn>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
            Regrouper des familles existantes : créez le {nomNiveau(1).toLowerCase()}, cochez les familles, puis « Rattacher la sélection ». Classez vos articles depuis la fiche (champ « Catalogue ») ou en groupe depuis la liste du stock (sélection → « Classer dans… »). Rien n'est perdu : références, codes-barres, stocks, CMUP, prix et historique restent sur l'article.
          </div>
        </>
      )}

      {reglage && (
        <FormModal show title="Rayons & familles d'articles" busy={false} onClose={() => setReglage(null)}
          onSubmit={async () => { if (await run(() => setCatalogueParametres(reglage))) setReglage(null); }}>
          <label className="d-flex align-items-center gap-2 mb-3" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={reglage.actif} onChange={(e) => setReglage({ ...reglage, actif: e.target.checked })} />
            Utiliser le catalogue (champ « Catalogue » dans les fiches, statistiques par catalogue)
          </label>
          <div className="row g-2">
            {reglage.niveaux.map((v, i) => (
              <Field key={i} label={`Nom du niveau ${i + 1}`} col="col-6">
                <input className="form-control-modern" value={v} onChange={(e) => setReglage({ ...reglage, niveaux: reglage.niveaux.map((x, j) => (j === i ? e.target.value : x)) })} />
              </Field>
            ))}
          </div>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Par défaut : Rayon / Famille / Catégorie / Sous-catégorie (un client habitué à Sage peut écrire « Famille centralisatrice »). Désactiver le classement ne supprime rien.</div>
        </FormModal>
      )}

      {rattacher && (
        <FormModal show title={`Rattacher ${coches.size} niveau(x)`} submitLabel="Rattacher" busy={false} onClose={() => setRattacher(null)} onSubmit={lancerRattachement}>
          <div className="at-muted mb-2" style={{ fontSize: 13 }}>{choisis.map((n) => n.chemin).join(" · ")}</div>
          <Field label="Sous">
            <select className="form-control-modern" value={rattacher.parent} onChange={(e) => setRattacher({ parent: e.target.value })}>
              <option value="">(premier niveau — retirer de leur {nomNiveau(1).toLowerCase()})</option>
              {destinationsGroupe.map((p) => <option key={p._id} value={p._id}>{p.chemin}</option>)}
            </select>
          </Field>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
            Chaque famille garde ses catégories et ses articles. Une famille n'appartient qu'à un seul {nomNiveau(1).toLowerCase()} : le total d'un {nomNiveau(1).toLowerCase()} ne compte jamais deux fois la même vente.
          </div>
        </FormModal>
      )}

      {deplacer && (
        <FormModal show title={`Déplacer « ${deplacer.noeud.chemin} »`} submitLabel="Déplacer" busy={false} onClose={() => setDeplacer(null)}
          onSubmit={async () => { if (await run(() => updateNoeudCatalogue(deplacer.noeud._id, { parent: deplacer.parent || null }), "Déplacé")) setDeplacer(null); }}>
          <Field label="Nouvel emplacement">
            <select className="form-control-modern" value={deplacer.parent} onChange={(e) => setDeplacer({ ...deplacer, parent: e.target.value })}>
              <option value="">(premier niveau)</option>
              {destinations(deplacer.noeud).map((p) => <option key={p._id} value={p._id}>{p.chemin}</option>)}
            </select>
          </Field>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Tout ce qui est en dessous suit. Les articles restent classés au même endroit.</div>
        </FormModal>
      )}
    </>
  );
};

export default CatalogueArticles;
