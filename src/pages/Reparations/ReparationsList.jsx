import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  FaPlus, FaEdit, FaTrash, FaEye, FaSearch, FaTimes,
  FaTools, FaCheckCircle, FaSpinner, FaPrint,
  FaMoneyBillWave, FaMapMarkedAlt, FaFilter, FaBoxes,
  FaBriefcase, FaCalendarAlt, FaGift, FaExclamationTriangle,
  FaLock,
} from "react-icons/fa";
import {
  getReparations, deleteReparation, deleteManyReparations, updateReparation,
} from "../../api/reparations";
import { getStatuses } from "../../api/statuses";
import { getAnnuaire } from "../../api/users";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import DataTable from "../../components/common/DataTable";
import ExportButton from "../../components/common/ExportButton";
import MultiSelect from "../../components/common/MultiSelect";
import { exportReparations } from "../../api/export";
import { useReparationModal } from "../../context/ReparationModalContext";
import { useReparationData } from "../../hooks/useReparationData";
import { useAuth } from "../../context/AuthContext";
import {
  saveFilters,
  loadFilters,
  clearFilters,
  saveRetardMode,
  loadRetardMode,
} from "../../utils/filterStorage";
import StatCard from "../../components/common/StatCard";

// ============================================================
// ✅ Constantes
// ============================================================
const DELAI_ALERTE_HEURES = 48;
const DEFAULT_PER_PAGE = 20;
const SEARCH_DEBOUNCE_MS = 400;

const STATUTS_TERMINES = [
  "REPARE", "NON REPARE", "SORTIE NON REPARE", "SAV",
  "SORTIE REPARE", "SAV REPARE", "SAV NON REPARE",
  "SAV SORTIE REPARE", "SAV SORTIE NON REPARE",
];

const STATUTS_SANS_REPARATEUR_OBLIGATOIRE_LABEL = [
  "EN COURS", "EN ATTENTE", "NOUVEAU", "NOUVELLE", "ATTENTE",
];

const STATUT_EN_COURS = "EN COURS";
const STATUTS_EDITABLES = ["EN COURS", "REPARE", "NON REPARE"];
const ROLES_REPARATEUR = ["REPARATEUR", "COMMERCIAL"];

const DEFAULT_FILTERS = {
  search: "",
  famille: [],
  categorie: [],
  status: [],
  reparateur: [],
  commercial: [],
  zone: [],
  dateDebut: "",
  dateFin: "",
  dateModifDebut: "",
  dateModifFin: "",
  dateClotureDebut: "",
  dateClotureFin: "",
};

const normalizeLabel = (label) =>
  String(label || "").trim().toUpperCase().replace(/\s+/g, " ");

