import { useMemo } from 'react';
import { useFiltreMemoire } from '../../utils/filtresMemoire';
import { usePositionRetour, estTactile, estEtroit } from '../../utils/positionMemoire';
import EtatVide from "../aide/EtatVide";
import DataTableRDTC from 'react-data-table-component';
import { FaEdit, FaTrash, FaEye, FaFileExcel, FaSearch } from 'react-icons/fa';
import ChoixColonnes from './ChoixColonnes';
import { useAuth } from '../../context/AuthContext';
import { useColonnesMasquees, idTableauAuto } from '../../utils/colonnes';
import { t, traduireColonnes } from '../../i18n/moteur';

const customStyles = {
  table: {
    style: {
      backgroundColor: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-lg, 16px)',
      overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
      width: '100%',
    },
  },
  headRow: {
    style: {
      backgroundColor: 'var(--gray-50)',
      borderBottom: '1px solid var(--gray-200)',
      minHeight: '44px',
    },
  },
  headCells: {
    style: {
      fontSize: '11px',
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: '0.4px',
      color: 'var(--gray-500)',
      paddingLeft: '14px',
      paddingRight: '14px',
    },
  },
  cells: {
    style: {
      paddingLeft: '14px',
      paddingRight: '14px',
    },
  },
  rows: {
    style: {
      minHeight: '46px',
      fontSize: '13px',
      color: 'var(--gray-700)',
      transition: 'background 150ms ease',
    },
    highlightOnHoverStyle: {
      backgroundColor: 'var(--gray-50)',
      cursor: 'pointer',
    },
  },
  pagination: {
    style: {
      borderTop: '1px solid var(--gray-200)',
      minHeight: '52px',
      fontSize: '13px',
      color: 'var(--gray-600)',
    },
  },
};

// ✅ Tailles de page communes + option « Tous » (ajoutée par le composant)
const PAGE_SIZES = [20, 50, 100];
// Valeur de perPage signifiant « Tous » (pagination serveur : envoyer limit=all)
const ALL_ROWS = 'all';

