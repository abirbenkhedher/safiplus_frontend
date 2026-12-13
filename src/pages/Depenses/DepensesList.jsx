import { useState, useEffect, useMemo } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { useAuth } from "../../context/AuthContext";
import { withBoutiqueColumn } from "../../components/common/boutiqueColumn";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import {
  FaPlus,
  FaSearch,
  FaTimes,
  FaMoneyBillWave,
  FaTools,
  FaTruck,
  FaFileInvoice,
  FaCalendarAlt,
  FaCreditCard,
  FaStickyNote,
  FaUser,
  FaBuilding,
  FaEdit,
} from "react-icons/fa";
import { getDepenses, getDepensesStats, deleteDepense, getCategoriesOccasion, changerAffectationDepense } from "../../api/depenses";
import { getEntityHistory } from "../../api/history";
import { AFFECTATIONS, infoAffectation, affectationDe, choixAffectationUtile } from "../../utils/affectationDepense";
import DataTable from "../../components/common/DataTable";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import DepenseForm from "./DepenseForm";
import StatCard from "../../components/common/StatCard";

const DepensesList = () => {
  // ✅ Récupérer l'utilisateur connecté
  const { user, isAllBoutiques, boutiqueOf, hasModule, hasAnyPermission } = useAuth();
  // ✅ Activité (Atelier / Commerce / Charges communes) : utile seulement avec les deux modules
  const choixActivite = choixAffectationUtile(hasModule);
  const peutChangerActivite = choixActivite && hasAnyPermission(["depenses", "achats"]);

  // ✅ Seul ADMIN peut supprimer
  const canDelete = ['ADMIN', 'SUPER_ADMIN'].includes(user?.role);

  const [depenses, setDepenses] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useFiltreMemoire("depenses:filters", {
    type: "",
    dateDebut: "",
    dateFin: "",
    search: "",
    categorieVente: "",
    nature: "",
    affectation: "",
    categorieDiverse: "",
  });
  // ✅ Vente occasion : catégories (vente GSM occasion / vente PC occasion)
  const [catsOccasion, setCatsOccasion] = useState([]);
  useEffect(() => {
    getCategoriesOccasion().then((r) => setCatsOccasion(r.data.data || [])).catch(() => {});
  }, []);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);

  // ✅ ConfirmDialog suppression
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v) params[k] = v;
      });
      // Pagination côté navigateur : on charge toutes les dépenses filtrées
      // (sinon l'option « Tous » n'afficherait que les 100 premières)
      params.limit = "all";

      const [res, statsRes] = await Promise.all([
        getDepenses(params),
        getDepensesStats({
          dateDebut: filters.dateDebut,
          dateFin: filters.dateFin,
          portee: filters.portee || undefined,
        }),
      ]);

      setDepenses(res.data.data || []);
      setStats(statsRes.data.data);
    } catch (err) {
      console.error("Erreur chargement dépenses:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [filters]);

  const fmt = (n) =>
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n || 0);

  // ✅ Suppression via ConfirmDialog (sécurisée)
  const handleDelete = async () => {
    if (!canDelete || !toDelete) return;

    try {
      await deleteDepense(toDelete._id);
      setShowDeleteDialog(false);
      setToDelete(null);
      load();
    } catch (err) {
      console.error("Erreur suppression dépense:", err);
      setShowDeleteDialog(false);
      setToDelete(null);
    }
  };

  // ✅ Filtres actifs ?
  const hasActiveFilters = Object.values(filters).some((v) => v && v !== "");

  const resetFilters = () =>
    setFilters({ type: "", dateDebut: "", dateFin: "", search: "", portee: "", categorieVente: "", nature: "", affectation: "", categorieDiverse: "" });

  // ============================================================
  // ✅ Colonnes DataTable
  // ============================================================
  const columns = useMemo(
    () => [
      {
        name: "N°",
        selector: (row) => row.numero,
        sortable: true,
        width: "140px",
        cell: (row) => (
          <span
            className="badge-modern badge-modern-primary"
            style={{ fontSize: "10.5px", fontFamily: "monospace" }}
          >
            {row.numero}
          </span>
        ),
      },
      {
        name: "Date",
        selector: (row) => row.dateDepense,
        sortable: true,
        width: "110px",
        cell: (row) => (
          <span style={{ fontSize: "12.5px", color: "var(--gray-600)" }}>
            {new Date(row.dateDepense).toLocaleDateString("fr-FR")}
          </span>
        ),
      },
      {
        name: "Type",
        selector: (row) => row.type,
        sortable: true,
        width: "150px",
        cell: (row) =>
          row.type === "ACHAT" ? (
            <span className="badge-modern badge-modern-success" style={{ fontSize: "10.5px" }}>
              🧾 Achat{row.statut && row.statut !== "validee" ? ` (${row.statut})` : ""}
            </span>
          ) : row.type === "OCCASION" ? (
            <span className="badge-modern" style={{ fontSize: "10.5px", background: "rgba(139, 92, 246, 0.12)", color: "#7c3aed" }}
              title={row.occasion?.categorie === "GENERALE" ? "Dépense générale de la vente occasion" : "Achat / frais d'un appareil d'occasion (géré dans Vente occasion)"}>
              📱 {row.occasion?.categorieVente?.nom ? row.occasion.categorieVente.nom.replace(/^VENTE\s+/i, "") : "Occasion"}
            </span>
          ) : row.type === "REPARATION" ? (
            <span
              className="badge-modern badge-modern-primary"
              style={{ fontSize: "10.5px", display: "inline-flex", alignItems: "center", gap: "4px" }}
            >
              <FaTools size={9} /> Réparation
            </span>
          ) : (
            <span
              className="badge-modern badge-modern-warning"
              style={{ fontSize: "10.5px", display: "inline-flex", alignItems: "center", gap: "4px" }}
            >
              <FaTruck size={9} /> Diverse
            </span>
          ),
      },
      {
        name: "Détails",
        grow: 2,
        minWidth: "min(220px, 100%)",
        cell: (row) => (
          <div style={{ fontSize: "12px", color: "var(--gray-600)" }}>
            {/* ✅ Famille de la dépense (statistiques Bénéfice) */}
            {row.type === "OCCASION" ? (
              <div style={{ fontWeight: "600", color: "var(--gray-700)" }}>
                {row.occasion?.categorieVente?.nom || "Vente occasion"}
                {row.occasion?.categorie && row.occasion.categorie !== "GENERALE" && (
                  <div style={{ fontWeight: 400, color: "var(--gray-500)" }}>géré dans « Vente occasion »</div>
                )}
              </div>
            ) : (
            <div style={{ marginBottom: "2px" }}>
              {/* ✅ Activité qui supporte la dépense */}
              {choixActivite && (
                <span className="badge-modern" style={{ fontSize: "10.5px", marginRight: 4, ...styleActivite(affectationDe(row)) }}>
                  {infoAffectation(affectationDe(row))?.icone} {infoAffectation(affectationDe(row))?.label}
                </span>
              )}
              {affectationDe(row) === "ATELIER" && (
              <span className={`badge-modern ${row.famille?.nom ? "badge-modern-primary" : "badge-modern-gray"}`} style={{ fontSize: "10.5px" }}>
                {row.famille?.nom || "Générale"}
              </span>
              )}
              {/* ✅ Dépense directe : dossier concerné */}
              {row.reparation?.numero && (
                <span className="badge-modern badge-modern-warning" style={{ fontSize: "10.5px", marginLeft: 4 }}
                  title={row.categorie?.nom ? `Directe — ${row.categorie.nom}` : "Dépense directe"}>
                  🔗 {row.reparation.numero}
                </span>
              )}
            </div>
            )}
            {row.type === "DIVERSE" && row.categorieDiverse && (
              <div style={{ fontWeight: "600", color: "var(--gray-700)" }}>
                {row.categorieDiverse}
                {row.motifDiverse && (
                  <span style={{ color: "var(--gray-500)", fontWeight: "400" }}>
                    {" "}
                    — {row.motifDiverse}
                  </span>
                )}
              </div>
            )}
            {row.fournisseur && (
              <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                <FaBuilding size={9} style={{ color: "var(--gray-400)" }} />
                {row.fournisseur}
              </div>
            )}
            {row.factureNumero && (
              <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px", color: "var(--gray-500)" }}>
                <FaFileInvoice size={9} style={{ color: "var(--gray-400)" }} />
                {row.factureNumero}
              </div>
            )}
            {row.designation && (
              <div style={{ marginTop: "2px", color: "var(--gray-600)", fontStyle: "italic", whiteSpace: "normal" }}>
                {row.designation}
              </div>
            )}
          </div>
        ),
      },
      {
        name: "Montant",
        selector: (row) => row.montant,
        sortable: true,
        right: true,
        width: "130px",
        cell: (row) => (
          <strong style={{ color: "var(--danger)", fontSize: "13.5px" }}>
            {fmt(row.montant)} DT
          </strong>
        ),
      },
    ],
    [choixActivite]
  );

  return (
    <div className="fade-in-up">
      {/* ============================================ */}
      {/* EN-TÊTE */}
      {/* ============================================ */}
      <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
        <div>
          <h1
            style={{
              fontSize: "24px",
              fontWeight: "700",
              color: "var(--gray-900)",
              marginBottom: "4px",
            }}
          >
            Dépenses
          </h1>
          <p style={{ fontSize: "13px", color: "var(--gray-500)", margin: 0 }}>
            {depenses.length} dépense{depenses.length > 1 ? "s" : ""} affichée
            {depenses.length > 1 ? "s" : ""}
          </p>
        </div>

        <button
          className="btn-modern btn-modern-primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
        >
          <FaPlus /> Nouvelle dépense
        </button>
      </div>

      {/* ============================================ */}
      {/* KPI */}
      {/* ============================================ */}
      {stats && (
        <div className="row g-3 mb-4">
          <div className="col-6 col-lg-4">
            <KpiCard
              icon={<FaMoneyBillWave />}
              label="Total dépenses"
              value={`${fmt(stats.total)} DT`}
              subtitle={`${stats.count} dépense${stats.count > 1 ? "s" : ""}`}
              color="#ef4444"
              bg="rgba(239, 68, 68, 0.1)"
            />
          </div>
          <div className="col-6 col-lg-4">
            <KpiCard
              icon={<FaTools />}
              label="Réparation"
              value={`${fmt(stats.reparation.total)} DT`}
              subtitle={`${stats.reparation.count} facture${
                stats.reparation.count > 1 ? "s" : ""
              }`}
              color="var(--primary)"
              bg="rgba(var(--primary-rgb), 0.1)"
            />
          </div>
          <div className="col-6 col-lg-4">
            <KpiCard
              icon={<FaTruck />}
              label="Diverse"
              value={`${fmt(stats.diverse.total)} DT`}
              subtitle={`${stats.diverse.count} dépense${
                stats.diverse.count > 1 ? "s" : ""
              }`}
              color="#f59e0b"
              bg="rgba(245, 158, 11, 0.1)"
            />
          </div>
          {choixActivite && stats.parAffectation && (
            <div className="col-12 col-lg-8">
              <div className="card-modern" style={{ padding: "12px 16px", height: "100%" }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: ".5px", marginBottom: 8 }}>
                  Dépenses d'exploitation par activité
                </div>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  {AFFECTATIONS.map((a) => (
                    <button key={a.value} type="button" title={`Afficher les dépenses : ${a.label}`}
                      onClick={() => setFilters({ ...filters, affectation: filters.affectation === a.value ? "" : a.value })}
                      style={{ flex: "1 1 140px", textAlign: "left", border: filters.affectation === a.value ? "2px solid var(--primary)" : "1px solid var(--gray-200)", borderRadius: 10, padding: "8px 12px", background: "var(--surface)", cursor: "pointer" }}>
                      <div style={{ fontSize: 12.5, color: "var(--gray-600)" }}>{a.icone} {a.label}</div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: "var(--gray-900)" }}>{fmt(stats.parAffectation[a.value]?.total)} DT</div>
                      <div style={{ fontSize: 11, color: "var(--gray-500)" }}>{stats.parAffectation[a.value]?.count || 0} dépense(s)</div>
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 11, color: "var(--gray-500)", marginTop: 6 }}>
                  Achats de marchandises pour le stock exclus (comptés au coût des articles vendus) ; vente occasion à part.
                </div>
              </div>
            </div>
          )}
          {stats.occasion?.count > 0 && (
            <div className="col-6 col-lg-4">
              <KpiCard
                icon={<FaTruck />}
                label="Vente occasion"
                value={`${fmt(stats.occasion.total)} DT`}
                subtitle={(stats.occasion.categories || []).length > 1
                  ? stats.occasion.categories.map((c) => `${c.nom.replace(/^VENTE\s+/i, "")} : ${fmt(c.total)} DT`).join(" · ")
                  : `${stats.occasion.count} dépense${stats.occasion.count > 1 ? "s" : ""} (achats d'appareils compris)`}
                color="#7c3aed"
                bg="rgba(139, 92, 246, 0.1)"
              />
            </div>
          )}
        </div>
      )}

      {/* ============================================ */}
      {/* FILTRES */}
      {/* ============================================ */}
      <div className="card-modern mb-3" style={{ padding: "14px 16px" }}>
        <div className="depenses-filters-grid">
          <div style={{ position: "relative", minWidth: 0 }}>
            <FaSearch
              style={{
                position: "absolute",
                left: "14px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "var(--gray-400)",
                fontSize: "13px",
                pointerEvents: "none",
              }}
            />
            <input
              type="text"
              className="form-control-modern"
              style={{ paddingLeft: "40px", width: "100%", height: "42px" }}
              placeholder="Rechercher n° / fournisseur / facture..."
              value={filters.search}
              onChange={(e) =>
                setFilters({ ...filters, search: e.target.value })
              }
            />
          </div>

          <select
            className="form-control-modern"
            style={{ height: "42px" }}
            value={filters.type}
            onChange={(e) => setFilters({ ...filters, type: e.target.value, ...(e.target.value !== "OCCASION" ? { categorieVente: "" } : {}) })}
          >
            <option value="">Tous les types</option>
            <option value="REPARATION">🔧 Réparation</option>
            <option value="DIVERSE">🚚 Diverse</option>
            <option value="ACHAT">🧾 Facture d'achat</option>
            <option value="OCCASION">📱 Vente occasion</option>
          </select>

          {/* ✅ Vente occasion : vente GSM occasion / vente PC occasion */}
          {filters.type === "OCCASION" && catsOccasion.length > 0 && (
            <select
              className="form-control-modern"
              style={{ height: "42px" }}
              value={filters.categorieVente || ""}
              onChange={(e) => setFilters({ ...filters, categorieVente: e.target.value })}
            >
              <option value="">Toutes les catégories occasion</option>
              {catsOccasion.map((c) => <option key={c._id} value={c._id}>{c.nom}</option>)}
            </select>
          )}

          {/* ✅ Activité : Atelier / Commerce / Charges communes */}
          {choixActivite && filters.type !== "OCCASION" && (
            <select
              className="form-control-modern"
              style={{ height: "42px" }}
              value={filters.affectation || ""}
              onChange={(e) => setFilters({ ...filters, affectation: e.target.value })}
            >
              <option value="">Toutes les activités</option>
              {AFFECTATIONS.map((a) => <option key={a.value} value={a.value}>{a.icone} {a.label}</option>)}
            </select>
          )}

          {/* ✅ Catégorie d'une dépense diverse (loyer, transport…) */}
          {(!filters.type || filters.type === "DIVERSE") && (
            <select
              className="form-control-modern"
              style={{ height: "42px" }}
              value={filters.categorieDiverse || ""}
              onChange={(e) => setFilters({ ...filters, categorieDiverse: e.target.value })}
            >
              <option value="">Toutes les catégories</option>
              {["Transport", "Nettoyage", "Fourniture", "Loyer", "Salaire", "Autre"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}

          {/* ✅ Dépenses directes (liées à un dossier) / générales */}
          {(!filters.type || filters.type === "REPARATION") && (
            <select
              className="form-control-modern"
              style={{ height: "42px" }}
              value={filters.nature || ""}
              onChange={(e) => setFilters({ ...filters, nature: e.target.value })}
            >
              <option value="">Directes et générales</option>
              <option value="directe">🔗 Directes (un dossier)</option>
              <option value="generale">📦 Générales</option>
            </select>
          )}

          {/* ✅ Vue globale : dépenses administratives / des boutiques */}
          {isAllBoutiques && (
            <select
              className="form-control-modern"
              style={{ height: "42px" }}
              value={filters.portee || ""}
              onChange={(e) => setFilters({ ...filters, portee: e.target.value })}
            >
              <option value="">Toutes les dépenses</option>
              <option value="administrative">🏢 Administratives (globales)</option>
              <option value="boutiques">🏪 Des boutiques</option>
            </select>
          )}

          <input
            type="date"
            className="form-control-modern"
            style={{ height: "42px" }}
            value={filters.dateDebut}
            onChange={(e) =>
              setFilters({ ...filters, dateDebut: e.target.value })
            }
            placeholder="Du"
          />

          <input
            type="date"
            className="form-control-modern"
            style={{ height: "42px" }}
            value={filters.dateFin}
            onChange={(e) =>
              setFilters({ ...filters, dateFin: e.target.value })
            }
            placeholder="Au"
          />

          {hasActiveFilters && (
            <button
              className="btn-modern btn-modern-outline"
              style={{
                height: "42px",
                padding: "0 16px",
                justifyContent: "center",
              }}
              onClick={resetFilters}
              title="Réinitialiser les filtres"
            >
              <FaTimes size={12} />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <div
            style={{
              marginTop: "10px",
              fontSize: "11.5px",
              color: "var(--gray-500)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔎</span>
            <span>
              {depenses.length} résultat(s) avec filtres actifs
            </span>
          </div>
        )}
      </div>

      {/* ============================================ */}
      {/* DATATABLE */}
      {/* ============================================ */}
      <DataTable tableId="depenses"
        columns={withBoutiqueColumn(columns, isAllBoutiques, boutiqueOf, "Administrative")}
        data={depenses}
        loading={loading}
        onView={(row) => setViewing(row)}
        onEdit={(row) => {
          // ✅ Vue globale : seules les dépenses administratives sont modifiables
          if (row.boutique && blockInGlobalView()) return;
          // ✅ Factures d'achat : écran dédié (lignes, validation, annulation)
          if (row.type === "ACHAT") { window.location.assign("/achats"); return; }
          // ✅ Achat / frais d'un appareil d'occasion : écran Vente occasion
          if (row.type === "OCCASION" && row.occasion?.categorie !== "GENERALE") { window.location.assign("/ventes-occasion"); return; }
          setEditing(row);
          setShowForm(true);
        }}
        // ✅ Bouton supprimer uniquement si ADMIN
        onDelete={
          canDelete
            ? (row) => {
                if (row.boutique && blockInGlobalView()) return;
                if (row.type === "OCCASION" && row.occasion?.categorie !== "GENERALE") { window.location.assign("/ventes-occasion"); return; }
                setToDelete(row);
                setShowDeleteDialog(true);
              }
            : undefined
        }
        searchable={false}
        emptyMessage="Aucune dépense enregistrée"
        emptyGuide={{
          texte: "Loyer, électricité, transport… Notez vos dépenses pour connaître votre vrai bénéfice. Payée en espèces, une dépense sort aussi de la caisse.",
          action: { label: "Nouvelle dépense", onClick: () => { setEditing(null); setShowForm(true); } },
        }}
      />

      {/* ============================================ */}
      {/* MODAL FORMULAIRE */}
      {/* ============================================ */}
      {showForm && (
        <DepenseForm
          depense={editing}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditing(null);
            load();
          }}
        />
      )}

      {/* ============================================ */}
      {/* MODAL DÉTAILS (plus clair) */}
      {/* ============================================ */}
      {viewing && (
        <DepenseDetailsModal
          depense={viewing}
          onClose={() => setViewing(null)}
          choixActivite={choixActivite}
          peutChangerActivite={peutChangerActivite && viewing.statut !== "annulee" && !["OCCASION", "REPARATION"].includes(viewing.type) && !(viewing.boutique && isAllBoutiques)}
          onActiviteChangee={(d) => { setViewing({ ...viewing, affectation: d.affectation, famille: d.affectation === "ATELIER" ? viewing.famille : null }); load(); }}
          onEdit={
            canDelete && viewing.type !== "ACHAT" && !(viewing.type === "OCCASION" && viewing.occasion?.categorie !== "GENERALE")
              ? () => {
                  setEditing(viewing);
                  setViewing(null);
                  setShowForm(true);
                }
              : undefined
          }
        />
      )}

      {/* ============================================ */}
      {/* CONFIRM DIALOG SUPPRESSION (ADMIN uniquement) */}
      {/* ============================================ */}
      {canDelete && (
        <ConfirmDialog
          show={showDeleteDialog}
          onClose={() => {
            setShowDeleteDialog(false);
            setToDelete(null);
          }}
          onConfirm={handleDelete}
          title="Supprimer la dépense"
          message={
            toDelete
              ? `Êtes-vous sûr de vouloir supprimer la dépense "${toDelete.numero}" d'un montant de ${fmt(
                  toDelete.montant
                )} DT ?\n\nCette action est irréversible.`
              : ""
          }
          confirmText="Supprimer"
        />
      )}

      {/* ============================================ */}
      {/* STYLES RESPONSIVE */}
      {/* ============================================ */}
      <style>{`
        .depenses-filters-grid {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr auto;
          gap: 10px;
          align-items: center;
        }

        @media (max-width: 1200px) {
          .depenses-filters-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media (max-width: 576px) {
          .depenses-filters-grid {
            grid-template-columns: 1fr;
          }
          .depenses-filters-grid > * {
            width: 100% !important;
          }
        }
      `}</style>
    </div>
  );
};

// ============================================================
// ✅ Sous-composant : Carte KPI
// ============================================================
const KpiCard = ({ subtitle, ...rest }) => (
  <StatCard {...rest} hint={subtitle} />
);

// ============================================================
// ✅ Sous-composant : Modal détails dépense (plus clair)
// ============================================================
const DepenseDetailsModal = ({ depense, onClose, onEdit, choixActivite, peutChangerActivite, onActiviteChangee }) => {
  const fmt = (n) =>
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n || 0);

  const isReparation = depense.type === "REPARATION";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "560px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 25px 50px rgba(0,0,0,0.25)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER avec couleur selon type */}
        <div
          style={{
            padding: "20px 24px",
            borderBottom: "1px solid var(--gray-200)",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            background: isReparation
              ? "linear-gradient(135deg, rgba(var(--primary-rgb), 0.08) 0%, rgba(var(--primary-rgb), 0.02) 100%)"
              : "linear-gradient(135deg, rgba(245,158,11,0.08) 0%, rgba(245,158,11,0.02) 100%)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isReparation ? "var(--primary)" : "var(--warning)",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "18px",
              flexShrink: 0,
            }}
          >
            {isReparation ? <FaTools /> : <FaTruck />}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: "11px",
                fontWeight: "600",
                color: isReparation ? "var(--primary)" : "var(--warning)",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                marginBottom: "2px",
              }}
            >
              {isReparation ? "Dépense réparation" : "Dépense diverse"}
            </div>
            <div
              style={{
                fontSize: "16px",
                fontWeight: "700",
                color: "var(--gray-900)",
                fontFamily: "monospace",
              }}
            >
              {depense.numero}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: "22px",
              color: "var(--gray-400)",
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "var(--gray-100)";
              e.currentTarget.style.color = "var(--gray-700)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "none";
              e.currentTarget.style.color = "var(--gray-400)";
            }}
          >
            <FaTimes />
          </button>
        </div>

        {/* MONTANT EN GRAND */}
        <div
          style={{
            padding: "20px 24px",
            background: "var(--gray-50)",
            borderBottom: "1px solid var(--gray-200)",
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontSize: "11px",
              fontWeight: "600",
              color: "var(--gray-500)",
              textTransform: "uppercase",
              letterSpacing: "0.5px",
              marginBottom: "4px",
            }}
          >
            Montant total
          </div>
          <div
            style={{
              fontSize: "32px",
              fontWeight: "800",
              color: "var(--danger)",
              lineHeight: 1.1,
            }}
          >
            {fmt(depense.montant)} <span style={{ fontSize: "18px" }}>DT</span>
          </div>
        </div>

        {/* DÉTAILS ORGANISÉS */}
        <div style={{ padding: "20px 24px" }}>
          <DetailRow
            icon={<FaCalendarAlt />}
            label="Date"
            value={new Date(depense.dateDepense).toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          />

          <DetailRow
            icon={<FaCreditCard />}
            label="Mode de paiement"
            value={
              {
                ESPECES: "💵 Espèces",
                CHEQUE: "📝 Chèque",
                TRAITE: "📄 Traite",
                VIREMENT: "🏦 Virement",
                CARTE: "💳 Carte",
              }[depense.modePaiement] || depense.modePaiement
            }
          />

          {choixActivite && depense.type !== "OCCASION" && (
            <ActiviteDepense depense={depense} modifiable={peutChangerActivite} onChange={onActiviteChangee} />
          )}

          {depense.categorieDiverse && (
            <DetailRow
              icon={<FaTruck />}
              label="Catégorie"
              value={depense.categorieDiverse}
            />
          )}

          {depense.motifDiverse && (
            <DetailRow
              icon={<FaStickyNote />}
              label="Motif"
              value={depense.motifDiverse}
            />
          )}

          {depense.fournisseur && (
            <DetailRow
              icon={<FaBuilding />}
              label="Fournisseur"
              value={depense.fournisseur}
            />
          )}

          {depense.factureNumero && (
            <DetailRow
              icon={<FaFileInvoice />}
              label="N° facture"
              value={depense.factureNumero}
            />
          )}

          {depense.designation && (
            <DetailRow
              icon={<FaStickyNote />}
              label="Désignation"
              value={depense.designation}
            />
          )}

          {depense.observation && (
            <DetailRow
              icon={<FaStickyNote />}
              label="Observation"
              value={depense.observation}
            />
          )}

          {depense.createdBy && (
            <DetailRow
              icon={<FaUser />}
              label="Créée par"
              value={`${depense.createdBy.firstName || ""} ${
                depense.createdBy.lastName || ""
              }`.trim() || depense.createdBy.username || "—"}
            />
          )}
        </div>

        {/* ✅ Historique des modifications (montant, activité, famille…) */}
        <HistoriqueDepense id={depense._id} cle={`${depense.affectation}-${depense.montant}`} />

        {/* FOOTER avec boutons */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid var(--gray-200)",
            display: "flex",
            justifyContent: "flex-end",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={onClose}
            className="btn-modern btn-modern-outline"
            style={{ justifyContent: "center" }}
          >
            Fermer
          </button>
          {onEdit && (
            <button
              onClick={onEdit}
              className="btn-modern btn-modern-primary"
              style={{ justifyContent: "center" }}
            >
              <FaEdit /> Modifier
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ✅ Couleur d'une activité
const styleActivite = (a) => ({
  ATELIER: { background: "rgba(var(--primary-rgb), 0.12)", color: "var(--primary)" },
  COMMERCE: { background: "rgba(16, 185, 129, 0.14)", color: "#047857" },
  COMMUNE: { background: "rgba(245, 158, 11, 0.16)", color: "#b45309" },
}[a] || {});

// ============================================================
// ✅ Activité de la dépense : affichage et changement (utilisateur autorisé, tracé)
// ============================================================
const ActiviteDepense = ({ depense, modifiable, onChange }) => {
  const actuelle = affectationDe(depense);
  const [edition, setEdition] = useState(false);
  const [choix, setChoix] = useState(actuelle);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");
  const enregistrer = async () => {
    setEnCours(true); setErreur("");
    try {
      const r = await changerAffectationDepense(depense._id, { affectation: choix });
      setEdition(false);
      onChange?.(r.data.data);
    } catch (e) {
      setErreur(e?.response?.data?.message || "Modification impossible");
    } finally { setEnCours(false); }
  };
  const info = infoAffectation(actuelle);
  return (
    <DetailRow
      icon={<FaBuilding />}
      label="Activité"
      value={edition ? (
        <div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {AFFECTATIONS.map((a) => (
              <button key={a.value} type="button" onClick={() => setChoix(a.value)}
                className={`btn-modern btn-sm ${choix === a.value ? "btn-modern-primary" : "btn-modern-outline"}`}>
                {a.icone} {a.label}
              </button>
            ))}
          </div>
          {choix !== "ATELIER" && depense.famille && (
            <div style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 4 }}>La famille de l'atelier sera retirée.</div>
          )}
          {erreur && <div style={{ fontSize: 12, color: "var(--danger)", marginTop: 4 }}>{erreur}</div>}
          <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
            <button type="button" className="btn-modern btn-sm btn-modern-primary" disabled={enCours || choix === actuelle} onClick={enregistrer}>
              {enCours ? "…" : "Enregistrer"}
            </button>
            <button type="button" className="btn-modern btn-sm btn-modern-outline" onClick={() => { setEdition(false); setChoix(actuelle); }}>Annuler</button>
          </div>
        </div>
      ) : (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="badge-modern" style={{ fontSize: 11.5, ...styleActivite(actuelle) }}>{info?.icone} {info?.label}</span>
          {modifiable && (
            <button type="button" className="btn-modern btn-sm btn-modern-outline" onClick={() => setEdition(true)}>Changer</button>
          )}
        </span>
      )}
    />
  );
};

// ============================================================
// ✅ Historique d'une dépense : qui a changé quoi (ancien → nouveau)
// ============================================================
const LIB_CHAMPS = {
  montant: "Montant", affectation: "Activité", famille: "Famille", reparation: "Dossier",
  dateDepense: "Date", categorieDiverse: "Catégorie", designation: "Désignation", modePaiement: "Paiement",
};
const valeurLisible = (k, v) => {
  if (v === null || v === undefined || v === "") return "—";
  if (k === "affectation") return infoAffectation(v)?.label || v;
  if (k === "dateDepense") return new Date(v).toLocaleDateString("fr-FR");
  if (k === "famille" || k === "reparation") return "modifié";
  return String(v);
};
const HistoriqueDepense = ({ id, cle }) => {
  const [lignes, setLignes] = useState(null);
  useEffect(() => {
    let actif = true;
    getEntityHistory("Depense", id).then((r) => { if (actif) setLignes(r.data || []); }).catch(() => { if (actif) setLignes([]); });
    return () => { actif = false; };
  }, [id, cle]);
  if (!lignes || lignes.length === 0) return null;
  const qui = (u) => (u ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.username : "—");
  const ACTIONS = { CREATE: "Création", UPDATE: "Modification", VALIDATE: "Validation", CANCEL: "Annulation", DELETE: "Suppression" };
  return (
    <div style={{ padding: "0 24px 16px" }}>
      <div style={{ fontSize: 10.5, fontWeight: 600, color: "var(--gray-500)", textTransform: "uppercase", letterSpacing: ".5px", margin: "4px 0 6px" }}>
        Historique
      </div>
      {lignes.slice(0, 20).map((h) => (
        <div key={h._id} style={{ fontSize: 12, padding: "6px 0", borderBottom: "1px solid var(--gray-100)" }}>
          <span style={{ color: "var(--gray-500)" }}>{new Date(h.createdAt).toLocaleString("fr-FR")}</span>
          {" · "}<strong>{ACTIONS[h.action] || h.action}</strong>{" · "}{qui(h.user)}
          {h.changes && Object.entries(h.changes).map(([k, c]) => (
            <div key={k} style={{ color: "var(--gray-700)" }}>
              {LIB_CHAMPS[k] || k} : {valeurLisible(k, c?.old)} → {valeurLisible(k, c?.new)}
            </div>
          ))}
          {!h.changes && h.comment && <div style={{ color: "var(--gray-600)" }}>{h.comment}</div>}
        </div>
      ))}
    </div>
  );
};

// ============================================================
// ✅ Sous-composant : Ligne de détail
// ============================================================
const DetailRow = ({ icon, label, value }) => (
  <div
    style={{
      display: "flex",
      alignItems: "flex-start",
      gap: "12px",
      padding: "10px 0",
      borderBottom: "1px solid var(--gray-100)",
    }}
  >
    <div
      style={{
        width: "28px",
        height: "28px",
        borderRadius: "8px",
        background: "var(--primary-light)",
        color: "var(--primary)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "12px",
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div
        style={{
          fontSize: "10.5px",
          fontWeight: "600",
          color: "var(--gray-500)",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          marginBottom: "2px",
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: "13.5px",
          fontWeight: "500",
          color: "var(--gray-800)",
          wordBreak: "break-word",
        }}
      >
        {value}
      </div>
    </div>
  </div>
);

export default DepensesList;