// ============================================================
// ReparationsList
// ============================================================
const ReparationsList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { openNewReparation, openEditReparation, registerOnSuccess } =
    useReparationModal();
  const { categories, familles = [], zones = [] } = useReparationData();

  const { user, isAllBoutiques } = useAuth();
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(user?.role);
  const canDelete = isAdmin;

  // ============================================================
  // ✅ Mode "retard"
  // ============================================================
  const [isRetardMode, setIsRetardMode] = useState(() => loadRetardMode());

  useEffect(() => {
    const urlHasRetard = searchParams.get("retard") === "1";
    const isRefresh = sessionStorage.getItem("reparations_refresh_flag") === "1";
    if (isRefresh) return;
    if (urlHasRetard && !isRetardMode) {
      setIsRetardMode(true);
      saveRetardMode(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const isRefresh = sessionStorage.getItem("reparations_refresh_flag") === "1";
    if (isRefresh && searchParams.get("retard") === "1") {
      searchParams.delete("retard");
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exitRetardMode = () => {
    setIsRetardMode(false);
    saveRetardMode(false);
    setPage(1); // la liste complète repart de la première page
    searchParams.delete("retard");
    setSearchParams(searchParams);
  };

  // ============================================================
  // States
  // ============================================================
  // Téléphone : filtres repliés ; « Période » (dates) et « Filtres » (critères) s'ouvrent
  // indépendamment (l'un, l'autre ou les deux)
  const [panneauxMobile, setPanneauxMobile] = useState({ periode: false, criteres: false });
  const basculerPanneau = (p) => setPanneauxMobile((o) => ({ ...o, [p]: !o[p] }));
  const [reparations, setReparations] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  // ✅ Pagination serveur
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedRows, setSelectedRows] = useState([]);
  const [toggleCleared, setToggleCleared] = useState(false);

  // ✅ Filtres chargés + nettoyage des champs admin pour non-admin
  const [filters, setFilters] = useState(() => {
    const loaded = loadFilters(DEFAULT_FILTERS);
    if (!['ADMIN', 'SUPER_ADMIN'].includes(user?.role)) {
      loaded.dateClotureDebut = "";
      loaded.dateClotureFin = "";
    }
    return loaded;
  });
  const [searchInput, setSearchInput] = useState(filters.search || "");

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedReparation, setSelectedReparation] = useState(null);

  const [showDeleteManyDialog, setShowDeleteManyDialog] = useState(false);
  const [deletingMany, setDeletingMany] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingStatusId, setEditingStatusId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // ✅ Erreurs par ligne
  const [rowErrors, setRowErrors] = useState({});
  const rowErrorTimers = useRef({});

  // ✅ Si l'utilisateur n'est plus admin (déconnexion/changement),
  // on nettoie les filtres de clôture qui auraient pu être sauvegardés.
  useEffect(() => {
    if (!isAdmin) {
      setFilters((prev) => {
        if (!prev.dateClotureDebut && !prev.dateClotureFin) return prev;
        return { ...prev, dateClotureDebut: "", dateClotureFin: "" };
      });
    }
  }, [isAdmin]);

  useEffect(() => {
    return () => {
      Object.values(rowErrorTimers.current).forEach((t) => clearTimeout(t));
      rowErrorTimers.current = {};
    };
  }, []);

  const showRowError = (rowId, message, duration = 5000) => {
    if (rowErrorTimers.current[rowId]) {
      clearTimeout(rowErrorTimers.current[rowId]);
    }
    setRowErrors((prev) => ({ ...prev, [rowId]: message }));
    rowErrorTimers.current[rowId] = setTimeout(() => {
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[rowId];
        return next;
      });
      delete rowErrorTimers.current[rowId];
    }, duration);
  };

  const clearRowError = (rowId) => {
    if (rowErrorTimers.current[rowId]) {
      clearTimeout(rowErrorTimers.current[rowId]);
      delete rowErrorTimers.current[rowId];
    }
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[rowId];
      return next;
    });
  };

  const handleNew = () => openNewReparation();
  const handleEdit = (rep) => openEditReparation(rep);

  // ============================================================
  // ✅ PERSISTANCE filtres
  // ============================================================
  useEffect(() => {
    saveFilters(filters);
  }, [filters]);

  // ============================================================
  // ✅ CHARGEMENTS
  // ============================================================
  const loadReferentiels = async () => {
    try {
      const [statusesRes, usersRes] = await Promise.all([
        getStatuses(),
        getAnnuaire(),
      ]);
      setStatuses(statusesRes.data);
      setUsers(usersRes.data);
    } catch (err) {
      console.error("Erreur référentiels:", err);
    }
  };

  const loadReparations = async () => {
    try {
      setLoading(true);
      const params = {};

      Object.keys(filters).forEach((k) => {
        const v = filters[k];
        if (Array.isArray(v)) {
          if (v.length > 0) params[k] = v.join(",");
        } else if (v && String(v).trim() !== "") {
          params[k] = v;
        }
      });

      // ✅ Sécurité : les filtres clôture ne sont envoyés que pour un admin
      if (!isAdmin) {
        delete params.dateClotureDebut;
        delete params.dateClotureFin;
      }

      params.limit = perPage;
      params.page = page;
      // ✅ Mode retard : filtré par le serveur sur toutes les réparations (même règle que la cloche)
      if (isRetardMode) {
        params.retard = 1;
        params.heures = DELAI_ALERTE_HEURES;
      }

      const response = await getReparations(params);

      const data = Array.isArray(response?.data) ? response.data : [];
      setReparations(data);

      const total =
        Number(response?.pagination?.total) ||
        Number(response?.totalCount) ||
        Number(response?.total) ||
        data.length;

      setTotalCount(total);
    } catch (err) {
      console.error("Erreur loadReparations:", err);
      setError("Erreur lors du chargement des données");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReferentiels();
  }, []);

  useEffect(() => {
    loadReparations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page, perPage, isRetardMode]);

  useEffect(() => {
    const unregister = registerOnSuccess(() => {
      loadReparations();
    });
    return unregister;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ============================================================
  // ✅ Reset page à 1 quand les filtres changent
  // ============================================================
  const prevFiltersKey = useRef(JSON.stringify(filters));
  useEffect(() => {
    const currentKey = JSON.stringify(filters);
    if (prevFiltersKey.current !== currentKey) {
      prevFiltersKey.current = currentKey;
      if (page !== 1) setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // ============================================================
  // ✅ DEBOUNCE recherche
  // ============================================================
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        setFilters((prev) => ({ ...prev, search: searchInput }));
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // ============================================================
  // ✅ HANDLERS
  // ============================================================
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "famille") next.categorie = [];
      return next;
    });
  };

  const handleMultiChange = (name, values) => {
    setFilters((prev) => {
      const next = { ...prev, [name]: values };
      if (name === "famille") next.categorie = [];
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedRows([]);
    setToggleCleared((prev) => !prev);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSearchInput("");
    clearFilters();
    clearSelection();
    setPage(1);
  };

  const activeCount = useMemo(() => {
    let count = 0;
    Object.values(filters).forEach((v) => {
      if (Array.isArray(v)) count += v.length;
      else if (v && String(v).trim() !== "") count += 1;
    });
    return count;
  }, [filters]);

  const hasActiveFilters = activeCount > 0;
  // Nombre de filtres actifs par panneau (boutons du téléphone)
  const CHAMPS_PERIODE = ["dateDebut", "dateFin", "dateModifDebut", "dateModifFin", "dateClotureDebut", "dateClotureFin"];
  const periodeCount = CHAMPS_PERIODE.filter((k) => filters[k] && String(filters[k]).trim() !== "").length;
  const criteresCount = activeCount - periodeCount;

  // ============================================================
  // COMMERCIAUX / RÉPARATEURS
  // ============================================================
  const commerciaux = useMemo(
    () =>
      users
        .filter((u) => (u.role || "").toUpperCase().trim() === "COMMERCIAL")
        .sort((a, b) => {
          const nameA = `${a.firstName || ""} ${a.lastName || ""}`.trim();
          const nameB = `${b.firstName || ""} ${b.lastName || ""}`.trim();
          return nameA.localeCompare(nameB);
        }),
    [users]
  );

  const reparateurs = useMemo(
    () =>
      users
        .filter((u) =>
          ROLES_REPARATEUR.includes((u.role || "").toUpperCase().trim())
        )
        .sort((a, b) => {
          const nameA = `${a.firstName || ""} ${a.lastName || ""}`.trim();
          const nameB = `${b.firstName || ""} ${b.lastName || ""}`.trim();
          return nameA.localeCompare(nameB);
        }),
    [users]
  );

  const usersById = useMemo(() => {
    const map = new Map();
    users.forEach((u) => map.set(u._id, u));
    return map;
  }, [users]);

  const getLastModificationInfo = (row) => {
    const mods = row.modifications || [];
    if (mods.length === 0) return { user: null, date: null };

    const filtered = mods.filter((m) => m.field !== "_create");
    const list = filtered.length > 0 ? filtered : mods;

    const last = [...list].sort(
      (a, b) => new Date(b.modifiedAt) - new Date(a.modifiedAt)
    )[0];

    if (!last) return { user: null, date: null };

    let user = null;
    if (typeof last.modifiedBy === "string") {
      user = usersById.get(last.modifiedBy) || null;
    } else if (last.modifiedBy && typeof last.modifiedBy === "object") {
      user = last.modifiedBy;
    }

    const displayDate = row.updatedAt || last.modifiedAt;

    return { user, date: displayDate };
  };

  const editableStatuses = useMemo(() => {
    return statuses.filter((s) =>
      STATUTS_EDITABLES.includes(normalizeLabel(s.label))
    );
  }, [statuses]);

  // ============================================================
  // ✅ OPTIONS MultiSelect
  // ============================================================
  const familleOptions = useMemo(
    () => familles.map((f) => ({ value: f._id, label: f.nom })),
    [familles]
  );

  const categorieOptions = useMemo(() => {
    const familleIds = filters.famille;
    return [...categories]
      .filter((c) => {
        if (!familleIds || familleIds.length === 0) return true;
        const catFamilleId =
          typeof c.famille === "object" && c.famille !== null
            ? c.famille._id
            : c.famille;
        return familleIds.includes(String(catFamilleId));
      })
      .sort(
        (a, b) =>
          (a.ordre ?? 0) - (b.ordre ?? 0) ||
          (a.nom || "").localeCompare(b.nom || "")
      )
      .map((c) => ({ value: c._id, label: c.nom }));
  }, [categories, filters.famille]);

  const statusOptions = useMemo(
    () => statuses.map((s) => ({ value: s._id, label: s.label })),
    [statuses]
  );

  const reparateurOptions = useMemo(
    () =>
      reparateurs.map((u) => ({
        value: u._id,
        label: `${u.firstName} ${u.lastName}${
          u.role === "COMMERCIAL" ? " (Commercial)" : " (Réparateur)"
        }`,
      })),
    [reparateurs]
  );

  const commercialOptions = useMemo(
    () =>
      commerciaux.map((u) => ({
        value: u._id,
        label: `${u.firstName} ${u.lastName}`,
      })),
    [commerciaux]
  );

  const zoneOptions = useMemo(
    () =>
      [...zones]
        .sort(
          (a, b) =>
            (a.ordre ?? 0) - (b.ordre ?? 0) ||
            (a.nom || "").localeCompare(b.nom || "")
        )
        .map((z) => ({ value: z.nom, label: z.nom })),
    [zones]
  );

  // ============================================================
  // ✅ CHANGEMENT RAPIDE DE STATUT
  // ============================================================
  const handleQuickStatusChange = async (row, newStatusId) => {
    if (!newStatusId || newStatusId === row.status?._id) {
      setEditingStatusId(null);
      return;
    }

    const newStatus = statuses.find((s) => String(s._id) === String(newStatusId));
    const newStatusLabel = (newStatus?.label || "").toUpperCase().trim();

    const isStatutEnCours = STATUTS_SANS_REPARATEUR_OBLIGATOIRE_LABEL.some((s) =>
      newStatusLabel.includes(s)
    );

    if (!isStatutEnCours && !row.reparateur) {
      showRowError(
        row._id,
        `Le réparateur est obligatoire pour "${newStatusLabel}"`,
        5000
      );
      setEditingStatusId(null);
      return;
    }

    clearRowError(row._id);

    try {
      setUpdatingStatusId(row._id);
      const res = await updateReparation(row._id, { status: newStatusId });
      const updated = res.data;

      setReparations((prev) =>
        prev.map((r) => (r._id === row._id ? { ...r, ...updated } : r))
      );

      setSuccess(`Statut mis à jour : ${updated.status?.label || ""}`);
      setTimeout(() => setSuccess(""), 2500);
    } catch (err) {
      showRowError(
        row._id,
        err.response?.data?.message || "Erreur lors du changement",
        5000
      );
    } finally {
      setUpdatingStatusId(null);
      setEditingStatusId(null);
    }
  };

  // ============================================================
  // SUPPRESSION
  // ============================================================
  const handleDelete = async () => {
    if (!canDelete) {
      setError("Vous n'avez pas la permission de supprimer");
      setShowDeleteDialog(false);
      return;
    }

    try {
      await deleteReparation(selectedReparation._id);
      setSuccess("Réparation supprimée avec succès");
      setShowDeleteDialog(false);
      loadReparations();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur");
      setShowDeleteDialog(false);
    }
  };

  const handleDeleteMany = async () => {
    if (!canDelete) {
      setError("Vous n'avez pas la permission de supprimer");
      setShowDeleteManyDialog(false);
      return;
    }

    setDeletingMany(true);
    try {
      const ids = selectedRows.map((r) => r._id);
      const res = await deleteManyReparations(ids);

      setSuccess(`${res.deletedCount || 0} réparation(s) supprimée(s)`);
      setShowDeleteManyDialog(false);
      clearSelection();
      loadReparations();
      setTimeout(() => setSuccess(""), 4000);
    } catch (err) {
      setError(
        err.response?.data?.message || "Erreur lors de la suppression multiple"
      );
      setShowDeleteManyDialog(false);
    } finally {
      setDeletingMany(false);
    }
  };

  const handleExportExcel = async () => {
    if (selectedRows.length > 0) {
      await exportReparations({
        reparations: selectedRows,
        filters: {
          ...filters,
          selection: `${selectedRows.length} réparation(s) sélectionnée(s)`,
        },
      });
      return;
    }
    await exportReparations({
      reparations: reparations,
      filters: filters,
    });
  };

  const handleSelectedRowsChange = ({ selectedRows }) => {
    setSelectedRows(selectedRows);
  };

  // ✅ Stats calculées SUR LA PAGE COURANTE + revenus clôturés
  const stats = useMemo(() => {
    const total = reparations.length;
    const impayees = reparations.filter((r) => {
      const prixTotal = r.prixTotal || r.prix || 0;
      const acompte = r.acompte || 0;
      return prixTotal - acompte > 0;
    }).length;
    const enCours = reparations.filter((r) => {
      const label = normalizeLabel(r.status?.label);
      return label === STATUT_EN_COURS;
    }).length;
    const terminees = reparations.filter((r) => {
      const label = normalizeLabel(r.status?.label);
      return STATUTS_TERMINES.includes(label);
    }).length;

    const totalEncaisse = reparations
      .filter((r) => r.dateCloture)
      .reduce(
        (sum, r) =>
          sum + (Number(r.acompte) || Number(r.prixTotal) || Number(r.prix) || 0),
        0
      );

    return { total, impayees, enCours, terminees, totalEncaisse };
  }, [reparations]);

  // ============================================================
  // ✅ FILTRAGE PAR RETARD
  // ============================================================
  // (Avant : filtre fait ici sur la seule page chargée → liste vide ou incomplète avec beaucoup
  //  de dossiers, car les retards sont les plus anciens. Désormais filtré par le serveur : params.retard.)
  const reparationsFilteredByRetard = reparations;

  const sortedReparations = useMemo(() => {
    return reparationsFilteredByRetard;
  }, [reparationsFilteredByRetard]);

  // ============================================================
  // ✅ COMPTEUR "SANS RÉPARATEUR"
  // ============================================================
  const countSansReparateur = useMemo(() => {
    return reparations.filter((r) => {
      const label = normalizeLabel(r.status?.label);
      const requires = !STATUTS_SANS_REPARATEUR_OBLIGATOIRE_LABEL.some((s) =>
        label.includes(s)
      );
      return requires && !r.reparateur;
    }).length;
  }, [reparations]);

  // ============================================================
  // COLONNES
  // ============================================================
  const columns = [
    {
      name: "Actions",
      center: true,
      width: "130px",
      cell: (row) => (
        <div style={{ display: "flex", gap: "3px", justifyContent: "center" }}>
          <button
            className="btn-icon"
            onClick={(e) => {
              e.stopPropagation();
              const url = isRetardMode ? `/reparations/${row._id}?retard=1` : `/reparations/${row._id}`;
              navigate(url);
            }}
            title="Voir"
          >
            <FaEye size={11} />
          </button>
          <button
            className="btn-icon"
            onClick={(e) => {
              e.stopPropagation();
              handleEdit(row);
            }}
            title="Modifier"
          >
            <FaEdit size={11} />
          </button>
          <button
            className="btn-icon"
            onClick={(e) => {
              e.stopPropagation();
              const token = localStorage.getItem("accessToken");
              const apiUrl =
                import.meta.env.VITE_API_URL || "http://localhost:5000/api";
              fetch(`${apiUrl}/reparations/${row._id}/ticket`, {
                headers: { Authorization: `Bearer ${token}` },
              })
                .then((res) => res.text())
                .then((html) => {
                  const win = window.open("", "_blank", "width=400,height=600");
                  win.document.write(html);
                  win.document.close();
                  win.onload = () => setTimeout(() => win.print(), 500);
                });
            }}
            title="Imprimer"
          >
            <FaPrint size={11} />
          </button>

          {canDelete && (
            <button
              className="btn-icon btn-icon-danger"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedReparation(row);
                setShowDeleteDialog(true);
              }}
              title="Supprimer"
            >
              <FaTrash size={11} />
            </button>
          )}
        </div>
      ),
    },
    {
      name: "N°",
      selector: (row) => row.numero,
      sortable: true,
      width: "130px", // ✅ numéros préfixés par le code boutique
      cell: (row) => {
        const query = (filters.search || "").trim();
        const numero = String(row.numero || "");

        if (query && numero.toLowerCase().includes(query.toLowerCase())) {
          const idx = numero.toLowerCase().indexOf(query.toLowerCase());
          const before = numero.slice(0, idx);
          const match = numero.slice(idx, idx + query.length);
          const after = numero.slice(idx + query.length);

          return (
            <span
              className="badge-modern badge-modern-primary"
              style={{ fontSize: "10px", fontFamily: "monospace", padding: "3px 7px" }}
            >
              {before}
              <mark
                style={{
                  background: "var(--success)", color: "white",
                  padding: "0 3px", borderRadius: "3px", fontWeight: "800",
                }}
              >
                {match}
              </mark>
              {after}
            </span>
          );
        }

        return (
          <span
            className="badge-modern badge-modern-primary"
            style={{ fontSize: "10px", fontFamily: "monospace", padding: "3px 7px" }}
          >
            {numero}
          </span>
        );
      },
    },
    // ✅ MULTI-TENANT : colonne boutique en mode "Toutes mes boutiques"
    ...(isAllBoutiques
      ? [{
          name: "Boutique",
          selector: (row) => row.boutique?.nom,
          sortable: true,
          width: "130px",
          cell: (row) => (
            <span className="badge-modern badge-modern-gray" title={row.boutique?.nom}>
              {row.boutique?.code || "—"}
            </span>
          ),
        }]
      : []),
    {
      name: "Client",
      selector: (row) => row.client?.nom,
      sortable: true,
      grow: 2,
      minWidth: "190px",
      cell: (row) => {
        const codeFidelite = row.client?.codeFidelite;
        return (
          <div style={{ padding: "2px 0" }}>
            <div
              style={{
                fontWeight: "600", fontSize: "12.5px", color: "var(--gray-800)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {row.client?.nom || "N/A"}
            </div>
            {row.client?.phone && (
              <div style={{ fontSize: "10.5px", color: "var(--gray-500)", marginTop: "1px" }}>
                📞 {row.client.phone}
              </div>
            )}
            {codeFidelite && (
              <div
                style={{
                  fontSize: "10px", color: "var(--warning)", marginTop: "2px",
                  fontFamily: "monospace", fontWeight: "700",
                  display: "flex", alignItems: "center", gap: "4px",
                }}
              >
                <FaGift size={9} /> {codeFidelite}
              </div>
            )}
            {row.client?.zone && (
              <div
                style={{
                  fontSize: "10px", color: "var(--gray-400)", marginTop: "1px",
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}
              >
                <FaMapMarkedAlt size={8} /> {row.client.zone}
              </div>
            )}
          </div>
        );
      },
    },
    {
      name: "Appareil",
      selector: (row) => `${row.marque?.nom || ""} ${row.modele?.nom || ""}`.trim(),
      sortable: true,
      grow: 1.5,
      minWidth: "140px",
      cell: (row) => (
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: "600", fontSize: "12.5px", color: "var(--gray-800)",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}
          >
            {row.marque?.nom || "-"} {row.modele?.nom || ""}
          </div>
          <div
            style={{
              fontSize: "10.5px", color: "var(--gray-500)",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}
          >
            {row.objet?.nom}
          </div>
        </div>
      ),
    },
    {
      name: "Panne(s)",
      selector: (row) => {
        if (Array.isArray(row.panneType)) return row.panneType.join(", ");
        return row.panneType || "";
      },
      sortable: true,
      grow: 1.5,
      minWidth: "150px",
      cell: (row) => {
        const pannes = Array.isArray(row.panneType) ? row.panneType : row.panneType ? [row.panneType] : [];
        if (pannes.length === 0) {
          return <span style={{ fontSize: "11px", color: "var(--gray-400)", fontStyle: "italic" }}>-</span>;
        }
        return (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "3px" }}>
            {pannes.slice(0, 2).map((p, i) => (
              <span
                key={i}
                style={{
                  padding: "2px 6px", background: "var(--warning-light)", color: "var(--warning)",
                  borderRadius: "6px", fontSize: "10px", fontWeight: "600",
                  whiteSpace: "nowrap", maxWidth: "100px",
                  overflow: "hidden", textOverflow: "ellipsis",
                }}
              >
                {p}
              </span>
            ))}
            {pannes.length > 2 && (
              <span
                style={{
                  padding: "2px 6px", background: "var(--gray-200)", color: "var(--gray-700)",
                  borderRadius: "6px", fontSize: "10px", fontWeight: "700",
                }}
                title={pannes.slice(2).join(", ")}
              >
                +{pannes.length - 2}
              </span>
            )}
          </div>
        );
      },
    },
    {
      name: "Statut",
      selector: (row) => row.status?.label,
      sortable: true,
      center: true,
      width: "180px",
      cell: (row) => {
        const imprevusEnAttente = row.imprevusEnAttente || 0;
        const currentLabel = normalizeLabel(row.status?.label);
        const isEditable = STATUTS_EDITABLES.includes(currentLabel);
        const isEditing = editingStatusId === row._id;
        const isUpdating = updatingStatusId === row._id;

        const currentRequiresReparateur =
          !STATUTS_SANS_REPARATEUR_OBLIGATOIRE_LABEL.some((s) =>
            currentLabel.includes(s)
          );
        const needsReparateur = currentRequiresReparateur && !row.reparateur;

        const rowError = rowErrors[row._id];

        if (isEditing && isEditable) {
          return (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ display: "flex", alignItems: "center", gap: "4px" }}
            >
              <select
                autoFocus
                value={row.status?._id || ""}
                onChange={(e) => handleQuickStatusChange(row, e.target.value)}
                onBlur={() => {
                  setTimeout(() => setEditingStatusId(null), 150);
                }}
                disabled={isUpdating}
                style={{
                  fontSize: "11px",
                  padding: "3px 6px",
                  borderRadius: "6px",
                  border: "1px solid var(--primary)",
                  background: "var(--surface)",
                  cursor: isUpdating ? "wait" : "pointer",
                  minWidth: "110px",
                }}
              >
                {editableStatuses.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.label}
                  </option>
                ))}
              </select>
              {isUpdating && (
                <FaSpinner
                  size={11}
                  className="spin"
                  style={{ color: "var(--primary)" }}
                />
              )}
            </div>
          );
        }

        return (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "3px",
            }}
          >
            {rowError && (
              <div
                style={{
                  fontSize: "9.5px",
                  fontWeight: "700",
                  color: "white",
                  background: "var(--danger)",
                  padding: "4px 8px",
                  borderRadius: "6px",
                  maxWidth: "170px",
                  textAlign: "center",
                  lineHeight: "1.3",
                  boxShadow: "0 2px 8px rgba(239,68,68,0.4)",
                  animation: "shakeIn 400ms ease",
                }}
              >
                ⚠️ {rowError}
              </div>
            )}

            <span
              className="badge-modern"
              onClick={(e) => {
                if (!isEditable || isUpdating) return;
                e.stopPropagation();
                setEditingStatusId(row._id);
              }}
              title={
                isEditable
                  ? needsReparateur
                    ? "⚠️ Réparateur manquant — cliquer pour changer le statut"
                    : "Cliquer pour changer le statut"
                  : ""
              }
              style={{
                background: row.status?.color || "var(--gray-500)",
                color: "white",
                whiteSpace: "nowrap",
                fontSize: "10px",
                padding: "3px 8px",
                cursor: isEditable ? "pointer" : "default",
                opacity: isUpdating ? 0.6 : 1,
                transition: "transform 100ms ease, opacity 100ms ease",
                border: isEditable ? "1px dashed rgba(255,255,255,0.5)" : "none",
              }}
              onMouseEnter={(e) => {
                if (isEditable) e.currentTarget.style.transform = "scale(1.05)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = "scale(1)";
              }}
            >
              {row.status?.label || "N/A"}
              {isUpdating && " ⏳"}
            </span>

            {needsReparateur && (
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: "700",
                  color: "var(--danger)",
                  background: "var(--danger-light)",
                  padding: "1px 6px",
                  borderRadius: "6px",
                  display: "flex",
                  alignItems: "center",
                  gap: "3px",
                  whiteSpace: "nowrap",
                  border: "1px solid rgba(239,68,68,0.25)",
                }}
                title="Aucun réparateur assigné sur cette réparation"
              >
                <FaExclamationTriangle size={8} /> Sans réparateur
              </span>
            )}

            {imprevusEnAttente > 0 && (
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: "700",
                  color: "var(--warning)",
                  background: "var(--warning-light)",
                  padding: "1px 6px",
                  borderRadius: "6px",
                  whiteSpace: "nowrap",
                }}
              >
                ⚠️ {imprevusEnAttente}
              </span>
            )}
          </div>
        );
      },
    },
    {
      name: "Prix",
      selector: (row) => row.prix,
      sortable: true,
      width: "85px",
      right: true,
      cell: (row) => (
        <div style={{ textAlign: "right" }}>
          <div style={{ fontWeight: "700", fontSize: "12.5px", color: "var(--gray-800)" }}>
            {(row.prixTotal || row.prix || 0).toFixed(2)}
          </div>
          <div style={{ fontSize: "9.5px", color: "var(--gray-500)" }}>DT</div>
        </div>
      ),
    },
    {
      name: "Reste",
      selector: (row) => (row.prix || 0) - (row.acompte || 0),
      sortable: true,
      width: "85px",
      right: true,
      cell: (row) => {
        const reste = (row.prixTotal || row.prix || 0) - (row.acompte || 0);
        return (
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontWeight: "700", fontSize: "12.5px",
                color: reste > 0 ? "var(--danger)" : "var(--success)",
              }}
            >
              {reste.toFixed(2)}
            </div>
            <div style={{ fontSize: "9.5px", color: "var(--gray-500)" }}>DT</div>
          </div>
        );
      },
    },
    {
      name: "Modifié par",
      selector: (row) => {
        const { user: u } = getLastModificationInfo(row);
        return u?.firstName || "";
      },
      sortable: true,
      width: "140px",
      cell: (row) => {
        const { user: u, date } = getLastModificationInfo(row);
        if (!u) {
          return <span style={{ fontSize: "11px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>;
        }
        return (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "24px", height: "24px", borderRadius: "6px",
                background: "linear-gradient(135deg, #8b5cf6, #6d28d9)", color: "white",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "9px", fontWeight: "700", flexShrink: 0,
              }}
            >
              {u.firstName?.charAt(0) || u.username?.charAt(0) || "?"}
              {u.lastName?.charAt(0) || ""}
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: "11.5px", color: "var(--gray-700)",
                  overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                }}
              >
                {u.firstName || u.username || "—"}
              </div>
              {date && (
                <div
                  style={{ fontSize: "9.5px", color: "var(--primary)", fontWeight: 600 }}
                  title={`Modifié le ${new Date(date).toLocaleString("fr-FR")}`}
                >
                  ✏️ {new Date(date).toLocaleDateString("fr-FR")}
                </div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      name: "Réparateur",
      selector: (row) => row.reparateur?.firstName,
      sortable: true,
      width: "120px",
      cell: (row) =>
        row.reparateur ? (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "24px", height: "24px", borderRadius: "6px",
                background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
                color: "white", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: "9px", fontWeight: "700", flexShrink: 0,
              }}
            >
              {row.reparateur.firstName?.charAt(0)}
              {row.reparateur.lastName?.charAt(0)}
            </div>
            <span
              style={{
                fontSize: "11.5px", color: "var(--gray-700)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {row.reparateur.firstName}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: "11px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>
        ),
    },
    {
      name: "Réparateur SAV",
      selector: (row) => row.reparateurSAV?.firstName,
      sortable: true,
      width: "130px",
      cell: (row) =>
        row.reparateurSAV ? (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "24px", height: "24px", borderRadius: "6px",
                background: "linear-gradient(135deg, var(--warning), #d97706)",
                color: "white", display: "flex", alignItems: "center",
                justifyContent: "center", fontSize: "9px", fontWeight: "700", flexShrink: 0,
              }}
            >
              {row.reparateurSAV.firstName?.charAt(0)}
              {row.reparateurSAV.lastName?.charAt(0)}
            </div>
            <span
              style={{
                fontSize: "11.5px", color: "var(--gray-700)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {row.reparateurSAV.firstName}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: "11px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>
        ),
    },
    {
      name: "Commercial",
      selector: (row) => row.createdBy?.firstName,
      sortable: true,
      width: "120px",
      cell: (row) =>
        row.createdBy ? (
          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <div
              style={{
                width: "24px", height: "24px", borderRadius: "6px",
                background: "linear-gradient(135deg, var(--warning), #d97706)", color: "white",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: "9px", fontWeight: "700", flexShrink: 0,
              }}
            >
              {row.createdBy.firstName?.charAt(0)}
              {row.createdBy.lastName?.charAt(0)}
            </div>
            <span
              style={{
                fontSize: "11.5px", color: "var(--gray-700)",
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}
            >
              {row.createdBy.firstName}
            </span>
          </div>
        ) : (
          <span style={{ fontSize: "11px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>
        ),
    },
    {
      name: "Date",
      selector: (row) => row.createdAt,
      sortable: true,
      width: "90px",
      cell: (row) => (
        <span style={{ fontSize: "11px", color: "var(--gray-600)" }}>
          {new Date(row.createdAt).toLocaleDateString("fr-FR")}
        </span>
      ),
    },
    {
      name: "🔒 Clôture",
      selector: (row) => row.dateCloture,
      sortable: true,
      width: "110px",
      center: true,
      cell: (row) => {
        if (!row.dateCloture) {
          return (
            <span
              style={{
                fontSize: "10px",
                color: "var(--gray-400)",
                fontStyle: "italic",
              }}
            >
              —
            </span>
          );
        }
        return (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1px" }}>
            <FaLock size={9} style={{ color: "var(--success)" }} />
            <span
              style={{
                fontSize: "10.5px",
                color: "var(--success)",
                fontWeight: "700",
              }}
              title={`Clôturée le ${new Date(row.dateCloture).toLocaleString("fr-FR")}`}
            >
              {new Date(row.dateCloture).toLocaleDateString("fr-FR")}
            </span>
          </div>
        );
      },
    },
  ];

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="fade-in-up">
      {/* ==================== HEADER ==================== */}
      <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "var(--gray-900)", marginBottom: "4px" }}>
            Réparations
          </h1>
          <p style={{ fontSize: "13px", color: "var(--gray-500)", margin: 0 }}>
            <strong style={{ color: "var(--gray-800)" }}>{totalCount}</strong> réparation(s) au total
            {selectedRows.length > 0 && (
              <span style={{ color: "var(--primary)", fontWeight: "600", marginLeft: "8px" }}>
                • {selectedRows.length} sélectionnée(s)
              </span>
            )}
          </p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          {selectedRows.length > 0 && (
            <button className="btn-modern btn-modern-outline" onClick={clearSelection} title="Désélectionner tout">
              <FaTimes /> Désélectionner
            </button>
          )}

          {selectedRows.length > 0 && canDelete && (
            <button
              className="btn-modern btn-modern-danger"
              onClick={() => setShowDeleteManyDialog(true)}
              title={`Supprimer les ${selectedRows.length} réparations sélectionnées`}
            >
              <FaTrash /> Supprimer ({selectedRows.length})
            </button>
          )}

          <ExportButton
            onExport={handleExportExcel}
            label={selectedRows.length > 0 ? `Exporter (${selectedRows.length})` : "Excel"}
          />

          <button className="btn-modern btn-modern-primary" onClick={handleNew}>
            <FaPlus /> Nouvelle réparation
          </button>
        </div>
      </div>

      {/* ==================== ALERTES ==================== */}
      {success && (
        <div
          style={{
            padding: "12px 16px", background: "var(--success-light)", color: "var(--success)",
            borderRadius: "10px", marginBottom: "20px", fontSize: "13px", fontWeight: "500",
          }}
        >
          ✅ {success}
        </div>
      )}
      {error && (
        <div
          style={{
            padding: "12px 16px", background: "var(--danger-light)", color: "var(--danger)",
            borderRadius: "10px", marginBottom: "20px", fontSize: "13px", fontWeight: "500",
          }}
        >
          ⚠️ {error}
        </div>
      )}

      {/* ==================== BANDEAU RETARD ==================== */}
      {isRetardMode && (
        <div
          style={{
            padding: "14px 18px",
            background: "linear-gradient(135deg, #fef2f2, #fee2e2)",
            border: "1px solid #fecaca",
            borderRadius: "12px",
            marginBottom: "20px",
            display: "flex",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              width: "40px", height: "40px", borderRadius: "10px",
              background: "linear-gradient(135deg, #ef4444, #dc2626)",
              color: "white", display: "flex", alignItems: "center",
              justifyContent: "center", fontSize: "16px", flexShrink: 0,
            }}
          >
            <FaExclamationTriangle />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "14px", fontWeight: "800", color: "#991b1b" }}>
              🚨 Mode "Réparations en retard"
            </div>
            <div style={{ fontSize: "12px", color: "#dc2626", fontWeight: "600", marginTop: "2px" }}>
              Vous voyez uniquement les réparations en cours depuis plus de 48h.
            </div>
          </div>
          <button
            onClick={exitRetardMode}
            className="btn-modern btn-modern-outline"
            style={{ fontSize: "12px", padding: "8px 14px", borderColor: "#dc2626", color: "#dc2626" }}
          >
            <FaTimes size={10} /> Afficher tout
          </button>
        </div>
      )}

      {/* ==================== STATS (4 ou 5 cartes selon rôle) ==================== */}
      <div className="row g-3 mb-4">
        {[
          { label: "Total affiché", value: stats.total, icon: <FaTools />, color: "var(--primary)", bg: "rgba(var(--primary-rgb), 0.1)" },
          { label: "Impayées", value: stats.impayees, icon: <FaMoneyBillWave />, color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)" },
          { label: "En cours", value: stats.enCours, icon: <FaSpinner />, color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
          { label: "Terminées", value: stats.terminees, icon: <FaCheckCircle />, color: "#10b981", bg: "rgba(16, 185, 129, 0.1)" },
          // ✅ Carte "Revenus clôturés" uniquement pour l'admin
          ...(isAdmin
            ? [{
                label: "Revenus clôturés (page)",
                value: `${stats.totalEncaisse.toFixed(2)} DT`,
                icon: <FaLock />,
                color: "#059669",
                bg: "rgba(5, 150, 105, 0.1)",
                isText: true,
              }]
            : []),
        ].map((stat, i) => (
          <div key={i} className={`col-6 ${isAdmin ? "col-lg-4 col-xl" : "col-lg-3"}`}>
            <StatCard icon={stat.icon} label={stat.label} value={stat.value} color={stat.color} bg={stat.bg} />
          </div>
        ))}
      </div>

      {/* ==================== FILTRES ==================== */}
      {/* Téléphone : deux boutons indépendants (dates / autres filtres) */}
      <div className="mobile-filter-toggles">
        <button
          type="button"
          className={`mobile-filter-toggle ${panneauxMobile.periode ? "actif" : ""}`}
          onClick={() => basculerPanneau("periode")}
          aria-expanded={panneauxMobile.periode}
        >
          <FaCalendarAlt /> Période
          {periodeCount > 0 && <span className="count">{periodeCount}</span>}
        </button>
        <button
          type="button"
          className={`mobile-filter-toggle ${panneauxMobile.criteres ? "actif" : ""}`}
          onClick={() => basculerPanneau("criteres")}
          aria-expanded={panneauxMobile.criteres}
        >
          <FaFilter /> Filtres
          {criteresCount > 0 && <span className="count">{criteresCount}</span>}
        </button>
      </div>
      <div className={`card-modern mb-3 filter-card mobile-collapsible ${panneauxMobile.periode || panneauxMobile.criteres ? "" : "collapsed"}`}>
        {/* ---- Section 1 : Périodes ---- */}
        <div className={`filter-section mobile-collapsible ${panneauxMobile.periode ? "" : "collapsed"}`}>
          <div className="filter-section-title">
            <FaCalendarAlt size={11} /> Périodes
          </div>

          <div className="filter-grid filter-grid-dates">
            <div className="filter-field">
              <label className="filter-label">Reçu — Du</label>
              <input
                type="date"
                name="dateDebut"
                className="form-control-modern"
                value={filters.dateDebut}
                onChange={handleFilterChange}
              />
            </div>

            <div className="filter-field">
              <label className="filter-label">Reçu — Au</label>
              <input
                type="date"
                name="dateFin"
                className="form-control-modern"
                value={filters.dateFin}
                onChange={handleFilterChange}
              />
            </div>

            <div className="filter-field">
              <label className="filter-label" title="Date de dernière modification">
                Modifié — Du
              </label>
              <input
                type="date"
                name="dateModifDebut"
                className="form-control-modern"
                value={filters.dateModifDebut}
                onChange={handleFilterChange}
              />
            </div>

            <div className="filter-field">
              <label className="filter-label" title="Date de dernière modification">
                Modifié — Au
              </label>
              <input
                type="date"
                name="dateModifFin"
                className="form-control-modern"
                value={filters.dateModifFin}
                onChange={handleFilterChange}
              />
            </div>

            {/* ✅ Filtres clôture réservés à l'admin */}
            {isAdmin && (
              <>
                <div className="filter-field filter-field-success">
                  <label className="filter-label" title="Date de clôture (réparation soldée)">
                    <FaLock size={10} /> Clôture — Du
                  </label>
                  <input
                    type="date"
                    name="dateClotureDebut"
                    className="form-control-modern"
                    value={filters.dateClotureDebut}
                    onChange={handleFilterChange}
                  />
                </div>

                <div className="filter-field filter-field-success">
                  <label className="filter-label" title="Date de clôture (réparation soldée)">
                    <FaLock size={10} /> Clôture — Au
                  </label>
                  <input
                    type="date"
                    name="dateClotureFin"
                    className="form-control-modern"
                    value={filters.dateClotureFin}
                    onChange={handleFilterChange}
                  />
                </div>
              </>
            )}
          </div>
          {periodeCount > 0 && (
            <div className="filter-actions">
              <button
                type="button"
                className="btn-modern btn-modern-outline filter-action-btn"
                onClick={() => {
                  setFilters((prev) => ({ ...prev, ...Object.fromEntries(CHAMPS_PERIODE.map((k) => [k, ""])) }));
                  setPage(1);
                }}
              >
                <FaTimes size={11} /> Effacer les dates
              </button>
            </div>
          )}
        </div>

        {/* ---- Section 2 : Critères ---- */}
        <div className={`filter-section mobile-collapsible ${panneauxMobile.criteres ? "" : "collapsed"}`}>
          <div className="filter-section-title">
            <FaFilter size={11} /> Critères
          </div>

          <div className="filter-grid filter-grid-criteria">
            <div className="filter-field">
              <MultiSelect
                label="Famille"
                icon={<FaBoxes size={10} />}
                options={familleOptions}
                value={filters.famille}
                onChange={(v) => handleMultiChange("famille", v)}
                placeholder="Toutes"
              />
            </div>

            <div className="filter-field">
              <MultiSelect
                label="Catégorie"
                icon={<FaBoxes size={10} />}
                options={categorieOptions}
                value={filters.categorie}
                onChange={(v) => handleMultiChange("categorie", v)}
                placeholder={filters.famille.length > 0 ? "Toutes (famille)" : "Toutes"}
              />
            </div>

            <div className="filter-field">
              <MultiSelect
                label="Statut"
                icon={<FaFilter size={10} />}
                options={statusOptions}
                value={filters.status}
                onChange={(v) => handleMultiChange("status", v)}
                placeholder="Tous"
              />
            </div>

            <div className="filter-field">
              <MultiSelect
                label="Réparateur"
                icon={<FaTools size={10} />}
                options={reparateurOptions}
                value={filters.reparateur}
                onChange={(v) => handleMultiChange("reparateur", v)}
                placeholder="Tous"
              />
            </div>

            <div className="filter-field">
              <MultiSelect
                label="Commercial"
                icon={<FaBriefcase size={10} />}
                options={commercialOptions}
                value={filters.commercial}
                onChange={(v) => handleMultiChange("commercial", v)}
                placeholder="Tous"
              />
            </div>

            <div className="filter-field">
              <MultiSelect
                label="Zone"
                icon={<FaMapMarkedAlt size={10} />}
                options={zoneOptions}
                value={filters.zone}
                onChange={(v) => handleMultiChange("zone", v)}
                placeholder="Toutes les zones"
              />
            </div>
          </div>

          {/* Actions filtres */}
          {(hasActiveFilters || countSansReparateur > 0) && (
            <div className="filter-actions">
              {countSansReparateur > 0 && (
                <button
                  className="btn-modern btn-modern-outline filter-action-btn filter-action-danger"
                  onClick={() => {
                    setError(
                      `⚠️ ${countSansReparateur} réparation(s) sans réparateur sur cette page. Utilisez la colonne "Statut" pour les identifier (badge rouge).`
                    );
                    setTimeout(() => setError(""), 5000);
                  }}
                  title="Voir les réparations sans réparateur"
                >
                  <FaExclamationTriangle size={11} /> Sans réparateur ({countSansReparateur})
                </button>
              )}

              {hasActiveFilters && (
                <button
                  className="btn-modern btn-modern-outline filter-action-btn"
                  onClick={resetFilters}
                >
                  <FaTimes size={12} /> Effacer les filtres ({activeCount})
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ==================== RECHERCHE (au-dessus du tableau) ==================== */}
      <div className="search-bar-wrapper">
        <div className="search-bar">
          <FaSearch className="search-bar-icon" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="search-bar-input"
            placeholder="Rechercher : reçu, code fidélité, téléphone, client, marque..."
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput("")}
              className="search-bar-clear"
              title="Effacer la recherche"
            >
              <FaTimes size={12} />
            </button>
          )}
        </div>

        <div className="search-bar-meta">
          <span>
            <strong>{totalCount}</strong> résultat{totalCount > 1 ? "s" : ""}
            {hasActiveFilters && " (filtré)"}
          </span>
          {selectedRows.length > 0 && (
            <span className="search-bar-selected">
              • {selectedRows.length} sélectionnée(s)
            </span>
          )}
        </div>
      </div>

      {/* ==================== TABLEAU ==================== */}
      <div style={{ width: "100%", overflow: "hidden" }}>
        <DataTable
          columns={columns}
          data={sortedReparations}
          loading={loading}
          actions={false}
          searchable={false}
          onRowClicked={selectedRows.length > 0 ? undefined : (row) => {
            const url = isRetardMode ? `/reparations/${row._id}?retard=1` : `/reparations/${row._id}`;
            navigate(url);
          }}
          emptyMessage={isRetardMode ? "Aucune réparation en retard 🎉" : "Aucune réparation trouvée"}
          emptyGuide={isRetardMode ? null : {
            texte: "Chaque appareil reçu devient une réparation : client, appareil, panne, prix et acompte. Un reçu avec QR code de suivi est imprimé pour le client.",
            action: { label: "Nouvelle réparation", onClick: handleNew },
            video: "presentation-atelier",
          }}

          pagination
          paginationServer
          paginationTotalRows={totalCount}
          paginationPerPage={perPage}
          paginationDefaultPage={page}
          onChangePage={(newPage) => setPage(newPage)}
          onChangeRowsPerPage={(newPerPage, newPage) => {
            setPerPage(newPerPage);
            setPage(newPage);
          }}

          dense={true}
          selectableRows={true}
          onSelectedRowsChange={handleSelectedRowsChange}
          clearSelectedRows={toggleCleared}
        />
      </div>

      {/* ==================== DIALOGS ==================== */}
      {canDelete && (
        <ConfirmDialog
          show={showDeleteDialog}
          onClose={() => setShowDeleteDialog(false)}
          onConfirm={handleDelete}
          title="Supprimer la réparation"
          message={`Êtes-vous sûr de vouloir supprimer la réparation ${selectedReparation?.numero} ?`}
          confirmText="Supprimer"
        />
      )}

      {canDelete && (
        <ConfirmDialog
          show={showDeleteManyDialog}
          onClose={() => setShowDeleteManyDialog(false)}
          onConfirm={handleDeleteMany}
          title={`Supprimer ${selectedRows.length} réparation(s)`}
          message={`Êtes-vous sûr de vouloir supprimer les ${selectedRows.length} réparations sélectionnées ? Cette action est irréversible.\n\nN° : ${selectedRows.slice(0, 5).map((r) => r.numero).join(", ")}${selectedRows.length > 5 ? ` et ${selectedRows.length - 5} autre(s)...` : ""}`}
          confirmText={deletingMany ? "Suppression..." : "Supprimer tout"}
        />
      )}

      <style>{`
        /* ==================== CARTE FILTRES ==================== */
        .filter-card { padding: 18px 20px; }

        .filter-section + .filter-section {
          margin-top: 16px;
          padding-top: 16px;
          border-top: 1px dashed var(--gray-200);
        }

        .filter-section-title {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.6px;
          color: var(--gray-500);
          margin-bottom: 10px;
        }

        /* ---- Grilles responsive ---- */
        .filter-grid {
          display: grid;
          gap: 12px;
          width: 100%;
        }

        .filter-grid-dates {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }

        .filter-grid-criteria {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }

        .filter-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        .filter-field .form-control-modern {
          height: 44px;
          width: 100%;
        }

        .filter-field-success .form-control-modern {
          border-color: var(--success) !important;
        }

        .filter-label {
          font-size: 10.5px;
          font-weight: 700;
          color: var(--gray-500);
          text-transform: uppercase;
          letter-spacing: 0.4px;
          display: flex;
          align-items: center;
          gap: 5px;
          padding-left: 2px;
        }

        .filter-field-success .filter-label {
          color: var(--success);
        }

        /* ---- Actions ---- */
        .filter-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          justify-content: flex-end;
          margin-top: 14px;
        }

        .filter-action-btn {
          height: 38px;
          padding: 0 16px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          white-space: nowrap;
        }

        .filter-action-danger {
          border-color: var(--danger) !important;
          color: var(--danger) !important;
        }

        /* ==================== BARRE DE RECHERCHE ==================== */
        .search-bar-wrapper {
          display: flex;
          align-items: center;
          gap: 16px;
          margin-bottom: 12px;
          flex-wrap: wrap;
          width: 100%;
        }

        .search-bar {
          position: relative;
          flex: 1 1 100%;
          min-width: min(240px, 100%);
        }

        .search-bar-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--gray-400);
          font-size: 14px;
          pointer-events: none;
          z-index: 1;
        }

        .search-bar-input {
          width: 100%;
          height: 48px;
          padding: 0 44px 0 44px;
          border: 1.5px solid var(--gray-200);
          border-radius: 12px;
          background: var(--surface);
          font-size: 13.5px;
          color: var(--gray-800);
          transition: border-color 150ms ease, box-shadow 150ms ease;
        }

        .search-bar-input:focus {
          outline: none;
          border-color: var(--primary);
          box-shadow: 0 0 0 4px rgba(var(--primary-rgb), 0.1);
        }

        .search-bar-clear {
          position: absolute;
          right: 12px;
          top: 50%;
          transform: translateY(-50%);
          background: var(--gray-100);
          border: none;
          border-radius: 50%;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--gray-600);
          transition: background 150ms ease;
        }

        .search-bar-clear:hover { background: var(--gray-200); }

        .search-bar-meta {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12.5px;
          color: var(--gray-500);
          white-space: nowrap;
        }

        .search-bar-meta strong { color: var(--gray-800); }

        .search-bar-selected {
          color: var(--primary);
          font-weight: 600;
        }

        /* ==================== RESPONSIVE ==================== */
        @media (max-width: 1200px) {
          .filter-grid-dates,
          .filter-grid-criteria {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 768px) {
          .filter-grid-dates,
          .filter-grid-criteria {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .filter-actions { justify-content: stretch; }
          .filter-action-btn { flex: 1 1 100%; justify-content: center; }

          .search-bar-wrapper { flex-direction: column; align-items: stretch; }
          .search-bar-meta { justify-content: flex-start; }
        }

        @media (max-width: 480px) {
          .filter-grid-dates,
          .filter-grid-criteria {
            grid-template-columns: 1fr;
          }
        }

        /* ==================== TABLE ==================== */
        .rdt_TableHeadRow { min-height: 42px !important; }
        .rdt_TableRow { min-height: 52px !important; }
        .rdt_TableCell { padding: 8px 10px !important; font-size: 12.5px !important; }
        .rdt_TableCol { padding: 8px 10px !important; }
        .rdt_TableWrapper { width: 100% !important; overflow-x: auto !important; }
        .rdt_Table { width: 100% !important; }

        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }

        @keyframes shakeIn {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-4px); }
          40%, 80% { transform: translateX(4px); }
        }
      `}</style>
    </div>
  );
};

export default ReparationsList;