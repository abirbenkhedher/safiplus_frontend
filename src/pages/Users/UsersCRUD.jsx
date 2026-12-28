import { useState, useEffect, useMemo } from "react";
import Pourquoi from "../../components/assistant/Pourquoi";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaToggleOn,
  FaToggleOff,
  FaSearch,
  FaUser,
  FaKey,
  FaUserCog,
  FaSave,
  FaTimes,
  FaCrown,
  FaBriefcase,
  FaWrench,
  FaEnvelope,
  FaShieldAlt,
  FaCheck,
  FaLayerGroup,
  FaPhone,
  FaEye,
  FaEyeSlash,
  FaClock,
  FaTools,
  FaChartBar,
} from "react-icons/fa";
import {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  getAvailableModules,
  getCreditsEmployes,
} from "../../api/users";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import DataTable from "../../components/common/DataTable";

const UsersCRUD = () => {
  const [users, setUsers] = useState([]);
  const [availableModules, setAvailableModules] = useState([]);
  // ✅ Seul un admin peut créer / nommer un administrateur
  const [canManageAdmins, setCanManageAdmins] = useState(true);
  const [defaultPermissions, setDefaultPermissions] = useState({});
  // Permissions par défaut d'un rôle, limitées à celles que l'on peut donner
  const defaultsFor = (role) =>
    (defaultPermissions[role] || []).filter((p) => availableModules.includes(p));
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  // ✅ MULTI-TENANT : boutiques gérables par l'utilisateur connecté
  const { user: currentUser, orgBoutiques: myBoutiques, isOwner, isAdmin, hasModule } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    boutiques: [],
    isOwner: false,
    username: "",
    email: "",
    phone: "",
    password: "",
    firstName: "",
    lastName: "",
    role: "COMMERCIAL",
    isActive: true,
    permissions: [],
    plafondCredit: "",
  });
  // ✅ Limite de crédit client : situation de l'année par employé (admin)
  const [credits, setCredits] = useState({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState("info");

  // ============================================================
  // ✅ Configuration des modules avec LECTURE et ÉCRITURE
  // ============================================================
  const MODULE_CONFIG = {
    // Principal
    dashboard: { label: "Tableau de bord", icon: "📊", category: "principal" },
    mon_dashboard: { label: "Mon tableau de bord (personnel)", icon: "🙋", category: "principal" },

    // Gestion
    clients: { label: "Clients", icon: "👥", category: "gestion" },
    reparations: { label: "Réparations", icon: "🔧", category: "gestion" },
    ventes_occasion: { label: "Vente occasion", icon: "📱", category: "gestion" },
    paiements: { label: "Paiements", icon: "💰", category: "gestion" },

    // Configuration - Familles
    familles: { label: "Familles", icon: "📁", category: "configuration" },
    "familles:read": {
      label: "Familles (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // Configuration - Catégories
    categories: { label: "Catégories", icon: "📂", category: "configuration" },
    "categories:read": {
      label: "Catégories (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // Configuration - Objets
    objets: { label: "Objets", icon: "📦", category: "configuration" },
    "objets:read": {
      label: "Objets (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // Configuration - Statuts
    statuses: { label: "Statuts", icon: "🏷️", category: "configuration" },
    "statuses:read": {
      label: "Statuts (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // ✅ Configuration - Marques
    marques: { label: "Marques", icon: "🏭", category: "configuration" },
    "marques:read": {
      label: "Marques (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // ✅ Configuration - Modèles
    modeles: { label: "Modèles", icon: "📱", category: "configuration" },
    "modeles:read": {
      label: "Modèles (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // ✅ Configuration - Pannes
    pannes: { label: "Pannes", icon: "⚠️", category: "configuration" },
    "pannes:read": {
      label: "Pannes (lecture seule)",
      icon: "👁️",
      category: "configuration",
      isRead: true,
    },

    // ✅ Configuration - Zones
    zones: { label: "Zones", icon: "📍", category: "configuration" },

    // ✅ Stock & finances
    stock: { label: "Stock", icon: "🏬", category: "gestion" },
    "stock:read": {
      label: "Stock (lecture seule)",
      icon: "👁️",
      category: "gestion",
      isRead: true,
    },
    // ✅ Modifier tous les champs d'un produit (classement, TVA figée, quantité, CMP) — l'ADMIN l'a toujours
    stock_modifier_tout: { label: "Modifier tous les champs d'un produit", icon: "🔓", category: "gestion" },
    depenses: { label: "Dépenses", icon: "🧾", category: "gestion" },
    statistiques: { label: "Statistiques", icon: "📈", category: "principal" },

    // Administration
    users: { label: "Utilisateurs", icon: "👤", category: "administration" },
    history: { label: "Historique", icon: "📜", category: "administration" },

    // ✅ Module atelier (cahier des charges V1.1)
    parametres_atelier: { label: "Paramètres de l'atelier", icon: "⚙️", category: "atelier" },
    fournisseurs: { label: "Fournisseurs", icon: "🚚", category: "atelier" },
    achats: { label: "Factures d'achat (saisie + validation)", icon: "🧾", category: "atelier" },
    remuneration: { label: "Journal des rémunérations (lecture)", icon: "💵", category: "atelier" },
    remuneration_autrui: { label: "Voir les rémunérations d'autrui", icon: "👁️", category: "atelier" },
    remuneration_regles: { label: "Modifier taux, règles et contrats", icon: "📐", category: "atelier" },
    commissions_valider: { label: "Valider les commissions", icon: "✅", category: "atelier" },
    paiements_reparateurs: { label: "Avances et paiements réparateurs", icon: "💳", category: "atelier" },
    operations_annuler: { label: "Annuler une opération validée", icon: "↩️", category: "atelier" },
    clotures: { label: "Clôtures journalières / mensuelles", icon: "🔒", category: "atelier" },
    clotures_rouvrir: { label: "Rouvrir une clôture", icon: "🔓", category: "atelier" },
    rapports: { label: "Tableau de bord atelier et rapports", icon: "📊", category: "atelier" },

    // ✅ Gestion commerciale
    ventes: { label: "Devis, BL, factures, avoirs", icon: "🧾", category: "commercial" },
    "ventes:read": { label: "Documents de vente (lecture seule)", icon: "👁️", category: "commercial", isRead: true },
    reglements: { label: "Règlements clients, relevés, créances", icon: "💰", category: "commercial" },
    comptoir: { label: "Vente comptoir", icon: "🛒", category: "commercial" },
    caisse: { label: "Caisse : ouverture, entrées/sorties, fermeture", icon: "💵", category: "commercial" },
    rapport_commercial: { label: "Statistiques commerciales (CA, marge, résultat, encaissements) + export Excel", icon: "📊", category: "commercial" },
    etat_tva: { label: "État TVA (collectée, déductible, nette) + export — fiscalité", icon: "🧾", category: "commercial" },
    voir_marges: { label: "Voir les coûts d'achat, marges et valeur du stock (analyses)", icon: "🔒", category: "commercial" },
    voir_stock_boutiques: { label: "Voir le stock des autres boutiques (quantités et prix de vente)", icon: "🏬", category: "commercial" },
    copies_internes: { label: "Voir les copies internes de factures (l'employé les voit dans « Factures », à l'écran seulement)", icon: "📄", category: "commercial" },
  };

  // ✅ Permissions rangées PAR MODULE (celles d'un module non souscrit sont masquées)
  const CATEGORIES = {
    gestion: { label: "Commun : clients, stock, dépenses, caisse", icon: "💼", color: "#3b82f6" },
    atelier: { label: "Module Atelier : réparations, rémunérations", color: "#10b981" },
    commercial: { label: "Module Ventes : comptoir, factures, règlements, caisse", color: "#8b5cf6" },
    achats: { label: "Module Achats : fournisseurs, factures d'achat", color: "#0ea5e9" },
    configuration: { label: "Configuration (catalogue)", color: "#f59e0b" },
    administration: { label: "Administration", color: "#ef4444" },
  };
  const CATEGORIE_DE = {
    dashboard: "atelier", mon_dashboard: "atelier", reparations: "atelier", ventes_occasion: "atelier", paiements: "atelier", statuses: "atelier", pannes: "atelier",
    statistiques: "atelier", rapports: "atelier", remuneration: "atelier", remuneration_autrui: "atelier", remuneration_regles: "atelier",
    commissions_valider: "atelier", paiements_reparateurs: "atelier",
    fournisseurs: "achats", achats: "achats",
    clotures: "gestion", clotures_rouvrir: "gestion",
    parametres_atelier: "administration", operations_annuler: "administration",
  };
  const MODULE_DE_CATEGORIE = { atelier: "atelier", commercial: "commercial", achats: "achats" };

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersRes, modulesRes] = await Promise.all([
        getUsers(),
        getAvailableModules(),
      ]);
      setUsers(usersRes.data);
      // ✅ On ne propose que les permissions que l'utilisateur connecté peut donner
      setAvailableModules(modulesRes.data.grantable || modulesRes.data.modules || []);
      setCanManageAdmins(modulesRes.data.canManageAdmins !== false);
      setDefaultPermissions(modulesRes.data.defaultPermissions || {});
      if (isAdmin()) {
        getCreditsEmployes()
          .then((r) => setCredits(Object.fromEntries((r.data || []).map((c) => [String(c.user), c]))))
          .catch(() => setCredits({}));
      }
    } catch {
      setError("Erreur lors du chargement");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredUsers = useMemo(() => {
    let result = [...users];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (u) =>
          u.username?.toLowerCase().includes(term) ||
          u.email?.toLowerCase().includes(term) ||
          u.phone?.toLowerCase().includes(term) ||
          u.firstName?.toLowerCase().includes(term) ||
          u.lastName?.toLowerCase().includes(term),
      );
    }
    if (filterRole) result = result.filter((u) => u.role === filterRole);
    if (filterStatus !== "")
      result = result.filter((u) => u.isActive === (filterStatus === "true"));
    return result;
  }, [searchTerm, filterRole, filterStatus, users]);

  const handleOpenModal = (item = null) => {
    setEditingItem(item);
    setActiveTab("info");
    setShowPassword(false);
    setFormData(
      item
        ? {
            username: item.username,
            email: item.email || "",
            phone: item.phone || "",
            password: "",
            firstName: item.firstName,
            lastName: item.lastName,
            role: item.role,
            isActive: item.isActive,
            permissions:
              item.permissions || defaultPermissions[item.role] || [],
            boutiques: (item.boutiques || []).map((b) => b._id || b),
            isOwner: !!item.isOwner,
            plafondCredit: item.plafondCredit ?? "",
          }
        : {
            username: "",
            email: "",
            phone: "",
            password: "",
            firstName: "",
            lastName: "",
            role: "COMMERCIAL",
            isActive: true,
            permissions: defaultsFor("COMMERCIAL"),
            boutiques: myBoutiques.length === 1 ? [myBoutiques[0]._id] : [],
            isOwner: false,
            plafondCredit: "",
          },
    );
    setError("");
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setError("");
    setActiveTab("info");
    setShowPassword(false);
  };

  const handleRoleChange = (newRole) => {
    setFormData({
      ...formData,
      role: newRole,
      permissions: defaultsFor(newRole),
      isOwner: newRole === "ADMIN" ? formData.isOwner : false,
    });
  };

  const togglePermission = (module) => {
    const current = formData.permissions || [];
    const updated = current.includes(module)
      ? current.filter((m) => m !== module)
      : [...current, module];
    setFormData({ ...formData, permissions: updated });
  };


  // ============================================================
  // ✅ SUBMIT : Email FACULTATIF
  // ============================================================
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.username.trim())
      return setError("Le nom d'utilisateur est obligatoire");

    // ✅ Email facultatif — validation uniquement si rempli
    if (formData.email && formData.email.trim()) {
      const emailRegex = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/;
      if (!emailRegex.test(formData.email.trim())) {
        return setError("Format d'email invalide");
      }
    }

    if (!formData.firstName.trim())
      return setError("Le prénom est obligatoire");
    if (!formData.lastName.trim()) return setError("Le nom est obligatoire");
    if (!editingItem && !formData.password)
      return setError("Le mot de passe est obligatoire");
    if (formData.password && formData.password.length < 6)
      return setError("Le mot de passe doit contenir au moins 6 caractères");
    if (!formData.permissions || formData.permissions.length === 0) {
      return setError("Au moins un module doit être accessible");
    }
    if (!formData.isOwner && (formData.boutiques || []).length === 0) {
      return setError("Veuillez affecter au moins une boutique");
    }

    try {
      const data = { ...formData };
      if (!isAdmin() || data.role === "ADMIN") delete data.plafondCredit; // réglé par l'admin, jamais limité pour un admin
      else if (data.plafondCredit !== "" && !(Number(data.plafondCredit) >= 0)) return setError("Limite de crédit invalide");

      if (!data.password || data.password.trim() === "") {
        delete data.password;
      }

      if (!data.email || data.email.trim() === "") {
        delete data.email;
      } else {
        data.email = data.email.trim().toLowerCase();
      }

      if (editingItem) {
        await updateUser(editingItem._id, data);
        setSuccess("Utilisateur modifié avec succès");
      } else {
        await createUser(data);
        setSuccess("Utilisateur créé avec succès");
      }
      handleCloseModal();
      loadData();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur");
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await toggleUserStatus(user._id);
      setSuccess(`Utilisateur ${user.isActive ? "désactivé" : "activé"}`);
      loadData();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur");
    }
  };

  const handleDelete = async () => {
    try {
      await deleteUser(editingItem._id);
      setSuccess("Utilisateur supprimé");
      setShowDeleteDialog(false);
      loadData();
      setTimeout(() => setSuccess(""), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur");
      setShowDeleteDialog(false);
    }
  };

  const roleConfig = {
    ADMIN: {
      label: "Admin",
      icon: <FaCrown size={10} />,
      className: "badge-modern-danger",
    },
    COMMERCIAL: {
      label: "Commercial",
      icon: <FaBriefcase size={10} />,
      className: "badge-modern-primary",
    },
    REPARATEUR: {
      label: "Réparateur",
      icon: <FaWrench size={10} />,
      className: "badge-modern-warning",
    },
  };

  const formatLastLogin = (date) => {
    if (!date) return null;
    const d = new Date(date);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "À l'instant";
    if (diffMins < 60) return `Il y a ${diffMins} min`;
    if (diffHours < 24) return `Il y a ${diffHours}h`;
    if (diffDays < 7) return `Il y a ${diffDays}j`;

    return d.toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const columns = [

      {
      name: "",
      selector: (row) => `${row.firstName} ${row.lastName}`,
      sortable: true,
      cell: () => (
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div>
            
          </div>
          <div>
            <div style={{ fontWeight: "600", fontSize: "13.5px" }}>
              
            </div>
            <div style={{ fontSize: "11.5px", color: "var(--gray-500)" }}>
              
            </div>
          </div>
        </div>
      ),
    },
    {
      name: "Utilisateur",
      selector: (row) => `${row.firstName} ${row.lastName}`,
      sortable: true,
      cell: (row) => (
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div
            style={{
              width: "38px",
              height: "38px",
              borderRadius: "10px",
              background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: "700",
              fontSize: "13px",
            }}
          >
            {row.firstName?.charAt(0)}
            {row.lastName?.charAt(0)}
          </div>
          <div>
            <div style={{ fontWeight: "600", fontSize: "13.5px" }}>
              {row.firstName} {row.lastName}
            </div>
            <div style={{ fontSize: "11.5px", color: "var(--gray-500)" }}>
              @{row.username}
            </div>
          </div>
        </div>
      ),
    },
    {
      name: "Contact",
      sortable: true,
      cell: (row) => (
        <div style={{ fontSize: "12px", color: "var(--gray-600)" }}>
          {row.email ? (
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <FaEnvelope size={10} style={{ color: "var(--gray-400)" }} />
              {row.email}
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                color: "var(--gray-400)",
                fontStyle: "italic",
              }}
            >
              <FaEnvelope size={10} />
              Pas d'email
            </div>
          )}
          {row.phone && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                marginTop: "2px",
                color: "var(--gray-500)",
              }}
            >
              <FaPhone size={10} style={{ color: "var(--gray-400)" }} />
              {row.phone}
            </div>
          )}
        </div>
      ),
    },
    {
      name: "Rôle",
      selector: (row) => row.role,
      sortable: true,
      center: true,
      width: "130px",
      cell: (row) => {
        const cfg = roleConfig[row.role];
        return (
          <span className={`badge-modern ${cfg?.className}`}>
            {cfg?.icon} {cfg?.label || row.role}
          </span>
        );
      },
    },
    {
      // ✅ MULTI-TENANT
      name: "Boutiques",
      wrap: true,
      minWidth: "160px",
      cell: (row) =>
        row.isOwner ? (
          <span className="badge-modern badge-modern-primary">
            Toutes (propriétaire)
          </span>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", padding: "4px 0" }}>
            {(row.boutiques || []).map((b) => (
              <span key={b._id || b} className="badge-modern badge-modern-gray" title={b.nom}>
                {b.code || b.nom || "?"}
              </span>
            ))}
          </div>
        ),
    },
    {
      name: "Modules",
      center: true,
      width: "110px",
      cell: (row) => {
        const count =
          row.role === "ADMIN"
            ? availableModules.length
            : row.permissions?.length || 0;
        return (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              justifyContent: "center",
            }}
          >
            <FaLayerGroup size={11} style={{ color: "var(--gray-400)" }} />
            <span className="badge-modern badge-modern-gray">{count}</span>
          </div>
        );
      },
    },
    {
      name: "Réparations",
      selector: (row) => row.reparationsCount,
      sortable: true,
      center: true,
      width: "110px",
      cell: (row) => (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            justifyContent: "center",
          }}
        >
          <FaTools size={11} style={{ color: "var(--gray-400)" }} />
          <span className="badge-modern badge-modern-gray">
            {row.reparationsCount || 0}
          </span>
        </div>
      ),
    },
    {
      name: "Crédit client",
      selector: (row) => credits[String(row._id)]?.utilise ?? -1,
      sortable: true,
      width: "130px",
      omit: !isAdmin(),
      cell: (row) => {
        if (["ADMIN", "SUPER_ADMIN"].includes(row.role)) return <span className="text-muted" style={{ fontSize: 12 }}>illimité</span>;
        const c = credits[String(row._id)];
        if (!c || c.plafond === null) return <span className="text-muted" style={{ fontSize: 12 }}>sans limite</span>;
        return (
          <span className={`badge-modern ${c.atteint ? "badge-modern-danger" : "badge-modern-gray"}`}
            title={`Crédit encore dû par ses clients : ${c.utilise} DT, limite ${c.plafond} DT (reste ${c.reste} DT)`}>
            {c.utilise} / {c.plafond} DT
          </span>
        );
      },
    },
    {
      name: "Statut",
      selector: (row) => row.isActive,
      sortable: true,
      center: true,
      width: "100px",
      cell: (row) => (
        <span
          className={`badge-modern ${row.isActive ? "badge-modern-success" : "badge-modern-gray"}`}
        >
          {row.isActive ? "Actif" : "Inactif"}
        </span>
      ),
    },
    {
      name: "Dernière connexion",
      selector: (row) => row.lastLogin,
      sortable: true,
      width: "160px",
      cell: (row) => (
        <div
          style={{ display: "flex", alignItems: "center", gap: "6px" }}
          title={
            row.lastLogin
              ? new Date(row.lastLogin).toLocaleString("fr-FR")
              : "Jamais connecté"
          }
        >
          <FaClock
            size={11}
            style={{ color: "var(--gray-400)", flexShrink: 0 }}
          />
          <span style={{ fontSize: "12px", color: "var(--gray-600)" }}>
            {row.lastLogin ? (
              formatLastLogin(row.lastLogin)
            ) : (
              <span style={{ color: "var(--gray-400)", fontStyle: "italic" }}>
                Jamais
              </span>
            )}
          </span>
        </div>
      ),
    },
    {
      name: "Actions",
      center: true,
      width: "170px",
      cell: (row) => (
        <div style={{ display: "flex", gap: "6px", justifyContent: "center" }}>
          {/* ✅ Admin : tableau de bord personnel de l'employé */}
          {isAdmin() && ["REPARATEUR", "COMMERCIAL"].includes(row.role) && (
            <button
              className="btn-icon"
              onClick={() => navigate(`/mon-tableau-de-bord?user=${row._id}`)}
              title="Voir son tableau de bord"
            >
              <FaChartBar size={12} />
            </button>
          )}
          <button
            className="btn-icon"
            onClick={() => handleOpenModal(row)}
            title="Modifier"
          >
            <FaEdit size={12} />
          </button>
          <button
            className="btn-icon"
            onClick={() => handleToggleStatus(row)}
            title={row.isActive ? "Désactiver" : "Activer"}
            style={{
              color: row.isActive ? "var(--warning)" : "var(--success)",
              borderColor: row.isActive ? "var(--warning)" : "var(--success)",
            }}
          >
            {row.isActive ? (
              <FaToggleOn size={12} />
            ) : (
              <FaToggleOff size={12} />
            )}
          </button>
          <button
            className="btn-icon btn-icon-danger"
            onClick={() => {
              setEditingItem(row);
              setShowDeleteDialog(true);
            }}
            title="Supprimer"
          >
            <FaTrash size={12} />
          </button>
        </div>
      ),
    },
  ];

  const modulesByCategory = availableModules.reduce((acc, module) => {
    const cat = CATEGORIE_DE[module.split(":")[0]] || MODULE_CONFIG[module]?.category || "autre";
    // ✅ Module non souscrit (Atelier, Ventes, Achats) : ses permissions ne sont pas proposées
    if (MODULE_DE_CATEGORIE[cat] && !hasModule(MODULE_DE_CATEGORIE[cat])) return acc;
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(module);
    return acc;
  }, {});

  return (
    <div className="fade-in-up">
      {/* Header */}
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
            <FaUserCog
              style={{ marginRight: "8px", color: "var(--primary)" }}
            />
            Gestion des utilisateurs
          </h1>
          <p style={{ fontSize: "13px", color: "var(--gray-500)", margin: 0 }}>
            {users.length} utilisateur(s) •{" "}
            {users.filter((u) => u.isActive).length} actif(s)
          </p>
        </div>
        <button
          className="btn-modern btn-modern-primary"
          onClick={() => handleOpenModal()}
        >
          <FaPlus /> Nouvel utilisateur
        </button>
      </div>

      {success && (
        <div
          style={{
            padding: "12px 16px",
            background: "var(--success-light)",
            color: "var(--success)",
            borderRadius: "10px",
            marginBottom: "20px",
            fontSize: "13px",
            fontWeight: "500",
          }}
        >
          ✅ {success}
        </div>
      )}
      {error && !showModal && (
        <div
          style={{
            padding: "12px 16px",
            background: "var(--danger-light)",
            color: "var(--danger)",
            borderRadius: "10px",
            marginBottom: "20px",
            fontSize: "13px",
            fontWeight: "500",
          }}
        >
          ⚠️ {error} <Pourquoi message={error} />
        </div>
      )}

      {/* Filtres */}
      <div className="card-modern mb-4" style={{ padding: "16px" }}>
        <div className="row g-3">
          <div className="col-12 col-md-5">
            <div style={{ position: "relative" }}>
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
                style={{ paddingLeft: "40px", width: "100%" }}
                placeholder="Rechercher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-control-modern"
              style={{ width: "100%" }}
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
            >
              <option value="">Tous les rôles</option>
              <option value="ADMIN">👑 Administrateurs</option>
              <option value="COMMERCIAL">💼 Commerciaux</option>
              <option value="REPARATEUR">🔧 Réparateurs</option>
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select
              className="form-control-modern"
              style={{ width: "100%" }}
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">Tous les statuts</option>
              <option value="true">✅ Actifs</option>
              <option value="false">✗ Inactifs</option>
            </select>
          </div>
          <div className="col-12 col-md-1">
            <button
              className="btn-modern btn-modern-outline"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => {
                setSearchTerm("");
                setFilterRole("");
                setFilterStatus("");
              }}
            >
              ✕
            </button>
          </div>
        </div>
      </div>

      <DataTable tableId="utilisateurs"
        columns={columns}
        data={filteredUsers}
        loading={loading}
        actions={false}
        searchable={false}
        emptyMessage="Aucun utilisateur trouvé"
      />

      {/* MODAL */}
      {showModal && (
        <div
          className="modal fade show d-block"
          style={{ background: "rgba(0,0,0,0.5)", zIndex: 1050 }}
          tabIndex="-1"
        >
          <div
            className="modal-dialog modal-dialog-centered modal-lg"
            style={{ maxWidth: "700px" }}
          >
            <div
              className="modal-content"
              style={{
                border: "none",
                borderRadius: "16px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  padding: "20px 24px",
                  borderBottom: "1px solid var(--gray-200)",
                  background:
                    "linear-gradient(135deg, rgba(var(--primary-rgb), 0.05) 0%, rgba(var(--primary-rgb), 0.02) 100%)",
                  display: "flex",
                  alignItems: "center",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    background:
                      "linear-gradient(135deg, var(--primary), var(--primary-dark))",
                    color: "white",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "18px",
                    flexShrink: 0,
                  }}
                >
                  <FaUserCog />
                </div>
                <div style={{ flex: 1 }}>
                  <h5
                    style={{
                      fontSize: "16px",
                      fontWeight: "700",
                      color: "var(--gray-900)",
                      margin: 0,
                    }}
                  >
                    {editingItem
                      ? "Modifier l'utilisateur"
                      : "Nouvel utilisateur"}
                  </h5>
                  <p
                    style={{
                      fontSize: "12px",
                      color: "var(--gray-500)",
                      margin: "2px 0 0",
                    }}
                  >
                    {editingItem
                      ? editingItem.username
                      : "Créez un nouveau compte"}
                  </p>
                </div>
                <button
                  onClick={handleCloseModal}
                  style={{
                    width: "32px",
                    height: "32px",
                    borderRadius: "8px",
                    border: "none",
                    background: "var(--surface)",
                    color: "var(--gray-500)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <FaTimes />
                </button>
              </div>

              {/* Tabs */}
              <div
                style={{
                  display: "flex",
                  borderBottom: "1px solid var(--gray-200)",
                  background: "var(--gray-50)",
                }}
              >
                {[
                  { id: "info", label: "Informations", icon: <FaUser /> },
                  {
                    id: "permissions",
                    label: "Permissions",
                    icon: <FaShieldAlt />,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      flex: 1,
                      padding: "14px 20px",
                      border: "none",
                      background:
                        activeTab === tab.id ? "var(--surface)" : "transparent",
                      borderBottom:
                        activeTab === tab.id
                          ? "2px solid var(--primary)"
                          : "2px solid transparent",
                      color:
                        activeTab === tab.id
                          ? "var(--primary)"
                          : "var(--gray-500)",
                      fontWeight: "600",
                      fontSize: "13px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "8px",
                      transition: "all 150ms ease",
                    }}
                  >
                    {tab.icon} {tab.label}
                    {tab.id === "permissions" && (
                      <span
                        className="badge-modern badge-modern-primary"
                        style={{ fontSize: "10px" }}
                      >
                        {formData.permissions?.length || 0}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit}>
                <div
                  style={{
                    padding: "24px",
                    maxHeight: "60vh",
                    overflowY: "auto",
                  }}
                >
                  {error && (
                    <div
                      style={{
                        padding: "12px 16px",
                        background: "var(--danger-light)",
                        color: "var(--danger)",
                        borderRadius: "10px",
                        marginBottom: "20px",
                        fontSize: "13px",
                      }}
                    >
                      ⚠️ {error} <Pourquoi message={error} />
                    </div>
                  )}

                  {activeTab === "info" && (
                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">
                          <FaUser
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          Prénom{" "}
                          <span style={{ color: "var(--danger)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control-modern"
                          placeholder="Ex: Ahmed"
                          value={formData.firstName}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              firstName: e.target.value,
                            })
                          }
                          autoFocus
                          style={{ width: "100%" }}
                        />
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">
                          <FaUser
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          Nom <span style={{ color: "var(--danger)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control-modern"
                          placeholder="Ex: Ben Ali"
                          value={formData.lastName}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              lastName: e.target.value,
                            })
                          }
                          style={{ width: "100%" }}
                        />
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">
                          <FaUserCog
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          Nom d'utilisateur{" "}
                          <span style={{ color: "var(--danger)" }}>*</span>
                        </label>
                        <input
                          type="text"
                          className="form-control-modern"
                          placeholder="Ex: jdupont"
                          value={formData.username}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              username: e.target.value,
                            })
                          }
                          style={{ width: "100%" }}
                        />
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">
                          <FaPhone
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          Numéro de téléphone
                        </label>
                        <input
                          type="tel"
                          className="form-control-modern"
                          placeholder="Ex: 20 123 456"
                          value={formData.phone}
                          onChange={(e) =>
                            setFormData({ ...formData, phone: e.target.value })
                          }
                          style={{ width: "100%" }}
                        />
                      </div>

                      {/* ✅ EMAIL FACULTATIF */}
                      <div className="col-12">
                        <label className="form-label-modern">
                          <FaEnvelope
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          Email{" "}
                          <span
                            style={{
                              color: "var(--gray-400)",
                              fontWeight: "400",
                              fontSize: "11px",
                            }}
                          >
                            (facultatif)
                          </span>
                        </label>
                        <input
                          type="email"
                          className="form-control-modern"
                          placeholder="Ex: user@example.com (facultatif)"
                          value={formData.email}
                          onChange={(e) =>
                            setFormData({ ...formData, email: e.target.value })
                          }
                          style={{ width: "100%" }}
                        />
                      </div>

                      <div className="col-12">
                        <label className="form-label-modern">
                          <FaKey
                            size={11}
                            style={{
                              marginRight: "6px",
                              color: "var(--gray-400)",
                            }}
                          />
                          {editingItem
                            ? "Nouveau mot de passe (laisser vide pour ne pas modifier)"
                            : "Mot de passe *"}
                        </label>
                        <div style={{ position: "relative" }}>
                          <input
                            type={showPassword ? "text" : "password"}
                            className="form-control-modern"
                            placeholder={
                              editingItem
                                ? "Nouveau mot de passe"
                                : "Minimum 6 caractères"
                            }
                            value={formData.password}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                password: e.target.value,
                              })
                            }
                            required={!editingItem}
                            style={{ width: "100%", paddingRight: "44px" }}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            style={{
                              position: "absolute",
                              right: "12px",
                              top: "50%",
                              transform: "translateY(-50%)",
                              background: "transparent",
                              border: "none",
                              color: "var(--gray-400)",
                              cursor: "pointer",
                              padding: "4px",
                              display: "flex",
                              alignItems: "center",
                              transition: "color 150ms ease",
                            }}
                            onMouseEnter={(e) =>
                              (e.currentTarget.style.color = "var(--primary)")
                            }
                            onMouseLeave={(e) =>
                              (e.currentTarget.style.color = "var(--gray-400)")
                            }
                            title={showPassword ? "Masquer" : "Afficher"}
                          >
                            {showPassword ? (
                              <FaEyeSlash size={14} />
                            ) : (
                              <FaEye size={14} />
                            )}
                          </button>
                        </div>
                        {editingItem && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "var(--gray-500)",
                              marginTop: "4px",
                            }}
                          >
                            ℹ️ Laissez vide pour conserver le mot de passe
                            actuel
                          </div>
                        )}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">Rôle</label>
                        <select
                          className="form-control-modern"
                          value={formData.role}
                          onChange={(e) => handleRoleChange(e.target.value)}
                          style={{ width: "100%" }}
                        >
                          {(canManageAdmins || formData.role === "ADMIN") && (
                            <option value="ADMIN">👑 Administrateur</option>
                          )}
                          <option value="COMMERCIAL">💼 Commercial</option>
                          <option value="REPARATEUR">🔧 Réparateur</option>
                        </select>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--gray-500)",
                            marginTop: "4px",
                          }}
                        >
                          ℹ️ Changer le rôle réinitialise les permissions par
                          défaut
                        </div>
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label-modern">Statut</label>
                        <div style={{ paddingTop: "8px" }}>
                          <label
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.isActive}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  isActive: e.target.checked,
                                })
                              }
                              style={{ accentColor: "var(--success)" }}
                            />
                            <span
                              style={{ fontSize: "13.5px", fontWeight: "500" }}
                            >
                              {formData.isActive
                                ? "✅ Compte actif"
                                : "✗ Compte désactivé"}
                            </span>
                          </label>
                        </div>
                      </div>

                      {/* ✅ Limite de crédit client par an (admin seulement ; un admin n'est jamais limité) */}
                      {isAdmin() && formData.role !== "ADMIN" && (
                        <div className="col-12 col-md-6">
                          <label className="form-label-modern">Limite de crédit client (DT)</label>
                          <input
                            type="number" min="0" step="0.001" className="form-control-modern"
                            placeholder="Vide = pas de limite"
                            value={formData.plafondCredit}
                            onChange={(e) => setFormData({ ...formData, plafondCredit: e.target.value })}
                          />
                          <div style={{ fontSize: "11.5px", color: "var(--gray-500)", marginTop: "4px" }}>
                            Crédit maximum que les clients de cet employé peuvent lui devoir en même temps (tous les crédits encore impayés, même d'une année précédente :
                            sortie de réparation, vente comptoir ou occasion avec un reste à payer). Au-delà, c'est bloqué et vous
                            êtes prévenu ; quand le client paie, la limite se libère.
                            {editingItem && credits[String(editingItem._id)]?.plafond !== null && credits[String(editingItem._id)] && (
                              <> Aujourd'hui : <strong>{credits[String(editingItem._id)].utilise} DT</strong> encore dus.</>
                            )}
                          </div>
                        </div>
                      )}

                      {/* ✅ MULTI-TENANT : propriétaire + boutiques */}
                      {isOwner() && formData.role === "ADMIN" &&
                        editingItem?._id !== currentUser?._id && (
                        <div className="col-12">
                          <label
                            style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer" }}
                          >
                            <input
                              type="checkbox"
                              checked={formData.isOwner}
                              onChange={(e) =>
                                setFormData({ ...formData, isOwner: e.target.checked })
                              }
                            />
                            <span style={{ fontSize: "13.5px", fontWeight: "500" }}>
                              👑 Propriétaire (accès à toutes les boutiques et à leur gestion)
                            </span>
                          </label>
                        </div>
                      )}

                      {!formData.isOwner && (
                        <div className="col-12">
                          <label className="form-label-modern">
                            Boutiques affectées *
                          </label>
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "8px",
                              padding: "10px",
                              border: "1px solid var(--gray-200)",
                              borderRadius: "10px",
                            }}
                          >
                            {myBoutiques.map((b) => {
                              const checked = (formData.boutiques || []).includes(b._id);
                              return (
                                <label
                                  key={b._id}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    padding: "6px 10px",
                                    borderRadius: "8px",
                                    cursor: "pointer",
                                    fontSize: "13px",
                                    background: checked ? "var(--primary-light)" : "var(--gray-50)",
                                    border: `1px solid ${checked ? "var(--primary)" : "var(--gray-200)"}`,
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      setFormData({
                                        ...formData,
                                        boutiques: checked
                                          ? formData.boutiques.filter((id) => id !== b._id)
                                          : [...(formData.boutiques || []), b._id],
                                      })
                                    }
                                  />
                                  {b.nom} <span style={{ color: "var(--gray-500)" }}>({b.code})</span>
                                </label>
                              );
                            })}
                          </div>
                          <div style={{ fontSize: "11px", color: "var(--gray-500)", marginTop: "4px" }}>
                            ℹ️ L'utilisateur ne verra que les données de ces boutiques
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === "permissions" && (
                    <div>
                      <div
                        style={{
                          padding: "14px 16px",
                          background: "var(--primary-light)",
                          border: "1px solid var(--primary)",
                          borderRadius: "10px",
                          marginBottom: "20px",
                          fontSize: "12.5px",
                          color: "var(--primary)",
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "10px",
                        }}
                      >
                        <FaShieldAlt
                          style={{ marginTop: "2px", flexShrink: 0 }}
                        />
                        <div>
                          <strong>Modules accessibles</strong>
                          <div style={{ marginTop: "2px", opacity: 0.9 }}>
                            Sélectionnez les modules auxquels cet utilisateur
                            aura accès dans le menu.
                            {formData.role === "ADMIN" &&
                              " (L'admin a toujours accès à tout)"}
                          </div>
                        </div>
                      </div>

                      {formData.role !== "ADMIN" && (
                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            marginBottom: "20px",
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            className="btn-modern btn-modern-outline"
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                            onClick={() =>
                              setFormData({
                                ...formData,
                                permissions: [...availableModules],
                              })
                            }
                          >
                            <FaCheck /> Tout sélectionner
                          </button>
                          <button
                            type="button"
                            className="btn-modern btn-modern-outline"
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                            onClick={() =>
                              setFormData({ ...formData, permissions: [] })
                            }
                          >
                            <FaTimes /> Tout désélectionner
                          </button>
                          <button
                            type="button"
                            className="btn-modern btn-modern-outline"
                            style={{ fontSize: "12px", padding: "6px 12px" }}
                            onClick={() =>
                              setFormData({
                                ...formData,
                                permissions:
                                  defaultsFor(formData.role),
                              })
                            }
                          >
                            🔄 Par défaut ({formData.role})
                          </button>
                        </div>
                      )}

                      {/* ✅ Cases grisées pour un administrateur : c'est normal, il a déjà tout */}
                      {formData.role === "ADMIN" && (
                        <div className="alert-modern alert-modern-info" style={{ marginBottom: 16, fontSize: 13 }}>
                          Administrateur = <b>accès complet</b> à tous les modules souscrits : les cases sont grisées car
                          elles ne s'appliquent pas à ce rôle. Pour limiter les droits, choisissez le rôle Commercial ou Réparateur.
                        </div>
                      )}

                      {Object.entries(modulesByCategory)
                        .sort(([a], [b]) => (Object.keys(CATEGORIES).indexOf(a) + 99) % 99 - (Object.keys(CATEGORIES).indexOf(b) + 99) % 99)
                        .map(([categoryKey, modules]) => {
                          const categoryConfig = CATEGORIES[categoryKey] || {
                            label: categoryKey,
                            color: "#6b7280",
                          };
                          const isAdmin = formData.role === "ADMIN";

                          return (
                            <div
                              key={categoryKey}
                              style={{ marginBottom: "24px" }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  marginBottom: "12px",
                                  paddingBottom: "8px",
                                  borderBottom: `2px solid ${categoryConfig.color}20`,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                  }}
                                >
                                  <div
                                    style={{
                                      width: "8px",
                                      height: "8px",
                                      borderRadius: "50%",
                                      background: categoryConfig.color,
                                    }}
                                  />
                                  <span
                                    style={{
                                      fontSize: "12.5px",
                                      fontWeight: "700",
                                      color: categoryConfig.color,
                                      textTransform: "uppercase",
                                      letterSpacing: "0.5px",
                                    }}
                                  >
                                    {categoryConfig.label}
                                  </span>
                                </div>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "8px",
                                }}
                              >
                                {modules.map((moduleKey) => {
                                  const moduleConfig = MODULE_CONFIG[
                                    moduleKey
                                  ] || { label: moduleKey, icon: "📦" };
                                  const isSelected =
                                    isAdmin ||
                                    formData.permissions?.includes(moduleKey);
                                  const isDisabled = isAdmin;
                                  const isRead = moduleConfig.isRead;

                                  return (
                                    <div
                                      key={moduleKey}
                                      onClick={() =>
                                        !isDisabled &&
                                        togglePermission(moduleKey)
                                      }
                                      style={{
                                        padding: "12px 16px",
                                        border: `1.5px ${isRead ? "dashed" : "solid"} ${isSelected ? categoryConfig.color : "var(--gray-200)"}`,
                                        borderRadius: "10px",
                                        background: isSelected
                                          ? `${categoryConfig.color}10`
                                          : "var(--surface)",
                                        cursor: isDisabled
                                          ? "not-allowed"
                                          : "pointer",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "12px",
                                        transition: "all 150ms ease",
                                        opacity: isDisabled ? 0.7 : 1,
                                      }}
                                      onMouseEnter={(e) => {
                                        if (!isDisabled) {
                                          e.currentTarget.style.transform =
                                            "translateX(4px)";
                                          e.currentTarget.style.borderColor =
                                            categoryConfig.color;
                                        }
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.transform =
                                          "translateX(0)";
                                        e.currentTarget.style.borderColor =
                                          isSelected
                                            ? categoryConfig.color
                                            : "var(--gray-200)";
                                      }}
                                    >
                                      <div
                                        style={{
                                          width: "22px",
                                          height: "22px",
                                          borderRadius: "6px",
                                          border: `2px solid ${isSelected ? categoryConfig.color : "var(--gray-300)"}`,
                                          background: isSelected
                                            ? categoryConfig.color
                                            : "var(--surface)",
                                          display: "flex",
                                          alignItems: "center",
                                          justifyContent: "center",
                                          flexShrink: 0,
                                          transition: "all 150ms ease",
                                        }}
                                      >
                                        {isSelected && (
                                          <FaCheck size={11} color="white" />
                                        )}
                                      </div>

                                      <span style={{ fontSize: "18px" }}>
                                        {moduleConfig.icon}
                                      </span>

                                      <div style={{ flex: 1, minWidth: 0 }}>
                                        <div
                                          style={{
                                            fontSize: "13.5px",
                                            fontWeight: "600",
                                            color: isSelected
                                              ? "var(--gray-900)"
                                              : "var(--gray-700)",
                                            fontStyle: isRead
                                              ? "italic"
                                              : "normal",
                                          }}
                                        >
                                          {moduleConfig.label}
                                        </div>
                                        {isRead && (
                                          <div
                                            style={{
                                              fontSize: "10.5px",
                                              color: "var(--gray-500)",
                                              marginTop: "2px",
                                              display: "flex",
                                              alignItems: "center",
                                              gap: "4px",
                                            }}
                                          >
                                            👁️ Lecture seule (pour les
                                            dropdowns)
                                          </div>
                                        )}
                                      </div>

                                      {isRead && (
                                        <span
                                          style={{
                                            fontSize: "9px",
                                            fontWeight: "700",
                                            padding: "3px 8px",
                                            borderRadius: "10px",
                                            background: "var(--gray-100)",
                                            color: "var(--gray-600)",
                                            textTransform: "uppercase",
                                            letterSpacing: "0.3px",
                                          }}
                                        >
                                          Lecture
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        },
                      )}

                      <div
                        style={{
                          marginTop: "20px",
                          padding: "12px 16px",
                          background: "var(--gray-50)",
                          borderRadius: "10px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          fontSize: "13px",
                        }}
                      >
                        <span
                          style={{
                            color: "var(--gray-600)",
                            fontWeight: "500",
                          }}
                        >
                          📊 Modules sélectionnés
                        </span>
                        <strong
                          style={{ color: "var(--primary)", fontSize: "16px" }}
                        >
                          {formData.role === "ADMIN"
                            ? availableModules.length
                            : formData.permissions?.length || 0}{" "}
                          / {availableModules.length}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: "16px 24px",
                    borderTop: "1px solid var(--gray-200)",
                    background: "var(--gray-50)",
                    display: "flex",
                    gap: "10px",
                    justifyContent: "space-between",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--gray-500)",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    {activeTab === "info" && "Étape 1 sur 2"}
                    {activeTab === "permissions" && "Étape 2 sur 2"}
                  </div>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="btn-modern btn-modern-outline"
                    >
                      <FaTimes /> Annuler
                    </button>
                    <button
                      type="submit"
                      className="btn-modern btn-modern-primary"
                    >
                      <FaSave /> {editingItem ? "Modifier" : "Créer"}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        show={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleDelete}
        title="Supprimer l'utilisateur"
        message={`Êtes-vous sûr de vouloir supprimer "${editingItem?.firstName} ${editingItem?.lastName}" ?`}
        confirmText="Supprimer"
      />
    </div>
  );
};

export default UsersCRUD;