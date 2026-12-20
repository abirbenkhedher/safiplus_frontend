import { useCallback, useEffect, useMemo, useState } from "react";
import { FaPlus, FaPen, FaTrash, FaArrowsAlt, FaArchive, FaBoxOpen, FaSitemap, FaFolder, FaFolderOpen, FaInbox, FaTimes, FaLink } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { useCatalogue } from "../../hooks/useCatalogue";
import { getStock } from "../../api/stock";
import {
  setCatalogueParametres, createNoeudCatalogue, updateNoeudCatalogue, deleteNoeudCatalogue, classerArticles, rattacherNoeuds,
} from "../../api/catalogue";
import { Alert, IconBtn, FormModal, Field } from "../../components/atelier/ui";
import { errMsg } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";
import Pagination from "../../components/common/Pagination";
import { usePagination } from "../../utils/pagination";

// ============================================================
// ✅ CLASSEMENT DES ARTICLES : Collection › Famille › Catégorie › Sous-catégorie (commun à la société)
//   - un article se range à N'IMPORTE QUEL niveau (directement sous une collection, une famille…)
//   - à gauche l'arbre (cases à cocher : déplacer plusieurs niveaux d'un coup) ; à droite les articles
//   - « Ajouter des articles » : recherche + cases à cocher
//   - « Déplacer » / « Retirer » un article ou une sélection
//   L'administrateur range aussi les fiches de MÊME RÉFÉRENCE des autres boutiques.
//   Stock, prix, références et historique ne changent jamais.
// ============================================================
const AUCUN = "aucun";
const MAX = 4;