const DataTable = ({
  columns,
  data,
  loading = false,
  onView,
  onEdit,
  onDelete,
  viewIcon,                    // ✅ NOUVEAU : icône personnalisée pour "Voir"
  viewTitle = "Voir",          // ✅ NOUVEAU : tooltip personnalisé pour "Voir"
  actions = true,
  actionsWidth,                // largeur auto selon le nombre de boutons si non fournie
  searchable = true,
  searchPlaceholder = 'Rechercher...',
  pagination = true,
  paginationPerPage = 20,
  paginationRowsPerPageOptions = PAGE_SIZES,
  onRowClicked,
  onRowDoubleClicked, // ✅ V1.9 §2 : double-clic sur une ligne (ex. fiche article)
  selectableRows = false,
  onSelectedRowsChange,
  clearSelectedRows = false,
  emptyMessage = 'Aucune donnée à afficher',
  emptyGuide = null, // ✅ liste vide qui guide : { texte, action: { label, onClick }, video }
  exportable = false,
  onExport,
  exportLabel = 'Exporter',
  striped = false,
  dense = false,

  // ✅ PROPS pour pagination SERVEUR
  paginationServer = false,
  paginationTotalRows,
  paginationDefaultPage,
  onChangePage,
  onChangeRowsPerPage,

  // ✅ KEY FIELD (crucial pour la sélection de lignes)
  keyField = '_id',

  // ✅ Choix des colonnes : identifiant du tableau (sinon page + onglet + colonnes), désactivable
  tableId,
  choixColonnes = true,
}) => {
  // ✅ Recherche conservée (tableau identifié par tableId) : cf. utils/filtresMemoire
  const [search, setSearchBrut] = useFiltreMemoire(tableId ? `dt:${tableId}` : null, '');
  // ✅ V1.9 §19 : sur téléphone / tablette, pas de double-clic → bouton « Consulter l'historique »
  const tactile = estTactile();
  const vue = onView || (tactile && onRowDoubleClicked ? onRowDoubleClicked : null);
  const titreVue = onView ? viewTitle : "Consulter l'historique";

  const filteredData = useMemo(() => {
    if (paginationServer) return data;
    if (!search.trim()) return data;
    const query = search.toLowerCase().trim();
    return data.filter(row => {
      return Object.entries(row).some(([, val]) => {
        if (val === null || val === undefined) return false;
        if (typeof val === 'string' || typeof val === 'number') {
          return String(val).toLowerCase().includes(query);
        }
        if (typeof val === 'object') {
          return Object.values(val).some(
            v => typeof v === 'string' && v.toLowerCase().includes(query)
          );
        }
        return false;
      });
    });
  }, [data, search, paginationServer]);

  const finalColumns = useMemo(() => {
    const cols = [...columns];
    if (actions && (vue || onEdit || onDelete)) {
      // ✅ V1.9 §19 : écran étroit → boutons juste après la 1re colonne (visibles sans défiler)
      cols.splice(estEtroit() ? Math.min(1, cols.length) : cols.length, 0, {
        name: 'Actions',
        // 36px par bouton (cible tactile) + 4px d'écart + 32px de marges de cellule
        width: actionsWidth || `${Math.max(1, [vue, onEdit, onDelete].filter(Boolean).length) * 40 + 32}px`,
        center: true,
        cell: (row) => (
          <div className="d-flex gap-1 justify-content-center">
            {vue && (
              <button
                className="btn-icon"
                onClick={(e) => {
                  e.stopPropagation();
                  vue(row);
                }}
                title={titreVue}                // ✅ Tooltip personnalisable
                aria-label={titreVue}
              >
                {viewIcon || <FaEye size={12} />}  {/* ✅ Icône personnalisable */}
              </button>
            )}
            {onEdit && (
              <button className="btn-icon" onClick={(e) => { e.stopPropagation(); onEdit(row); }} title="Modifier">
                <FaEdit size={12} />
              </button>
            )}
            {onDelete && (
              <button className="btn-icon btn-icon-danger" onClick={(e) => { e.stopPropagation(); onDelete(row); }} title="Supprimer">
                <FaTrash size={12} />
              </button>
            )}
          </div>
        ),
        ignoreRowClick: true,
        allowOverflow: true,
        button: true,
      });
    }
    return cols;
  }, [columns, actions, vue, onEdit, onDelete, actionsWidth, viewIcon, titreVue]);

  // ✅ Choix des colonnes affichées (réglage de l'utilisateur, gardé sur son compte)
  //    Clé d'une colonne : `id`, sinon son titre (texte). Colonne sans titre texte : toujours affichée.
  //    Toujours affichées : la 1re colonne (identifiant), « Actions », boutons, `fixe: true`.
  const { user } = useAuth();
  const infosColonnes = useMemo(() => {
    const cleDe = (c) => c.id || (typeof c.name === 'string' && c.name.trim() && !c.name.startsWith('__') ? c.name.trim() : null);
    const estAction = (c) => c.button || c.name === 'Actions';
    const premiere = finalColumns.find((c) => !c.omit && !estAction(c));
    return finalColumns
      .filter((c) => !c.omit && cleDe(c))
      .map((c) => ({
        cle: cleDe(c),
        label: c.nomColonne || (typeof c.name === 'string' ? c.name : cleDe(c)),
        fixe: !!c.fixe || estAction(c) || c === premiere,
        masqueParDefaut: !!c.masqueParDefaut,
      }));
  }, [finalColumns]);
  const idTableau = tableId || idTableauAuto(infosColonnes.map((c) => c.cle));
  const [masqueesEnregistrees, setMasqueesEnregistrees] = useColonnesMasquees(idTableau, user?._id || user?.id);
  // ✅ Colonnes facultatives (masqueParDefaut) : cachées tant que l'utilisateur ne les a pas
  //    affichées ; son choix « afficher » est gardé sous la forme « +clé »
  const parDefaut = useMemo(() => infosColonnes.filter((c) => c.masqueParDefaut && !c.fixe).map((c) => c.cle), [infosColonnes]);
  const masquees = useMemo(() => {
    const st = new Set(masqueesEnregistrees);
    return [...masqueesEnregistrees.filter((k) => !k.startsWith('+')), ...parDefaut.filter((k) => !st.has(`+${k}`) && !st.has(k))];
  }, [masqueesEnregistrees, parDefaut]);
  const setMasquees = (liste) => {
    const st = new Set(liste);
    setMasqueesEnregistrees([...liste.filter((k) => !parDefaut.includes(k)), ...parDefaut.filter((k) => !st.has(k)).map((k) => `+${k}`)]);
  };
  const avecChoix = choixColonnes && infosColonnes.filter((c) => !c.fixe).length >= 2;

  // ✅ V1.9 §19 : tri, page, lignes par page et position gardés au retour (comme les filtres)
  const [tri, setTri] = useFiltreMemoire(`tri:${idTableau}`, null);
  const [pageMem, setPageMem] = useFiltreMemoire(paginationServer ? null : `page:${idTableau}`, 1);
  const [parPageMem, setParPageMem] = useFiltreMemoire(paginationServer ? null : `parpage:${idTableau}`, paginationPerPage);
  const setSearch = (v) => { setSearchBrut(v); setPageMem(1); };
  usePositionRetour(idTableau, !loading && (data || []).length > 0);
  const colonnesAffichees = useMemo(() => {
    if (!avecChoix || !masquees.length) return finalColumns;
    const caches = new Set(masquees);
    const fixes = new Set(infosColonnes.filter((c) => c.fixe).map((c) => c.cle));
    return finalColumns.map((c) => {
      const k = c.id || (typeof c.name === 'string' ? c.name.trim() : null);
      return k && caches.has(k) && !fixes.has(k) ? { ...c, omit: true } : c;
    });
  }, [finalColumns, masquees, infosColonnes, avecChoix]);

  // Pagination serveur : « Tous » = la librairie renvoie paginationTotalRows
  // → on le traduit en ALL_ROWS pour que la page demande limit=all.
  const showAllServer = paginationServer && paginationPerPage === ALL_ROWS;
  // Pagination locale : « Tous » gardé comme ALL_ROWS (la liste peut grandir)
  const nbLocal = (filteredData || []).length;
  const parPageLocal = parPageMem === ALL_ROWS ? Math.max(nbLocal, 1) : (Number(parPageMem) || paginationPerPage);
  const pageLocale = nbLocal ? Math.min(Number(pageMem) || 1, Math.max(1, Math.ceil(nbLocal / parPageLocal))) : (Number(pageMem) || 1);
  const effectivePerPage = showAllServer
    ? Math.max(Number(paginationTotalRows) || 0, 1)
    : paginationServer ? paginationPerPage : parPageLocal;
  const handleChangeRowsPerPage = (rows, page) => {
    if (!paginationServer) {
      setParPageMem(paginationRowsPerPageOptions.includes(rows) ? rows : ALL_ROWS);
      setPageMem(page || 1);
      onChangeRowsPerPage?.(rows, page);
      return;
    }
    if (!onChangeRowsPerPage) return;
    const isAll = paginationServer && !paginationRowsPerPageOptions.includes(rows);
    onChangeRowsPerPage(isAll ? ALL_ROWS : rows, isAll ? 1 : page);
  };

  const customLoader = (
    <div style={{ padding: '40px', textAlign: 'center' }}>
      <div className="spinner-modern" style={{ margin: '0 auto' }}></div>
      <p style={{ marginTop: '16px', color: 'var(--gray-500)', fontSize: '13px' }}>Chargement...</p>
    </div>
  );

  const customNoData = (
    <div className="empty-state">
      <div className="empty-state-icon">📭</div>
      <div className="empty-state-title">Aucune donnée</div>
      <div className="empty-state-text">
        {search && !paginationServer ? `Aucun résultat pour "${search}"` : emptyMessage}
      </div>
      {!(search && !paginationServer) && <EtatVide guide={emptyGuide} />}
    </div>
  );

  return (
    <div className={`datatable-wrapper${selectableRows ? ' has-select' : ''}`}>
      {!(searchable || exportable) && avecChoix && (
        <div className="tableau-outils">
          <ChoixColonnes colonnes={infosColonnes} masquees={masquees} onChange={setMasquees} />
        </div>
      )}
      {(searchable || exportable) && (
        <div className="datatable-header">
          {searchable && !paginationServer && (
            <div className="datatable-search" style={{ position: 'relative', flex: 1, maxWidth: '400px' }}>
              <FaSearch style={{
                position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)',
                color: 'var(--gray-400)', fontSize: '13px', pointerEvents: 'none', zIndex: 1,
              }} />
              <input
                type="text"
                placeholder={searchPlaceholder}
                className="form-control-modern"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingLeft: '38px' }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  title="Effacer"
                  style={{
                    position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                    background: 'transparent', border: 'none', color: 'var(--gray-400)',
                    cursor: 'pointer', fontSize: '14px', padding: '4px',
                  }}
                >
                  ×
                </button>
              )}
            </div>
          )}
          <div className="d-flex gap-2 align-items-center ms-auto">
            {avecChoix && <ChoixColonnes colonnes={infosColonnes} masquees={masquees} onChange={setMasquees} />}
            {exportable && onExport && (
              <button className="btn-modern btn-modern-success" onClick={onExport}>
                <FaFileExcel /> {exportLabel}
              </button>
            )}
          </div>
        </div>
      )}

      <DataTableRDTC
        keyField={keyField}
        columns={traduireColonnes(colonnesAffichees)}
        data={filteredData}
        progressPending={loading}
        progressComponent={customLoader}
        noDataComponent={customNoData}
        customStyles={customStyles}
        pagination={pagination}
        paginationServer={paginationServer}
        paginationTotalRows={paginationTotalRows}
        paginationPerPage={effectivePerPage}
        paginationDefaultPage={paginationServer ? paginationDefaultPage : pageLocale}
        {...(paginationServer ? {} : { paginationPage: pageLocale })}
        paginationRowsPerPageOptions={paginationRowsPerPageOptions}
        onChangePage={paginationServer ? onChangePage : (p, total) => { setPageMem(p); onChangePage?.(p, total); }}
        defaultSortFieldId={tri?.id ?? null}
        defaultSortAsc={tri ? tri.asc : true}
        onSort={(col, dir) => { if (col?.id !== undefined) setTri({ id: col.id, asc: dir === 'asc' }); }}
        onChangeRowsPerPage={handleChangeRowsPerPage}
        paginationComponentOptions={{
          rowsPerPageText: t('Lignes par page:'),
          rangeSeparatorText: t('sur'),
          selectAllRowsItem: true,
          selectAllRowsItemText: t('Tous'),
        }}
        noHeader
        highlightOnHover
        pointerOnHover={!!onRowClicked}
        onRowClicked={onRowClicked}
        onRowDoubleClicked={onRowDoubleClicked}
        selectableRows={selectableRows}
        onSelectedRowsChange={onSelectedRowsChange}
        clearSelectedRows={clearSelectedRows}
        selectableRowsComponentProps={{
          'aria-label': 'Sélectionner la ligne',
        }}
        responsive
        striped={striped}
        dense={dense}
        persistTableHead
      />

      <style>{`
        .datatable-wrapper { width: 100%; }
        .datatable-header {
          display: flex; justify-content: space-between; align-items: center;
          gap: 12px; margin-bottom: 16px; flex-wrap: wrap;
        }
        .datatable-search { flex: 1; max-width: 400px; }
        .btn-icon {
          width: 32px; height: 32px; padding: 0;
          display: inline-flex; align-items: center; justify-content: center;
          border-radius: var(--radius-sm); border: 1px solid var(--gray-200);
          background: var(--surface); color: var(--gray-600); cursor: pointer;
          transition: all 150ms ease;
        }
        .btn-icon:hover {
          background: var(--primary); color: white; border-color: var(--primary);
          transform: translateY(-1px);
        }
        .btn-icon-danger:hover { background: var(--danger); border-color: var(--danger); }

        .datatable-wrapper .rdt_TableWrapper {
          width: 100% !important; overflow-x: auto !important;
        }
        .datatable-wrapper .rdt_Table {
          width: 100% !important; min-width: 100%;
        }
        .datatable-wrapper .rdt_TableHead,
        .datatable-wrapper .rdt_TableBody,
        .datatable-wrapper .rdt_TableRow { width: 100%; }
        .datatable-wrapper .rdt_TableCol,
        .datatable-wrapper .rdt_TableCell { flex-grow: 1; }

        .datatable-wrapper.has-select .rdt_TableCol:first-child,
        .datatable-wrapper.has-select .rdt_TableCell:first-child {
          flex: 0 0 40px !important;
          min-width: 40px !important;
          max-width: 40px !important;
          padding-left: 8px !important;
          padding-right: 4px !important;
        }

        .rdt_Table [type="checkbox"] {
          width: 16px;
          height: 16px;
          cursor: pointer;
          accent-color: var(--primary);
          margin: 0;
        }

        @media (max-width: 768px) {
          .datatable-header { flex-direction: column; align-items: stretch; }
          .datatable-search { max-width: 100%; }
        }
      `}</style>
    </div>
  );
};

export default DataTable;