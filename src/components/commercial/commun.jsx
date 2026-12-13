import { lazy, Suspense, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaPen, FaPlus } from "react-icons/fa";
import { getClient, getClients } from "../../api/clients";
import { useAuth } from "../../context/AuthContext";
import { clientLabel } from "./calculs";
import { useCollaborateurs, nomCollaborateur } from "../../hooks/useCollaborateurs";

// ============================================================
// ✅ Gestion commerciale : petits composants partagés
// ============================================================
const STATUTS = {
  brouillon: ["gray", "Brouillon"],
  valide: ["primary", "Finalisé"],
  accepte: ["success", "Accepté"],
  refuse: ["danger", "Refusé"],
  transforme: ["info", "Transformé"],
  annule: ["danger", "Annulé"],
};
/** `partiel` : une partie seulement est livrée / facturée ; `solde` : reste abandonné. */
export const StatutDoc = ({ statut, type, partiel, solde }) => {
  const [c, l] = STATUTS[statut] || ["gray", statut];
  let label = statut === "valide" && type === "FACTURE" ? "Finalisée" : l;
  if (statut === "transforme" && solde) label = "Soldé";
  const enCours = partiel && ["valide", "accepte"].includes(statut);
  return (
    <>
      <span className={`badge-modern badge-modern-${c}`}>{label}</span>
      {enCours && (
        <span className="badge-modern badge-modern-warning" title="Une partie est déjà reprise : le reste peut encore être livré / facturé">
          {type === "BL" ? "Facturé en partie" : type === "BC" ? "Livré en partie" : "Repris en partie"}
        </span>
      )}
    </>
  );
};

const PAIEMENTS = { paye: ["success", "Payée"], partiel: ["warning", "Partiel"], non_paye: ["danger", "Non payée"] };
export const PaiementBadge = ({ paiement }) => {
  if (!paiement?.etat) return null;
  const [c, l] = PAIEMENTS[paiement.etat] || ["gray", paiement.etat];
  return <span className={`badge-modern badge-modern-${c}`}>{l}</span>;
};

const ClientFormModal = lazy(() => import("../../pages/Clients/ClientFormModal"));

/** Modal client ouvert depuis un picker : rendu dans le modal parent s'il y en a un (focus + pas de <form> imbriqué). */
const ClientModalPicker = ({ ancre, ...props }) => {
  const cible = ancre?.closest(".modal") || document.body;
  const stop = (e) => e.stopPropagation(); // ne pas déclencher le formulaire / l'Échap du modal parent
  return createPortal(
    <div onSubmit={stop} onKeyDown={stop}>
      <Suspense fallback={null}><ClientFormModal show {...props} /></Suspense>
    </div>,
    cible,
  );
};

/** Recherche d'un client (nom, téléphone, code) + création / modification rapide. */
export const ClientPicker = ({ value, label, onChange, disabled }) => {
  const { hasPermission } = useAuth();
  const peutGerer = !disabled && hasPermission("clients");
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [modal, setModal] = useState(null); // { client?: objet complet (modif), initial?: préremplissage (création) }
  const [chargement, setChargement] = useState(false);
  const terme = q.trim();

  const choisir = (c) => { if (c?._id) onChange(c._id, clientLabel(c), c); setQ(""); setResults([]); };
  const ouvrirCreation = (e) => {
    const ancre = e.currentTarget;
    const initial = !terme ? {} : /^[\d\s+]+$/.test(terme) ? { phone: terme } : { nom: terme };
    setModal({ initial, ancre });
  };
  const ouvrirModification = async (e) => {
    const ancre = e.currentTarget;
    setChargement(true);
    try {
      const r = await getClient(value);
      const fiche = r?.data?.client || r?.data; // /clients/:id renvoie { client, reparations, ventes, stats }
      if (fiche?._id) setModal({ client: fiche, ancre });
    } catch { /* client introuvable : on ne fait rien */ }
    setChargement(false);
  };
  const fenetre = modal && (
    <ClientModalPicker ancre={modal.ancre} client={modal.client || null} initial={modal.initial}
      onClose={() => setModal(null)} onSuccess={choisir} onUseExisting={choisir} />
  );
  useEffect(() => {
    if (terme.length < 2) return undefined;
    const t = setTimeout(() => {
      getClients({ search: terme, limit: 10 }).then((r) => setResults(r.data || [])).catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [terme]);
  const visibles = terme.length >= 2 ? results : [];
  // ✅ Clavier : ↓ ↑ pour parcourir les clients trouvés, Entrée pour choisir
  const [surligne, setSurligne] = useState(0);
  useEffect(() => { setSurligne(0); }, [results]);
  const onKeyDown = (e) => {
    if (!visibles.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setSurligne((i) => Math.min(i + 1, visibles.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSurligne((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); choisir(visibles[surligne] || visibles[0]); }
  };

  if (value) {
    return (
      <div className="d-flex gap-2 align-items-center flex-wrap" style={{ minHeight: 42 }}>
        <span className="badge-modern badge-modern-primary">👤 {label || "Client choisi"}</span>
        {peutGerer && (
          <button type="button" className="btn-modern btn-modern-outline btn-sm" title="Modifier ce client"
            aria-label="Modifier ce client" disabled={chargement} onClick={ouvrirModification}><FaPen size={11} /></button>
        )}
        {!disabled && <button type="button" className="at-link" onClick={() => onChange(null, null)}>Changer</button>}
        {fenetre}
      </div>
    );
  }
  return (
    <div className="at-picker">
      <div className="d-flex gap-2">
        <input className="form-control-modern flex-grow-1" style={{ minWidth: 0 }} placeholder="Rechercher un client (nom, téléphone, code)…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown} />
        {peutGerer && (
          <button type="button" className="btn-modern btn-modern-primary" style={{ flexShrink: 0 }}
            title="Nouveau client" aria-label="Nouveau client" onClick={ouvrirCreation}><FaPlus /></button>
        )}
      </div>
      {fenetre}
      {visibles.length > 0 && (
        <div className="at-picker-list">
          {visibles.map((c, i) => (
            <div key={c._id} role="button" className={`at-picker-item ${i === surligne ? "at-picker-item-actif" : ""}`}
              onMouseEnter={() => setSurligne(i)} onClick={() => choisir(c)}>
              <b>{c.nom}</b> — {c.phone}{c.code ? ` · ${c.code}` : ""}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================
// ✅ Commercial d'une vente (≠ caissier qui l'enregistre) : liste des collaborateurs actifs
// ============================================================
/** Sélecteur du commercial ; vide = « moi » (l'utilisateur qui enregistre). */
export const CommercialSelect = ({ value, onChange, disabled, videLabel = "— Moi (par défaut) —", className = "form-control-modern" }) => {
  const users = useCollaborateurs();
  return (
    <select className={className} value={value || ""} disabled={disabled} onChange={(e) => onChange(e.target.value || null)} aria-label="Commercial">
      <option value="">{videLabel}</option>
      {users.map((u) => <option key={u._id} value={u._id}>{nomCollaborateur(u)}</option>)}
    </select>
  );
};