const CatalogueArticles = () => {
  const { isAdmin, hasPermission } = useAuth();
  const peutGerer = hasPermission("stock");
  const toutesBoutiques = isAdmin();
  const { actif, niveaux, noeuds, recharger } = useCatalogue();
  const nomNiveau = (n) => niveaux[n - 1] || `Niveau ${n}`;
  const [cochesNoeuds, setCochesNoeuds] = useState(() => new Set()); // niveaux cochés (déplacement groupé)
  const [groupe, setGroupe] = useState(null); // { parent }
  const [msg, setMsg] = useState(null);
  const [reglage, setReglage] = useState(null);
  const [choix, setChoix] = useState(null); // id du nœud affiché, ou AUCUN
  const [articles, setArticles] = useState([]);
  const [charge, setCharge] = useState(false);
  const [coches, setCoches] = useState(() => new Set());
  const [ajout, setAjout] = useState(false);
  const [deplacer, setDeplacer] = useState(null); // { ids: [], cible: "" }
  const [deplacerNoeud, setDeplacerNoeud] = useState(null); // { noeud, parent }

  const categories = noeuds.filter((n) => n.niveau === 1);
  // Destinations possibles d'un niveau déplacé (sans dépasser 4 niveaux, jamais en lui-même)
  const profondeur = (n) => Math.max(0, ...noeuds.filter((x) => (x.ancetres || []).map(String).includes(String(n._id))).map((x) => x.niveau - n.niveau));
  const destinations = (n) => noeuds.filter((p) => p.isActive !== false && String(p._id) !== String(n._id)
    && !(p.ancetres || []).map(String).includes(String(n._id)) && p.niveau + 1 + profondeur(n) <= MAX);
  const choisisNoeuds = noeuds.filter((n) => cochesNoeuds.has(String(n._id)));
  const destinationsGroupe = noeuds.filter((p) => choisisNoeuds.length && choisisNoeuds.every((n) => destinations(n).some((d) => String(d._id) === String(p._id))));
  const cocherNoeud = (id) => setCochesNoeuds((c) => { const x = new Set(c); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const lancerGroupe = async () => {
    try {
      const r = await rattacherNoeuds([...cochesNoeuds], groupe.parent || null);
      const refus = r.data.data.refus || [];
      setMsg({ type: refus.length ? "warning" : "success", text: r.data.message + (refus.length ? ` — ${refus.map((x) => `${x.nom} : ${x.message}`).join(" ; ")}` : "") });
      setGroupe(null); setCochesNoeuds(new Set()); recharger(); chargerArticles();
    } catch (e) { setMsg({ text: errMsg(e) }); }
  };
  const noeudChoisi = noeuds.find((n) => String(n._id) === String(choix)) || null;
  const actifs = noeuds.filter((n) => n.isActive !== false);

  const run = async (fn, ok) => {
    try { const r = await fn(); setMsg({ type: "success", text: r?.data?.message || ok }); recharger(); return true; } catch (e) { setMsg({ text: errMsg(e) }); return false; }
  };

  const chargerArticles = useCallback(() => {
    if (!choix) { setArticles([]); return; }
    setCharge(true);
    getStock({ catalogue: choix }).then((r) => setArticles((r.data.data || []).filter((a) => a.usage !== "occasion"))).catch((e) => setMsg({ text: errMsg(e) }))
      .finally(() => setCharge(false));
  }, [choix]);
  useEffect(() => { setCoches(new Set()); chargerArticles(); }, [chargerArticles]);
  useEffect(() => { if (!choix && categories.length) setChoix(String(categories[0]._id)); }, [categories.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Catégories ----------
  const ajouterNoeud = async (parent) => {
    const niveau = parent ? parent.niveau + 1 : 1;
    const nom = await demander({ title: `Nouveau : ${nomNiveau(niveau)}`, message: parent ? `Dans « ${parent.chemin} »` : "", label: "Nom", placeholder: ["Ex. : ACCESSOIRES", "Ex. : Chargeurs", "Ex. : Type C", "Ex. : 20W"][niveau - 1] });
    if (nom) run(() => createNoeudCatalogue({ nom, parent: parent?._id || null }));
  };
  // ✅ §2.8 Taux de TVA du niveau (vide = celui du niveau au-dessus / non renseigné)
  const changerTva = async (n) => {
    const v = await demander({
      title: `TVA de « ${n.chemin} »`, label: "Taux (%) — vide = celui du niveau au-dessus",
      message: "Les articles qui suivent leur catégorie prendront ce taux. Les exceptions mises à la main et les factures déjà validées ne changent pas.",
      defaultValue: n.tauxTVA ?? "", required: false,
    });
    if (v === null) return;
    const taux = String(v).trim() === "" ? null : Number(String(v).replace(",", "."));
    try {
      await updateNoeudCatalogue(n._id, { tauxTVA: taux });
    } catch (e) {
      if (e?.response?.data?.code !== "TVA_CONFIRMATION") { setMsg({ text: errMsg(e) }); return; }
      if (!(await confirmer({ title: "Mettre à jour les articles", message: e.response.data.message, confirmText: "Confirmer" }))) return;
      try { await updateNoeudCatalogue(n._id, { tauxTVA: taux, confirmerTva: true }); } catch (e2) { setMsg({ text: errMsg(e2) }); return; }
    }
    setMsg({ type: "success", text: `TVA de « ${n.chemin} » : ${taux === null ? "héritée du niveau au-dessus" : `${taux} %`}` });
    recharger();
  };
  const renommer = async (n) => {
    const nom = await demander({ title: "Renommer", label: "Nom", defaultValue: n.nom });
    if (nom && nom !== n.nom) run(() => updateNoeudCatalogue(n._id, { nom }), "Renommé");
  };
  const supprimer = async (n) => {
    if (await confirmer({ message: `Supprimer « ${n.chemin} » ?`, variant: "danger", confirmText: "Supprimer" })) {
      if (await run(() => deleteNoeudCatalogue(n._id))) if (String(choix) === String(n._id)) setChoix(null);
    }
  };

  // ---------- Articles ----------
  const ranger = async (ids, cible, texteOk) => {
    if (!ids.length) return false;
    const ok = await run(() => classerArticles(ids, cible || null, toutesBoutiques), texteOk);
    if (ok) { setCoches(new Set()); chargerArticles(); }
    return ok;
  };
  const cocher = (id) => setCoches((c) => { const x = new Set(c); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const tousCoches = articles.length > 0 && articles.every((a) => coches.has(String(a._id)));
  const pgArticles = usePagination(articles);

  const Ligne = ({ n }) => {
    const sel = String(choix) === String(n._id);
    return (
      <div className="d-flex align-items-center justify-content-between gap-2 px-2 py-1"
        style={{ borderRadius: 8, background: sel ? "var(--primary-50, #ecfdf5)" : undefined, opacity: n.isActive === false ? 0.5 : 1, cursor: "pointer" }}
        onClick={() => setChoix(String(n._id))}>
        <div style={{ minWidth: 0, flex: 1, paddingLeft: (n.niveau - 1) * 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={`${n.chemin} (${nomNiveau(n.niveau)})`}>
          {peutGerer && <input type="checkbox" className="me-1" aria-label={`Cocher ${n.nom}`} checked={cochesNoeuds.has(String(n._id))} onClick={(e) => e.stopPropagation()} onChange={() => cocherNoeud(String(n._id))} />}
          {n.niveau === 1 ? (sel ? <FaFolderOpen /> : <FaFolder />) : "└ "}{" "}
          <span style={{ fontWeight: n.niveau === 1 ? 700 : n.niveau === 2 ? 600 : 400 }}>{n.nom}</span>
          <span className="at-muted" style={{ fontSize: 11.5 }}> · {nomNiveau(n.niveau)} · {n.articlesTotal || 0}{n.isActive === false ? " · archivé" : ""}</span>
          {n.tauxTVA !== null && n.tauxTVA !== undefined && <span className="badge-modern badge-modern-info ms-1" style={{ fontSize: 10.5 }} title="Taux de TVA de ce niveau (hérité vers le bas)">TVA {n.tauxTVA} %</span>}
        </div>
        {peutGerer && (
          <div className="at-actions" style={{ flexShrink: 0, flexWrap: "nowrap", display: "flex", gap: 2 }} onClick={(e) => e.stopPropagation()}>
            {n.niveau < MAX && n.isActive !== false && <IconBtn title={`Ajouter : ${nomNiveau(n.niveau + 1)}`} onClick={() => ajouterNoeud(n)}><FaPlus /></IconBtn>}
            <IconBtn title="Renommer" onClick={() => renommer(n)}><FaPen /></IconBtn>
            <IconBtn title="Taux de TVA de ce niveau (§2.8)" onClick={() => changerTva(n)}><span style={{ fontSize: 10.5, fontWeight: 700 }}>%</span></IconBtn>
            <IconBtn title="Déplacer (sous un autre niveau)" onClick={() => setDeplacerNoeud({ noeud: n, parent: n.parent ? String(n.parent) : "" })}><FaArrowsAlt /></IconBtn>
            <IconBtn title={n.isActive === false ? "Désarchiver" : "Archiver (plus proposée dans les fiches ; articles et statistiques gardés)"} onClick={() => run(() => updateNoeudCatalogue(n._id, { isActive: n.isActive === false }), n.isActive === false ? "Désarchivée" : "Archivée")}>
              {n.isActive === false ? <FaBoxOpen /> : <FaArchive />}
            </IconBtn>
            <IconBtn title="Supprimer (seulement si elle est vide)" tone="danger" onClick={() => supprimer(n)}><FaTrash /></IconBtn>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="card-modern p-3 mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <b><FaSitemap /> Classement des articles : {actif ? "activé" : "désactivé"}</b>
          <div className="at-muted" style={{ fontSize: 13 }}>
            {niveaux.join(" › ")} : rangez un article à n'importe quel niveau (directement sous une collection, une famille, une catégorie ou une sous-catégorie). Cochez plusieurs niveaux pour les placer d'un coup sous un autre. Indépendant des familles et catégories de l'atelier (réparations).
          </div>
        </div>
        {isAdmin() && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setReglage({ actif })}>Régler</button>}
      </div>

      {actif && (
        <div className="row g-3">
          {/* Catégories */}
          <div className="col-12 col-xl-5">
            <div className="card-modern p-2">
              <div className="d-flex justify-content-between align-items-center px-2 py-1 gap-2 flex-wrap">
                <b>Classement</b>
                <div className="d-flex gap-1 flex-wrap">
                  {peutGerer && cochesNoeuds.size > 0 && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setGroupe({ parent: "" })}><FaLink /> Placer la sélection ({cochesNoeuds.size}) sous…</button>}
                  {peutGerer && <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => ajouterNoeud(null)}><FaPlus /> {nomNiveau(1)}</button>}
                </div>
              </div>
              {noeuds.length === 0 && <div className="at-muted p-2">Rien encore : commencez par « + {nomNiveau(1)} » (ex. ACCESSOIRES), puis ajoutez familles, catégories, sous-catégories.</div>}
              {noeuds.map((n) => <Ligne key={n._id} n={n} />)}
              <div className="d-flex align-items-center gap-2 px-2 py-1 mt-1"
                style={{ borderRadius: 8, cursor: "pointer", background: choix === AUCUN ? "var(--primary-50, #ecfdf5)" : undefined, borderTop: "1px solid var(--gray-100)" }}
                onClick={() => setChoix(AUCUN)}>
                <FaInbox /> <span>Articles non classés</span>
              </div>
            </div>
          </div>

          {/* Articles de la catégorie choisie */}
          <div className="col-12 col-xl-7">
            <div className="card-modern p-3">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <div>
                  <b style={{ fontSize: 16 }}>{choix === AUCUN ? "Articles non classés" : noeudChoisi?.chemin || "Choisissez une catégorie"}</b>
                  <span className="at-muted"> · {articles.length} article(s){noeudChoisi?.niveau < MAX ? " (niveaux en dessous compris)" : ""}</span>
                </div>
                {peutGerer && choix && (
                  <div className="d-flex gap-2 flex-wrap">
                    {/* ✅ Ajouter le niveau en dessous (ex. une sous-catégorie dans la catégorie choisie) */}
                    {noeudChoisi && noeudChoisi.niveau < MAX && noeudChoisi.isActive !== false && (
                      <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => ajouterNoeud(noeudChoisi)}><FaPlus /> {nomNiveau(noeudChoisi.niveau + 1)}</button>
                    )}
                    {choix !== AUCUN && noeudChoisi?.isActive !== false && <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setAjout(true)}><FaPlus /> Ajouter des articles</button>}
                    {coches.size > 0 && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setDeplacer({ ids: [...coches], cible: "" })}><FaArrowsAlt /> Déplacer ({coches.size})</button>}
                    {coches.size > 0 && choix !== AUCUN && <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => ranger([...coches], null, "Retiré(s)")}><FaTimes /> Retirer ({coches.size})</button>}
                  </div>
                )}
              </div>
              {charge ? <div className="at-muted">Chargement…</div> : articles.length === 0 ? (
                <div className="at-muted">{choix === AUCUN ? "Tous les articles sont classés." : "Aucun article ici : « Ajouter des articles »."}</div>
              ) : (
                <div className="table-responsive">
                  <table className="at-table">
                    <thead>
                      <tr>
                        {peutGerer && <th style={{ width: 30 }}><input type="checkbox" aria-label="Tout cocher" checked={tousCoches} onChange={() => setCoches(tousCoches ? new Set() : new Set(articles.map((a) => String(a._id))))} /></th>}
                        <th>Référence</th><th>Désignation</th>{noeudChoisi?.niveau < MAX && <th>Rangé dans</th>}<th className="text-end">Stock</th>{peutGerer && <th />}
                      </tr>
                    </thead>
                    <tbody>
                      {pgArticles.visibles.map((a) => (
                        <tr key={a._id}>
                          {peutGerer && <td><input type="checkbox" aria-label={`Cocher ${a.designation || a.reference}`} checked={coches.has(String(a._id))} onChange={() => cocher(String(a._id))} /></td>}
                          <td><b>{a.reference || a.code || "—"}</b></td>
                          <td>{a.designation || [a.typeArticle?.nom, a.marque?.nom, a.modele?.nom].filter(Boolean).join(" ")}</td>
                          {noeudChoisi?.niveau < MAX && <td className="at-muted" style={{ fontSize: 12.5 }}>{a.catalogue?.chemin || "—"}</td>}
                          <td className="text-end">{a.quantite}</td>
                          {peutGerer && (
                            <td className="text-end" style={{ whiteSpace: "nowrap" }}>
                              <IconBtn title="Déplacer dans une autre catégorie / sous-catégorie" onClick={() => setDeplacer({ ids: [String(a._id)], cible: "" })}><FaArrowsAlt /></IconBtn>
                              {choix !== AUCUN && <IconBtn title="Retirer (non classé)" tone="danger" onClick={() => ranger([String(a._id)], null, "Retiré")}><FaTimes /></IconBtn>}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Pagination pagination={pgArticles} />
                </div>
              )}
              {toutesBoutiques && <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Ranger, déplacer ou retirer un article s'applique aussi à ses fiches de même référence dans vos autres boutiques. Stock, prix, références et historique ne changent pas.</div>}
            </div>
          </div>
        </div>
      )}

      {ajout && noeudChoisi && (
        <AjoutArticles noeud={noeudChoisi} onClose={() => setAjout(false)}
          onAjout={async (ids) => { if (await ranger(ids, noeudChoisi._id, `${ids.length} article(s) ajouté(s) à « ${noeudChoisi.chemin} »`)) setAjout(false); }} />
      )}

      {deplacer && (
        <FormModal show title={`Déplacer ${deplacer.ids.length} article(s)`} submitLabel="Déplacer" busy={false} onClose={() => setDeplacer(null)}
          onSubmit={async () => {
            const cible = deplacer.cible === AUCUN ? null : deplacer.cible;
            if (deplacer.cible === "") { setMsg({ text: "Choisissez la catégorie ou la sous-catégorie" }); return; }
            const nom = cible ? noeuds.find((n) => String(n._id) === cible)?.chemin : "non classés";
            if (await ranger(deplacer.ids, cible, `Déplacé(s) dans « ${nom} »`)) setDeplacer(null);
          }}>
          <Field label="Vers">
            <select className="form-control-modern" autoFocus value={deplacer.cible} onChange={(e) => setDeplacer({ ...deplacer, cible: e.target.value })}>
              <option value="">— Choisir —</option>
              {actifs.map((n) => <option key={n._id} value={n._id}>{"  ".repeat(n.niveau - 1)}{n.chemin} ({nomNiveau(n.niveau)})</option>)}
              <option value={AUCUN}>(Non classé)</option>
            </select>
          </Field>
        </FormModal>
      )}

      {deplacerNoeud && (
        <FormModal show title={`Déplacer « ${deplacerNoeud.noeud.chemin} »`} submitLabel="Déplacer" busy={false} onClose={() => setDeplacerNoeud(null)}
          onSubmit={async () => { if (await run(() => updateNoeudCatalogue(deplacerNoeud.noeud._id, { parent: deplacerNoeud.parent || null }), "Déplacée")) setDeplacerNoeud(null); }}>
          <Field label="Sous">
            <select className="form-control-modern" value={deplacerNoeud.parent} onChange={(e) => setDeplacerNoeud({ ...deplacerNoeud, parent: e.target.value })}>
              <option value="">(premier niveau : {nomNiveau(1).toLowerCase()})</option>
              {destinations(deplacerNoeud.noeud).map((p) => <option key={p._id} value={p._id}>{p.chemin} ({nomNiveau(p.niveau)})</option>)}
            </select>
          </Field>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Tout ce qui est en dessous suit, avec ses articles. Quatre niveaux au plus.</div>
        </FormModal>
      )}

      {groupe && (
        <FormModal show title={`Placer ${cochesNoeuds.size} élément(s) sous…`} submitLabel="Placer" busy={false} onClose={() => setGroupe(null)} onSubmit={lancerGroupe}>
          <div className="at-muted mb-2" style={{ fontSize: 13 }}>{choisisNoeuds.map((n) => n.chemin).join(" · ")}</div>
          <Field label="Sous">
            <select className="form-control-modern" autoFocus value={groupe.parent} onChange={(e) => setGroupe({ parent: e.target.value })}>
              <option value="">(premier niveau : {nomNiveau(1).toLowerCase()})</option>
              {destinationsGroupe.map((p) => <option key={p._id} value={p._id}>{p.chemin} ({nomNiveau(p.niveau)})</option>)}
            </select>
          </Field>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Chacun garde ce qu'il contient (niveaux en dessous et articles). Seules les destinations possibles pour tous sont proposées (quatre niveaux au plus).</div>
        </FormModal>
      )}

      {reglage && (
        <FormModal show title="Classement des articles" busy={false} onClose={() => setReglage(null)}
          onSubmit={async () => { if (await run(() => setCatalogueParametres({ actif: reglage.actif }))) setReglage(null); }}>
          <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
            <input type="checkbox" checked={reglage.actif} onChange={(e) => setReglage({ actif: e.target.checked })} />
            Utiliser le classement des articles (champ dans les fiches, statistiques par collection / famille…)
          </label>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Désactiver ne supprime rien.</div>
        </FormModal>
      )}
    </>
  );
};

/** Fenêtre « Ajouter des articles » : recherche + cases à cocher. */
const AjoutArticles = ({ noeud, onClose, onAjout }) => {
  const [search, setSearch] = useState("");
  const [nonClasses, setNonClasses] = useState(true);
  const [liste, setListe] = useState([]);
  const [coches, setCoches] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      getStock({ ...(search.trim() ? { search: search.trim() } : {}), ...(nonClasses ? { catalogue: AUCUN } : {}) })
        .then((r) => setListe((r.data.data || []).filter((a) => a.usage !== "occasion" && String(a.catalogue?._id || a.catalogue || "") !== String(noeud._id))))
        .catch(() => setListe([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, nonClasses, noeud._id]);
  const visibles = useMemo(() => liste.slice(0, 300), [liste]);
  const cocher = (id) => setCoches((c) => { const x = new Set(c); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const tous = visibles.length > 0 && visibles.every((a) => coches.has(String(a._id)));
  return (
    <FormModal show size="lg" title={`Ajouter des articles à « ${noeud.chemin} »`} submitLabel={`Ajouter (${coches.size})`} busy={busy} onClose={onClose}
      onSubmit={async () => { setBusy(true); await onAjout([...coches]); setBusy(false); }}>
      <div className="d-flex gap-2 flex-wrap align-items-center mb-2">
        <input className="form-control-modern" style={{ flex: "1 1 260px" }} autoFocus placeholder="Référence, code-barres ou nom…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="d-flex align-items-center gap-2" style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={nonClasses} onChange={(e) => setNonClasses(e.target.checked)} /> Seulement les non classés
        </label>
      </div>
      <div style={{ maxHeight: 380, overflowY: "auto" }}>
        <table className="at-table">
          <thead>
            <tr>
              <th style={{ width: 30 }}><input type="checkbox" aria-label="Tout cocher" checked={tous} onChange={() => setCoches(tous ? new Set() : new Set(visibles.map((a) => String(a._id))))} /></th>
              <th>Référence</th><th>Désignation</th><th>Actuellement</th><th className="text-end">Stock</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((a) => (
              <tr key={a._id} onClick={() => cocher(String(a._id))} style={{ cursor: "pointer" }}>
                <td><input type="checkbox" checked={coches.has(String(a._id))} onChange={() => cocher(String(a._id))} onClick={(e) => e.stopPropagation()} aria-label={`Cocher ${a.designation || a.reference}`} /></td>
                <td><b>{a.reference || a.code || "—"}</b></td>
                <td>{a.designation || [a.typeArticle?.nom, a.marque?.nom, a.modele?.nom].filter(Boolean).join(" ")}</td>
                <td className="at-muted" style={{ fontSize: 12.5 }}>{a.catalogue?.chemin || "non classé"}</td>
                <td className="text-end">{a.quantite}</td>
              </tr>
            ))}
            {visibles.length === 0 && <tr><td colSpan={5} className="at-muted">Aucun article trouvé.</td></tr>}
          </tbody>
        </table>
      </div>
      {liste.length > visibles.length && <div className="at-muted mt-1" style={{ fontSize: 12 }}>{liste.length - visibles.length} autre(s) : précisez la recherche.</div>}
      <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Un article déjà rangé ailleurs y est déplacé (un article n'est rangé qu'à un seul endroit).</div>
    </FormModal>
  );
};

export default CatalogueArticles;
