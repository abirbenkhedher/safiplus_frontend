import { useEffect, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaPlus, FaEdit, FaBan, FaTruck, FaSearch, FaEye } from "react-icons/fa";
import { getFournisseurs, createFournisseur, updateFournisseur, deleteFournisseur, getProchaineReferenceFournisseur, getComptesFournisseurs } from "../../api/atelier";
import CompteFournisseur from "./CompteFournisseur";
import { dt, jour } from "../../utils/compteReleve";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Alert, Table, FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { errMsg } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
const EMPTY = { reference: "", nom: "", telephone: "", email: "", adresse: "", matriculeFiscal: "", observation: "" };
// ✅ Cahier V1.9 §11 : « Reste à payer » = crédit libre ; filtres du compte
const FILTRE_COMPTE = { compte: "", montantMin: "", boutique: "", tri: "", echeanceAu: "" };
const ETATS_COMPTE = { credit: "Crédit libre", retard: "En retard", titres: "Couvert par titres", avance: "Avance", solde: "Soldé" };
const garderCompte = (c, q) => {
  if (!c) return !q.compte && !q.montantMin && !q.echeanceAu;
  const f = q.compte;
  if (f === "credit" && !(c.creditLibre > 0)) return false;
  if (f === "nul" && c.creditLibre !== 0) return false;
  if (f === "solde" && (c.creditLibre !== 0 || c.traites !== 0 || c.cheques !== 0)) return false;
  if (f === "traite" && !(c.traites > 0)) return false;
  if (f === "cheque" && !(c.cheques > 0)) return false;
  if (f === "retard" && !(c.echu > 0)) return false;
  if (f === "avance" && !(c.avance > 0)) return false;
  if (q.montantMin !== "" && c.creditLibre < Number(q.montantMin)) return false;
  if (q.echeanceAu && !(c.echu > 0) && !(c.prochaineEcheance && new Date(c.prochaineEcheance) <= new Date(`${q.echeanceAu}T23:59:59`))) return false;
  return true;
};
const FIELDS = [["reference", "Référence"], ["nom", "Nom *"], ["telephone", "Téléphone"], ["email", "Email"], ["matriculeFiscal", "Matricule fiscal"], ["adresse", "Adresse"], ["observation", "Observation"]];

