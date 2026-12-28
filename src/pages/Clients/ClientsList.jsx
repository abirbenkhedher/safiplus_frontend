import { useState, useEffect, useMemo, useRef } from 'react';
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import Pourquoi from "../../components/assistant/Pourquoi";
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FaPlus,
  FaSearch,
  FaUsers,
  FaPhone,
  FaEnvelope,
  FaDownload,
  FaTimes,
  FaUserCheck,
  FaWallet,
  FaMoneyBillWave,
  FaTrophy,
  FaGift,
  FaTrash,
} from 'react-icons/fa';
import {
  getClients,
  deleteClient,
  deleteManyClients,
  previewImportClients,
  confirmImportClients,
} from '../../api/clients';
import ImportExcelButton from '../../components/common/ImportExcelButton';
import { exportClients } from '../../api/export';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable from '../../components/common/DataTable';
import ClientFormModal from './ClientFormModal';
import { useAuth } from '../../context/AuthContext';
import StatCard from "../../components/common/StatCard";
import MultiSelect from "../../components/common/MultiSelect";
import QuiMeDoit from "../../components/commercial/QuiMeDoit";
import { isGlobalView } from "../../utils/boutiqueStorage";

// ============================================================
// ✅ Constantes
// ============================================================
const SEARCH_DEBOUNCE_MS = 400;
const DEFAULT_PER_PAGE = 20;

const DEFAULT_FILTERS = {
  search: '',
  paymentStatus: [], // ✅ 2026-12-28 : plusieurs choix (ex. partiellement payés + aucun paiement)
  hasReparations: 'all',
  topClients: 'all',
  // ✅ Cahier V1.9 §4 : filtres et tri sur le compte (crédit libre)
  compte: [], // ✅ 2026-12-28 : plusieurs choix
  montantMin: '',
  tri: '',
};

const dt = (v) => `${(Number(v) || 0).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} DT`;
const ETATS_COMPTE = {
  credit: ['Crédit libre', 'badge-modern-warning'], retard: ['En retard', 'badge-modern-danger'],
  titres: ['Titres en attente', 'badge-modern-primary'], avance: ['Avance', 'badge-modern-success'], solde: ['Soldé', 'badge-modern-gray'],
};

// ✅ 2026-12-28 : anciens filtres gardés en mémoire ('all' / une valeur) → liste de choix
const listeChoix = (v) => (Array.isArray(v) ? v : v && v !== 'all' ? [v] : []);
const CHOIX_PAIEMENT = [
  { value: 'paid', label: '✅ Entièrement payés' },
  { value: 'unpaid', label: '⚠️ Aucun paiement' },
  { value: 'partial', label: '◐ Partiellement payés' },
];
const CHOIX_COMPTE = [
  { value: 'credit', label: 'Crédit libre positif' },
  { value: 'nul', label: 'Crédit libre nul' },
  { value: 'solde', label: 'Compte entièrement soldé' },
  { value: 'traite', label: 'Avec traite à encaisser' },
  { value: 'cheque', label: 'Avec chèque à encaisser' },
  { value: 'retard', label: 'En retard (échu)' },
  { value: 'avance', label: 'Avec avance' },
];

