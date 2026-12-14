import { useState } from "react";
import { FaPlus } from "react-icons/fa";
import { createFournisseur } from "../../api/atelier";
import { FormModal, Field, Alert } from "../atelier/ui";
import { useAuth } from "../../context/AuthContext";
import { errMsg } from "../../utils/atelier";

// ============================================================
// ✅ Choix du fournisseur dans un document d'achat (facture, bon de commande,
// bon de livraison) + bouton « + » : nouveau fournisseur créé sans quitter le document,
// ajouté à la liste et choisi tout de suite.
// ============================================================
const VIDE = { nom: "", telephone: "", matriculeFiscal: "", adresse: "" };

const FournisseurSelect = ({ fournisseurs, setFournisseurs, value, onChange, libelleVide = "— Choisir —", selectProps = {} }) => {
  const { hasAnyPermission } = useAuth();
  const peutCreer = hasAnyPermission(["fournisseurs", "achats"]);
  const [nouveau, setNouveau] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const enregistrer = async () => {
    if (!String(nouveau.nom || "").trim()) { setErr("Le nom du fournisseur est obligatoire"); return; }
    setBusy(true); setErr(null);
    try {
      const f = (await createFournisseur({ ...nouveau, nom: nouveau.nom.trim() })).data.data;
      setFournisseurs((l) => [...l, f].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr")));
      onChange(f._id, f);
      setNouveau(null);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <>
      <div className="d-flex gap-2">
        <select className="form-control-modern" value={value || ""} onChange={(e) => onChange(e.target.value, fournisseurs.find((f) => f._id === e.target.value))} {...selectProps}>
          <option value="">{libelleVide}</option>
          {fournisseurs.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
        </select>
        {peutCreer && (
          <button type="button" className="btn-modern btn-modern-outline" style={{ flex: "0 0 auto" }} tabIndex={-1}
            title="Nouveau fournisseur" aria-label="Nouveau fournisseur" onClick={() => { setErr(null); setNouveau({ ...VIDE }); }}>
            <FaPlus />
          </button>
        )}
      </div>
      {/* Fenêtre par-dessus le document : ses événements ne remontent pas au formulaire du document */}
      {nouveau && (
        <div onSubmit={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <FormModal show title="Nouveau fournisseur" onClose={() => setNouveau(null)} onSubmit={enregistrer} busy={busy} submitLabel="Créer et choisir">
            <Alert msg={err} onClose={() => setErr(null)} />
            <div className="row g-3">
              <Field label="Nom *" col="col-12">
                <input className="form-control-modern" autoFocus value={nouveau.nom} onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })} />
              </Field>
              <Field label="Téléphone" col="col-12 col-md-6">
                <input className="form-control-modern" value={nouveau.telephone} onChange={(e) => setNouveau({ ...nouveau, telephone: e.target.value })} />
              </Field>
              <Field label="Matricule fiscal" col="col-12 col-md-6">
                <input className="form-control-modern" value={nouveau.matriculeFiscal} onChange={(e) => setNouveau({ ...nouveau, matriculeFiscal: e.target.value })} />
              </Field>
              <Field label="Adresse" col="col-12">
                <input className="form-control-modern" value={nouveau.adresse} onChange={(e) => setNouveau({ ...nouveau, adresse: e.target.value })} />
              </Field>
            </div>
          </FormModal>
        </div>
      )}
    </>
  );
};

export default FournisseurSelect;
