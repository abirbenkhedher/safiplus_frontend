import { useEffect, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaPlus, FaEdit, FaBan, FaTruck, FaSearch } from "react-icons/fa";
import { getFournisseurs, createFournisseur, updateFournisseur, deleteFournisseur, getProchaineReferenceFournisseur } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Alert, Table, FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { errMsg } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
const EMPTY = { reference: "", nom: "", telephone: "", email: "", adresse: "", matriculeFiscal: "", observation: "" };
const FIELDS = [["reference", "Référence"], ["nom", "Nom *"], ["telephone", "Téléphone"], ["email", "Email"], ["matriculeFiscal", "Matricule fiscal"], ["adresse", "Adresse"], ["observation", "Observation"]];

const Fournisseurs = () => {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission("fournisseurs");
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
  const filtered = (q ? rows.filter((r) => `${r.reference || ""} ${r.nom} ${r.telephone} ${r.email}`.toLowerCase().includes(q)) : rows).slice().sort(parRef);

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
      </div>
      <Table
        rows={filtered}
        empty="Aucun fournisseur"
        emptyGuide={{ texte: "Enregistrez vos fournisseurs pour les retrouver dans vos factures d'achat.", action: canEdit ? { label: "Nouveau fournisseur", onClick: nouveau } : null }}
        cols={[
          { label: "Réf.", render: (r) => r.reference || <span style={{ color: "var(--gray-400)" }}>—</span> },
          { label: "Nom", render: (r) => <b>{r.nom}</b> },
          { key: "telephone", label: "Téléphone" },
          { key: "email", label: "Email" },
          { key: "matriculeFiscal", label: "Matricule fiscal" },
          { label: "Statut", render: (r) => <span className={`badge-modern badge-modern-${r.isActive ? "success" : "gray"}`}>{r.isActive ? "Actif" : "Inactif"}</span> },
          canEdit && {
            label: "", render: (r) => (
              <div className="at-actions">
                <IconBtn title="Modifier" onClick={() => setEdit(r)}><FaEdit /></IconBtn>
                {r.isActive && (
                  <IconBtn title="Désactiver" tone="danger" onClick={async () => { if (await confirmer({ message: "Désactiver ce fournisseur ?", variant: "danger", confirmText: "Désactiver" })) { await deleteFournisseur(r._id); load(); } }}>
                    <FaBan />
                  </IconBtn>
                )}
              </div>
            ),
          },
        ].filter(Boolean)}
      />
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