const ClientsList = () => {
  const navigate = useNavigate();
  const { user, espaceActif, hasModule, hasPermission } = useAuth();
  // ✅ Espace Commerce : « Qui me doit de l'argent » en tête de la liste
  const voirDettes = espaceActif === "commerce" && hasModule("commercial") && !isGlobalView()
    && ["reglements", "ventes", "ventes:read"].some((m) => hasPermission(m));
  const canDelete = ['ADMIN', 'SUPER_ADMIN'].includes(user?.role);

  // ============================================================
  // States principaux
  // ============================================================
  const [clients, setClients] = useState([]);
  const [correction, setCorrection] = useState(null); // ✅ 2026-12-23 : recherche qui tolère les fautes
  const [loading, setLoading] = useState(true);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [selectedRows, setSelectedRows] = useState([]);
  const [toggleCleared, setToggleCleared] = useState(false);

  const [showDeleteManyDialog, setShowDeleteManyDialog] = useState(false);
  const [deletingMany, setDeletingMany] = useState(false);

  // ============================================================
  // ✅ Pagination serveur
  // ============================================================
  // ✅ V1.9 §19 : page et lignes par page gardées au retour (comme les filtres)
  const [page, setPage] = useFiltreMemoire('clients:page', 1);
  const [perPage, setPerPage] = useFiltreMemoire('clients:perPage', DEFAULT_PER_PAGE);
  const [totalCount, setTotalCount] = useState(0);
  const [totaux, setTotaux] = useState(null); // ✅ crédit libre de TOUS les clients filtrés

  // ============================================================
  // ✅ Filtres + recherche debouncée
  // ============================================================
  const [filters, setFilters] = useFiltreMemoire('clients:filters', DEFAULT_FILTERS);
  const [searchInput, setSearchInput] = useFiltreMemoire('clients:search', '');

  // ============================================================
  // ✅ Chargement des clients (pagination serveur)
  // ============================================================
  const loadClients = async () => {
    try {
      setLoading(true);
      const params = {
        page,
        limit: perPage,
      };

      if (filters.search) params.search = filters.search;
      if (listeChoix(filters.paymentStatus).length) params.paymentStatus = listeChoix(filters.paymentStatus).join(',');
      if (filters.hasReparations !== 'all') params.hasReparations = filters.hasReparations;
      if (filters.topClients !== 'all') params.topClients = filters.topClients;
      params.avecCompte = 1;
      if (listeChoix(filters.compte).length) params.compte = listeChoix(filters.compte).join(',');
      if (filters.montantMin !== undefined && filters.montantMin !== '') params.montantMin = filters.montantMin;
      if (filters.tri) params.tri = filters.tri;

      const response = await getClients(params);
      setClients(response.data || []);
      setCorrection(response.correction || null);
      setTotaux(response.totaux || null);
      setTotalCount(
        Number(response?.pagination?.total) ||
          Number(response?.total) ||
          response?.data?.length ||
          0
      );
    } catch (err) {
      console.error('Erreur loadClients:', err);
      setError('Erreur lors du chargement des clients');
    } finally {
      setLoading(false);
    }
  };

  // ✅ Recharger quand page / perPage / filtres changent
  useEffect(() => {
    loadClients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, perPage, filters]);

  // ✅ Reset page à 1 quand les filtres changent
  const prevFiltersKey = useRef(JSON.stringify(filters));
  useEffect(() => {
    const currentKey = JSON.stringify(filters);
    if (prevFiltersKey.current !== currentKey) {
      prevFiltersKey.current = currentKey;
      if (page !== 1) setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // ✅ Debounce de la recherche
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
  // Stats (sur la page courante + total global)
  // ============================================================
  const stats = useMemo(() => {
    const totalClients = totalCount;
    const activeClients = clients.filter((c) => c.isActive).length;
    const unpaidClients = clients.filter((c) => (c.totalRestant || 0) > 0).length;
    const totalRestant = clients.reduce(
      (sum, c) => sum + (c.totalRestant || 0),
      0
    );
    return { totalClients, activeClients, unpaidClients, totalRestant };
  }, [clients, totalCount]);

  const hasActiveFilters = useMemo(() => {
    return Object.values(filters).some(
      (v) => (Array.isArray(v) ? v.length > 0 : v && v !== 'all' && v !== '')
    );
  }, [filters]);

  // ============================================================
  // Handlers
  // ============================================================
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const clearSelection = () => {
    setSelectedRows([]);
    setToggleCleared((prev) => !prev);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSearchInput('');
    setPage(1);
    clearSelection();
  };

  const handleDelete = async () => {
    if (!canDelete) {
      setError("Vous n'avez pas la permission de supprimer");
      setShowDeleteDialog(false);
      return;
    }

    try {
      const res = await deleteClient(selectedClient._id);
      setSuccess(res.message || 'Client supprimé avec succès');
      setShowDeleteDialog(false);
      loadClients();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la suppression');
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
      const res = await deleteManyClients(ids);

      setSuccess(res.message || `${res.deletedCount} client(s) supprimé(s)`);
      setShowDeleteManyDialog(false);
      clearSelection();
      loadClients();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Erreur lors de la suppression multiple'
      );
      setShowDeleteManyDialog(false);
    } finally {
      setDeletingMany(false);
    }
  };

  const handleExportExcel = async () => {
    if (selectedRows.length > 0) {
      await exportClients({
        clients: selectedRows,
        filters: {
          ...filters,
          selection: `${selectedRows.length} client(s) sélectionné(s)`,
        },
      });
      return;
    }

    await exportClients({
      clients: clients,
      filters: filters,
    });
  };

  const handleSelectedRowsChange = ({ selectedRows }) => {
    setSelectedRows(selectedRows);
  };

  const openFormModal = (client = null) => {
    setEditingClient(client);
    setShowFormModal(true);
  };

  // ✅ Bouton « + Nouveau → Client » de l'en-tête : /clients?nouveau=1
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (!sp.get('nouveau')) return;
    setSp({}, { replace: true });
    openFormModal(null);
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps

  // ============================================================
  // Colonnes
  // ============================================================
  const columns = [
    {
      name: 'Code',
      selector: (row) => row.code,
      sortable: true,
      width: '90px',
      cell: (row) => (
        <span className="badge-modern badge-modern-primary" style={{ fontSize: '10.5px' }}>
          {row.code}
        </span>
      ),
    },
    {
      name: 'Client',
      selector: (row) => row.nom,
      sortable: true,
      grow: 2,
      minWidth: 'min(240px, 100%)',
      cell: (row) => (
        <div>
          <div style={{ fontWeight: '600', fontSize: '13.5px' }}>{row.nom}</div>
          {row.adresse && (
            <div style={{ fontSize: '11px', color: 'var(--gray-500)' }}>
              📍 {row.adresse}
            </div>
          )}
          {row.zone && (
            <div style={{ fontSize: '10.5px', color: 'var(--gray-400)', marginTop: '2px' }}>
              🗺️ {row.zone}
            </div>
          )}
          {row.codeFidelite && (
            <div
              style={{
                fontSize: '10px',
                color: 'var(--warning)',
                marginTop: '3px',
                fontFamily: 'monospace',
                fontWeight: '700',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <FaGift size={9} /> {row.codeFidelite}
            </div>
          )}
        </div>
      ),
    },
    {
      name: 'Contact',
      sortable: true,
      grow: 1.5,
      minWidth: '180px',
      cell: (row) => (
        <div style={{ fontSize: '12px', color: 'var(--gray-600)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <FaPhone size={10} style={{ color: 'var(--gray-400)' }} />
            {row.phone}
            {row.phone2 && (
              <span style={{ color: 'var(--gray-400)' }}>• {row.phone2}</span>
            )}
          </div>
          {row.email && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                marginTop: '2px',
                color: 'var(--gray-500)',
              }}
            >
              <FaEnvelope size={10} style={{ color: 'var(--gray-400)' }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '160px' }}>
                {row.email}
              </span>
            </div>
          )}
        </div>
      ),
    },
    {
      name: 'Réparations',
      selector: (row) => row.totalReparations,
      sortable: true,
      center: true,
      width: '120px',
      cell: (row) => {
        const count = row.totalReparations || 0;
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
            <span className="badge-modern badge-modern-primary" style={{ fontSize: '11px' }}>
              {count}
            </span>
            {count >= 10 && <FaTrophy size={11} style={{ color: '#f59e0b' }} title="Client fidèle !" />}
          </div>
        );
      },
    },
    {
      name: 'Payé',
      masqueParDefaut: true,
      selector: (row) => row.totalPaye,
      sortable: true,
      cell: (row) => (
        <strong style={{ color: 'var(--success)' }}>
          {(row.totalPaye || 0).toFixed(2)} DT
        </strong>
      ),
    },
    {
      name: 'Restant',
      nomColonne: 'Restant réparations',
      masqueParDefaut: true,
      selector: (row) => row.totalRestant,
      sortable: true,
      cell: (row) => {
        const restant = row.totalRestant || 0;
        return (
          <strong
            style={{
              color: restant > 0 ? 'var(--danger)' : 'var(--gray-500)',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            {restant > 0 && '⚠️'}
            {restant.toFixed(2)} DT
          </strong>
        );
      },
    },
    {
      // ✅ Cahier V1.9 §4 : ce qu'il reste à réclamer (crédit libre) ; les traites / chèques
      //    reçus sont déjà déduits mais restent signalés tant qu'ils ne sont pas encaissés
      name: 'Reste à payer',
      selector: (row) => row.compte?.creditLibre || 0,
      sortable: true,
      right: true,
      minWidth: '140px',
      cell: (row) => {
        const c = row.compte || {};
        const titres = (c.traites || 0) + (c.cheques || 0);
        return (
          <div style={{ textAlign: 'right', lineHeight: 1.3 }}>
            <strong style={{ color: c.creditLibre > 0 ? 'var(--danger)' : 'var(--gray-500)' }}>{dt(c.creditLibre)}</strong>
            {titres > 0 && <div style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 600 }} title="Traites / chèques reçus, pas encore encaissés">+ {dt(titres)} en titres</div>}
            {c.echu > 0 && <div style={{ fontSize: 11, color: 'var(--danger)' }}>dont {dt(c.echu)} échu</div>}
          </div>
        );
      },
    },
    { name: 'Achats cumulés', masqueParDefaut: true, selector: (row) => row.compte?.achats || 0, sortable: true, right: true, cell: (row) => dt(row.compte?.achats) },
    { name: 'Créance totale', masqueParDefaut: true, selector: (row) => row.compte?.creanceTotale || 0, sortable: true, right: true, cell: (row) => dt(row.compte?.creanceTotale) },
    { name: 'Dernier achat', masqueParDefaut: true, selector: (row) => row.compte?.dernierAchat || '', sortable: true, cell: (row) => (row.compte?.dernierAchat ? new Date(row.compte.dernierAchat).toLocaleDateString('fr-FR') : '—') },
    { name: 'Dernier règlement', masqueParDefaut: true, selector: (row) => row.compte?.dernierReglement || '', sortable: true, cell: (row) => (row.compte?.dernierReglement ? new Date(row.compte.dernierReglement).toLocaleDateString('fr-FR') : '—') },
    { name: 'Documents à crédit', masqueParDefaut: true, selector: (row) => row.compte?.nbDocumentsCredit || 0, sortable: true, center: true, cell: (row) => row.compte?.nbDocumentsCredit || 0 },
    {
      name: 'État du compte', masqueParDefaut: true, selector: (row) => row.compte?.etat || '', sortable: true,
      cell: (row) => { const e = ETATS_COMPTE[row.compte?.etat] || ETATS_COMPTE.solde; return <span className={`badge-modern ${e[1]}`}>{e[0]}</span>; },
    },
    {
      name: 'Statut',
      selector: (row) => row.isActive,
      sortable: true,
      center: true,
      width: '100px',
      cell: (row) => (
        <span
          className={`badge-modern ${row.isActive ? 'badge-modern-success' : 'badge-modern-gray'}`}
        >
          {row.isActive ? '✓ Actif' : '✗ Inactif'}
        </span>
      ),
    },
  ];

  const selectedReparationsCount = selectedRows.reduce(
    (sum, r) => sum + (r.totalReparations || 0),
    0
  );

  // ============================================================
  // RENDER
  // ============================================================
  return (
    <div className="fade-in-up">
      {/* ==================== HEADER ==================== */}
      <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '700', color: 'var(--gray-900)', marginBottom: '4px' }}>
            Clients
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--gray-500)', margin: 0 }}>
            <strong style={{ color: 'var(--gray-800)' }}>{totalCount}</strong> client(s) au total
            {selectedRows.length > 0 && (
              <span style={{ color: 'var(--primary)', fontWeight: '600', marginLeft: '8px' }}>
                • {selectedRows.length} sélectionné(s)
              </span>
            )}
          </p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {selectedRows.length > 0 && (
            <button className="btn-modern btn-modern-outline" onClick={clearSelection}>
              <FaTimes /> Désélectionner
            </button>
          )}

          {selectedRows.length > 0 && canDelete && (
            <button
              className="btn-modern btn-modern-danger"
              onClick={() => setShowDeleteManyDialog(true)}
              title={`Supprimer les ${selectedRows.length} clients sélectionnés`}
            >
              <FaTrash /> Supprimer ({selectedRows.length})
            </button>
          )}

          <button
            className="btn-modern btn-modern-success"
            onClick={handleExportExcel}
          >
            <FaDownload />
            {selectedRows.length > 0
              ? ` Exporter (${selectedRows.length})`
              : ' Exporter'}
          </button>

          {canDelete && (
            <ImportExcelButton
              onPreview={previewImportClients}
              onConfirm={confirmImportClients}
              onSuccess={loadClients}
              title="Import clients"
              subtitle="Importer clients"
              labels={{
                created: "Clients à créer",
                toUpdate: "Doublons à mettre à jour",
                errors: "Erreurs",
                createdTitle: "✅ Clients à créer",
                toUpdateTitle: "🔄 Doublons à mettre à jour",
                errorsTitle: "❌ Erreurs",
                toUpdateHint:
                  "Ces clients ont un téléphone déjà existant. Leur code fidélité (si absent), adresse et zone seront mis à jour. Un code fidélité existant n'est jamais remplacé.",
              }}
              columns={[
                { key: "nom", label: "Nom" },
                { key: "phone", label: "Téléphone" },
                {
                  key: "code",
                  label: "Code",
                  render: (item) => <code>{item.code || "—"}</code>,
                },
                {
                  key: "codeFidelite",
                  label: "Code fidélité",
                  render: (item) => (
                    <strong style={{ color: "#92400e", fontFamily: "monospace" }}>
                      {item.codeFidelite || "—"}
                    </strong>
                  ),
                },
                { key: "adresse", label: "Adresse" },
                { key: "zone", label: "Zone" },
              ]}
              updateColumns={[
                { key: "nom", label: "Nom" },
                { key: "phone", label: "Téléphone" },
                {
                  key: "codeFidelite",
                  label: "Code fidélité",
                  render: (item) => {
                    if (
                      item.oldCodeFidelite &&
                      item.proposedCodeFidelite !== item.oldCodeFidelite
                    ) {
                      return (
                        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          <strong style={{ color: "#92400e", fontFamily: "monospace" }}>
                            {item.oldCodeFidelite}
                          </strong>
                          <span
                            style={{
                              fontSize: "10px",
                              color: "var(--gray-400)",
                              fontStyle: "italic",
                            }}
                          >
                            conservé (Excel: {item.proposedCodeFidelite || "—"})
                          </span>
                        </div>
                      );
                    }
                    return (
                      <strong style={{ color: "#92400e", fontFamily: "monospace" }}>
                        {item.codeFidelite || item.proposedCodeFidelite || "—"}
                      </strong>
                    );
                  },
                },
                { key: "adresse", label: "Adresse" },
                { key: "zone", label: "Zone" },
              ]}
            />
          )}

          <button className="btn-modern btn-modern-primary" onClick={() => openFormModal()}>
            <FaPlus /> Nouveau client
          </button>
        </div>
      </div>

      {/* ==================== ALERTES ==================== */}
      {success && (
        <div style={{ padding: '12px 16px', background: 'var(--success-light)', color: 'var(--success)', borderRadius: '10px', marginBottom: '20px', fontSize: '13px', fontWeight: '500' }}>
          ✅ {success}
        </div>
      )}
      {error && (
        <div style={{ padding: '12px 16px', background: 'var(--danger-light)', color: 'var(--danger)', borderRadius: '10px', marginBottom: '20px', fontSize: '13px', fontWeight: '500' }}>
          ⚠️ {error} <Pourquoi message={error} />
        </div>
      )}

      {voirDettes && <QuiMeDoit canPay={hasPermission("reglements")} />}

      {/* ==================== STATS ==================== */}
      <div className="row g-3 mb-4">
        {[
          { label: 'Total clients', value: stats.totalClients, icon: <FaUsers />, color: 'var(--primary)', bg: 'rgba(var(--primary-rgb), 0.1)' },
          { label: 'Actifs (page)', value: stats.activeClients, icon: <FaUserCheck />, color: '#10b981', bg: 'rgba(16, 185, 129, 0.1)' },
          { label: 'Clients avec crédit', value: totaux?.nbAvecCredit ?? stats.unpaidClients, icon: <FaWallet />, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.1)' },
          { label: 'Reste à payer (filtrés)', value: dt(totaux?.creditLibre), icon: <FaMoneyBillWave />, color: '#ef4444', bg: 'rgba(239, 68, 68, 0.1)', isText: true },
        ].map((stat, i) => (
          <div key={i} className="col-6 col-lg-3">
            <StatCard icon={stat.icon} label={stat.label} value={stat.value} color={stat.color} bg={stat.bg} />
          </div>
        ))}
      </div>

      {/* ==================== FILTRES ==================== */}
      <div className="card-modern mb-3" style={{ padding: '14px 16px' }}>
        <div className="clients-filters-grid">
          <div style={{ position: 'relative', minWidth: 0 }}>
            <FaSearch
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--gray-400)',
                fontSize: '13px',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              name="search"
              className="form-control-modern"
              style={{ paddingLeft: '40px', width: '100%', height: '42px' }}
              placeholder="Rechercher : nom, téléphone, email, code..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button
                onClick={() => setSearchInput('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--gray-400)',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                }}
                title="Effacer"
              >
                <FaTimes size={12} />
              </button>
            )}
          </div>

          <MultiSelect options={CHOIX_PAIEMENT} value={listeChoix(filters.paymentStatus)} placeholder="Tous les paiements"
            onChange={(v) => setFilters((prev) => ({ ...prev, paymentStatus: v }))} />

          <select name="hasReparations" className="form-control-modern" style={{ height: '42px' }} value={filters.hasReparations} onChange={handleFilterChange}>
            <option value="all">Peu importe</option>
            <option value="yes">Avec réparations</option>
            <option value="no">Sans réparation</option>
          </select>

          <select name="topClients" className="form-control-modern" style={{ height: '42px' }} value={filters.topClients} onChange={handleFilterChange}>
            <option value="all">🏆 Aucun classement</option>
            <option value="5">🥇 Top 5 clients</option>
            <option value="10">🥈 Top 10 clients</option>
            <option value="20">🥉 Top 20 clients</option>
          </select>

          <MultiSelect options={CHOIX_COMPTE} value={listeChoix(filters.compte)} placeholder="Tous les comptes"
            onChange={(v) => setFilters((prev) => ({ ...prev, compte: v }))} />

          <input type="number" min="0" step="0.001" name="montantMin" className="form-control-modern" style={{ height: '42px' }}
            placeholder="Reste à payer ≥ (DT)" value={filters.montantMin ?? ''} onChange={handleFilterChange} />

          <select name="tri" className="form-control-modern" style={{ height: '42px' }} value={filters.tri || ''} onChange={handleFilterChange} title="Ordre de la liste">
            <option value="">Plus récents d'abord</option>
            <option value="reste_desc">Reste à payer : du plus grand</option>
            <option value="reste_asc">Reste à payer : du plus petit</option>
          </select>

          {hasActiveFilters && (
            <button
              className="btn-modern btn-modern-outline"
              style={{ height: '42px', padding: '0 16px', justifyContent: 'center' }}
              onClick={resetFilters}
            >
              <FaTimes size={12} />
            </button>
          )}
        </div>

        {hasActiveFilters && (
          <div style={{ marginTop: '10px', fontSize: '11.5px', color: 'var(--gray-500)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span>🔎</span>
            <span>{totalCount} résultat(s) avec filtres actifs</span>
          </div>
        )}
        {totaux && (
          <div style={{ marginTop: '10px', fontSize: '12.5px', color: 'var(--gray-700)', display: 'flex', flexWrap: 'wrap', gap: '6px 18px' }}>
            <span>Reste à payer des {totalCount} client(s) filtré(s) : <b style={{ color: 'var(--danger)' }}>{dt(totaux.creditLibre)}</b></span>
            {totaux.titres > 0 && <span>Traites et chèques à encaisser : <b>{dt(totaux.titres)}</b> (créance totale {dt(totaux.creanceTotale)})</span>}
            {totaux.avance > 0 && <span>Avances : <b>{dt(totaux.avance)}</b></span>}
          </div>
        )}
      </div>

      {correction && clients.length > 0 && (
        <div className="at-alert at-alert-info mb-2" role="status">
          <span>Aucun client ne correspond exactement à « {filters.search} » — résultats pour « <b>{correction}</b> ».</span>
        </div>
      )}

      {/* ==================== TABLEAU (PAGINATION SERVEUR) ==================== */}
      <DataTable tableId="clients"
        columns={voirDettes ? columns.filter((c) => !["Réparations", "Payé", "Restant"].includes(c.name)) : columns}
        data={clients}
        loading={loading}
        onRowClicked={selectedRows.length > 0 ? undefined : (row) => navigate(`/clients/${row._id}`)}
        onView={(row) => navigate(`/clients/${row._id}`)}
        onEdit={(row) => openFormModal(row)}
        onDelete={
          canDelete
            ? (row) => {
                setSelectedClient(row);
                setShowDeleteDialog(true);
              }
            : undefined
        }
        searchable={false}
        emptyMessage="Aucun client trouvé"
        emptyGuide={{
          texte: "Chaque client a sa fiche : téléphone, historique et ce qu'il vous doit. Vous pouvez aussi importer votre liste depuis Excel (bouton « Importer »).",
          action: { label: "Ajouter un client", onClick: () => openFormModal() },
          video: "page-clients",
        }}
        selectableRows={true}
        onSelectedRowsChange={handleSelectedRowsChange}
        clearSelectedRows={toggleCleared}

        // ✅ Pagination serveur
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
      />

      {/* ==================== MODALS ==================== */}
      <ClientFormModal
        show={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingClient(null);
        }}
        onSuccess={() => {
          loadClients();
          setSuccess(editingClient ? 'Client modifié' : 'Client créé avec succès');
          setTimeout(() => setSuccess(''), 3000);
        }}
        client={editingClient}
      />

      {canDelete && (
        <ConfirmDialog
          show={showDeleteDialog}
          onClose={() => setShowDeleteDialog(false)}
          onConfirm={handleDelete}
          title="Supprimer le client"
          message={
            `Êtes-vous sûr de vouloir supprimer "${selectedClient?.nom}" ?\n\n` +
            ((selectedClient?.totalReparations || 0) > 0
              ? `⚠️ ${selectedClient.totalReparations} réparation(s) associée(s) seront également supprimées.\n\n`
              : '') +
            `Cette action est irréversible.`
          }
          confirmText="Supprimer"
        />
      )}

      {canDelete && (
        <ConfirmDialog
          show={showDeleteManyDialog}
          onClose={() => setShowDeleteManyDialog(false)}
          onConfirm={handleDeleteMany}
          title={`Supprimer ${selectedRows.length} client(s)`}
          message={
            `Êtes-vous sûr de vouloir supprimer les ${selectedRows.length} clients sélectionnés ?\n\n` +
            (selectedReparationsCount > 0
              ? `⚠️ ${selectedReparationsCount} réparation(s) associée(s) seront également supprimées.\n\n`
              : '') +
            `Clients : ${selectedRows
              .slice(0, 5)
              .map((r) => r.nom)
              .join(', ')}${
              selectedRows.length > 5
                ? ` et ${selectedRows.length - 5} autre(s)...`
                : ''
            }\n\n` +
            `Cette action est irréversible.`
          }
          confirmText={deletingMany ? 'Suppression...' : 'Supprimer tout'}
        />
      )}

      <style>{`
        .clients-filters-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
          align-items: center;
        }

        @media (max-width: 1200px) {
          .clients-filters-grid {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media (max-width: 576px) {
          .clients-filters-grid {
            grid-template-columns: 1fr;
          }
          .clients-filters-grid > * {
            width: 100% !important;
          }
        }

        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
};

export default ClientsList;