const Fournisseurs = () => {
  const { hasPermission, hasAnyPermission, orgBoutiques = [] } = useAuth();
  const canEdit = hasPermission("fournisseurs");
  const voitCompte = hasAnyPermission(["achats", "depenses"]);
  const [comptes, setComptes] = useState(null);
  const [fc, setFc] = useFiltreMemoire("fournisseurs:compte", FILTRE_COMPTE);
  const [compteOuvert, setCompteOuvert] = useState(null);
  const [versionCompte, setVersionCompte] = useState(0);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useFiltreMemoire("fournisseurs:search", "");
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState(null);

  const load = () => getFournisseurs().then((r) => setRows(r.data.data)).catch((e) => setMsg(errMsg(e)));
  // Nouveau fournisseur : la référence suivante est proposée (modifiable ; vide = attribuée à l'enregistrement)
  const nouveau = () => {
    setEdit({ ...EMPTY });
    getProchaineReferenceFournisseur()
      .then((r) => setEdit((e) => (e && !e._id && !e.reference ? { ...e, reference: r.data?.data?.reference || "" } : e)))
      .catch(() => {});
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!voitCompte) return undefined;
    let actif = true;
    getComptesFournisseurs(fc.boutique ? { boutique: fc.boutique } : {}).then((r) => { if (actif) setComptes(r.data.data.comptes); }).catch(() => { if (actif) setComptes(null); });
    return () => { actif = false; };
  }, [voitCompte, fc.boutique, versionCompte]);

  const save = async () => {
    try {
      if (edit._id) await updateFournisseur(edit._id, edit);
      else await createFournisseur(edit);
      setEdit(null);
      load();
    } catch (e) { setMsg(errMsg(e)); }
  };

  const q = search.trim().toLowerCase();
  // Ordre des références (001, 002…) ; fournisseurs sans référence à la fin, par nom
  const parRef = (a, b) => (!a.reference - !b.reference)
    || String(a.reference || "").localeCompare(String(b.reference || ""), "fr", { numeric: true })
    || String(a.nom).localeCompare(String(b.nom), "fr");
  const cpt = (r) => comptes?.[String(r._id)];
  const filtered = (q ? rows.filter((r) => `${r.reference || ""} ${r.nom} ${r.telephone} ${r.email}`.toLowerCase().includes(q)) : rows)
    .filter((r) => !comptes || garderCompte(cpt(r), fc)).slice()
    .sort((a, b) => (fc.tri && comptes ? ((cpt(fc.tri === "asc" ? a : b)?.creditLibre || 0) - (cpt(fc.tri === "asc" ? b : a)?.creditLibre || 0)) : 0) || parRef(a, b));
  const totalM = (k) => filtered.reduce((t, r) => t + Math.round((cpt(r)?.[k] || 0) * 1000), 0) / 1000;
  const filtreCompteActif = !!(fc.compte || fc.montantMin || fc.echeanceAu || fc.tri);

  return (
    <Page>
      <PageHeader icon={<FaTruck />} title="Fournisseurs" subtitle={`${rows.length} fournisseur(s) — partagés par toutes les boutiques`}>
        {canEdit && <button className="btn-modern btn-modern-primary" onClick={nouveau}><FaPlus /> Nouveau fournisseur</button>}
      </PageHeader>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <div className="card-modern at-filters">
        <div style={{ position: "relative", flex: 1, maxWidth: 400 }}>
          <FaSearch style={{ position: "absolute", left: 13, top: 14, color: "var(--gray-400)", fontSize: 13 }} />
          <input className="form-control-modern" style={{ paddingLeft: 36 }} placeholder="Rechercher un fournisseur (référence, nom…)" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {comptes && (
          <>
            <select className="form-control-modern" style={{ maxWidth: 210 }} value={fc.compte} onChange={(e) => setFc({ ...fc, compte: e.target.value })} aria-label="État du compte">
              <option value="">Tous les comptes</option><option value="credit">Crédit libre positif</option><option value="nul">Crédit libre nul</option>
              <option value="solde">Compte soldé</option><option value="traite">Avec traites à débiter</option><option value="cheque">Avec chèques à débiter</option>
              <option value="retard">En retard</option><option value="avance">Avec avance</option>
            </select>
            <input type="number" min="0" className="form-control-modern" style={{ maxWidth: 140 }} placeholder="Reste ≥ (DT)" value={fc.montantMin} onChange={(e) => setFc({ ...fc, montantMin: e.target.value })} />
            <div><input type="date" className="form-control-modern" title="Échéance au plus tard le" aria-label="Échéance au plus tard le" value={fc.echeanceAu} onChange={(e) => setFc({ ...fc, echeanceAu: e.target.value })} /></div>
            {orgBoutiques.length > 1 && (
              <select className="form-control-modern" style={{ maxWidth: 190 }} value={fc.boutique} onChange={(e) => setFc({ ...fc, boutique: e.target.value })} aria-label="Boutique">
                <option value="">Boutique connectée</option>
                {orgBoutiques.map((b) => <option key={b._id} value={b._id}>{b.nom}</option>)}
                <option value="toutes">Toutes les boutiques</option>
              </select>
            )}
            <select className="form-control-modern" style={{ maxWidth: 190 }} value={fc.tri} onChange={(e) => setFc({ ...fc, tri: e.target.value })} aria-label="Tri">
              <option value="">Tri par référence</option><option value="desc">Reste à payer décroissant</option><option value="asc">Reste à payer croissant</option>
            </select>
            {filtreCompteActif && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setFc({ ...FILTRE_COMPTE, boutique: fc.boutique })}>Effacer</button>}
          </>
        )}
      </div>
      {comptes && (
        <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
          <b>Reste à payer ({filtered.length} fournisseur{filtered.length > 1 ? "s" : ""}) : {dt(totalM("creditLibre"))} DT</b>
          {totalM("traites") + totalM("cheques") > 0 && <> · traites et chèques à débiter {dt(totalM("traites") + totalM("cheques"))} DT (détail dans le compte)</>}
          {" "}· double-clic sur un fournisseur : son compte détaillé.
        </div>
      )}
      <Table
        rows={filtered}
        empty="Aucun fournisseur"
        emptyGuide={{ texte: "Enregistrez vos fournisseurs pour les retrouver dans vos factures d'achat.", action: canEdit ? { label: "Nouveau fournisseur", onClick: nouveau } : null }}
        cols={[
          { label: "Réf.", render: (r) => r.reference || <span style={{ color: "var(--gray-400)" }}>—</span> },
          { label: "Nom", render: (r) => <b>{r.nom}</b> },
          { key: "telephone", label: "Téléphone" },
          comptes && { id: "reste", label: "Reste à payer", right: true, render: (r) => { const c = cpt(r); return c ? <span><b style={{ color: c.creditLibre > 0 ? "#dc2626" : undefined }}>{dt(c.creditLibre)}</b>{c.traites + c.cheques > 0 && <div className="at-muted" style={{ fontSize: 11.5 }}>+ {dt(c.traites + c.cheques)} en titres</div>}</span> : dt(0); } },
          comptes && { id: "achats", label: "Achats cumulés", right: true, masqueParDefaut: true, render: (r) => dt(cpt(r)?.achats || 0) },
          comptes && { id: "regle", label: "Réglé", right: true, masqueParDefaut: true, render: (r) => dt(cpt(r)?.regle || 0) },
          comptes && { id: "traites", label: "Traites", right: true, masqueParDefaut: true, render: (r) => dt(cpt(r)?.traites || 0) },
          comptes && { id: "cheques", label: "Chèques", right: true, masqueParDefaut: true, render: (r) => dt(cpt(r)?.cheques || 0) },
          comptes && { id: "engagement", label: "Engagement total", right: true, masqueParDefaut: true, render: (r) => dt(cpt(r)?.engagementTotal || 0) },
          comptes && { id: "dernierAchat", label: "Dernier achat", masqueParDefaut: true, render: (r) => jour(cpt(r)?.dernierAchat) },
          comptes && { id: "dernierReglement", label: "Dernier règlement", masqueParDefaut: true, render: (r) => jour(cpt(r)?.dernierReglement) },
          comptes && { id: "nbCredit", label: "Documents à crédit", right: true, masqueParDefaut: true, render: (r) => cpt(r)?.nbDocumentsCredit || 0 },
          comptes && { id: "etatCompte", label: "État du compte", masqueParDefaut: true, render: (r) => ETATS_COMPTE[cpt(r)?.etat] || "Soldé" },
          { key: "email", label: "Email" },
          { key: "matriculeFiscal", label: "Matricule fiscal" },
          { label: "Statut", render: (r) => <span className={`badge-modern badge-modern-${r.isActive ? "success" : "gray"}`}>{r.isActive ? "Actif" : "Inactif"}</span> },
          (canEdit || voitCompte) && {
            label: "", render: (r) => (
              <div className="at-actions">
                {voitCompte && <IconBtn title="Compte du fournisseur" onClick={() => setCompteOuvert(r._id)}><FaEye /></IconBtn>}
                {canEdit && <>
                <IconBtn title="Modifier" onClick={() => setEdit(r)}><FaEdit /></IconBtn>
                {r.isActive && (
                  <IconBtn title="Désactiver" tone="danger" onClick={async () => { if (await confirmer({ message: "Désactiver ce fournisseur ?", variant: "danger", confirmText: "Désactiver" })) { await deleteFournisseur(r._id); load(); } }}>
                    <FaBan />
                  </IconBtn>
                )}
                </>}
              </div>
            ),
          },
        ].filter(Boolean)}
        onRowDoubleClick={voitCompte ? (r) => setCompteOuvert(r._id) : undefined}
      />
      {compteOuvert && <CompteFournisseur fournisseurId={compteOuvert} onClose={() => setCompteOuvert(null)} onChange={() => setVersionCompte((v) => v + 1)} />}
      <FormModal show={!!edit} size="lg" title={edit?._id ? "Modifier le fournisseur" : "Nouveau fournisseur"} onClose={() => setEdit(null)} onSubmit={save}>
        {edit && (
          <div className="row g-3">
            {FIELDS.map(([k, l]) => (
              <Field key={k} label={l} col="col-12 col-md-6">
                <input className="form-control-modern" required={k === "nom"} value={edit[k] || ""} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })}
                  placeholder={k === "reference" ? "automatique" : undefined} />
              </Field>
            ))}
          </div>
        )}
      </FormModal>
    </Page>
  );
};

export default Fournisseurs;
