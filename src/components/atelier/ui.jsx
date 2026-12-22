import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Modal } from "react-bootstrap";
import { FaInbox } from "react-icons/fa";
import "../../styles/atelier.css";
import StatCard from "../common/StatCard";
import Pourquoi from "../assistant/Pourquoi";
import EtatVide from "../aide/EtatVide";
import ChoixColonnes from "../common/ChoixColonnes";
import { useAuth } from "../../context/AuthContext";
import { useColonnesMasquees, idTableauAuto } from "../../utils/colonnes";
import Pagination from "../common/Pagination";
import { usePagination } from "../../utils/pagination";
import { usePositionRetour, estTactile } from "../../utils/positionMemoire";
import { FaEye } from "react-icons/fa";

// ============================================================
// ✅ Composants partagés du module atelier (design system Safi)
// Toutes les pages du module sont enveloppées par <Page>.
// ============================================================

/** Conteneur de page : applique le style du module. */
export const Page = ({ children }) => <div className="fade-in-up atelier-page">{children}</div>;

export const PageHeader = ({ title, subtitle, icon, children }) => (
  <div className="at-header">
    <div className="at-header-main">
      {icon && <div className="at-header-icon">{icon}</div>}
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
    {children && <div className="at-header-actions">{children}</div>}
  </div>
);

/** Carte avec titre optionnel (icône + libellé en capitales). */
export const Card = ({ title, icon, actions, children, className = "", style }) => (
  <div className={`card-modern ${className}`} style={{ padding: 18, ...style }}>
    {(title || actions) && (
      <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
        {title && (
          <div className="at-card-title">
            {icon && <span className="at-card-title-icon">{icon}</span>}
            {title}
          </div>
        )}
        {actions && <div className="d-flex gap-2 flex-wrap mb-2">{actions}</div>}
      </div>
    )}
    {children}
  </div>
);

export const PeriodeFilter = ({ range, onChange, children }) => (
  <div className="card-modern at-filters">
    <div>
      <label className="form-label">Du</label>
      <input type="date" className="form-control-modern" value={range.from}
        onChange={(e) => onChange({ ...range, from: e.target.value })} />
    </div>
    <div>
      <label className="form-label">Au</label>
      <input type="date" className="form-control-modern" value={range.to}
        onChange={(e) => onChange({ ...range, to: e.target.value })} />
    </div>
    {children}
  </div>
);

const STATUTS = {
  brouillon: ["gray", "Brouillon"],
  validee: ["success", "Validée"],
  cloturee: ["primary", "Clôturée"],
  annulee: ["danger", "Annulée"],
  calculee: ["warning", "À valider"],
  rouverte: ["warning", "Rouverte"],
  active: ["success", "Active"],
  doublon_exclu: ["warning", "Doublon exclu"],
};
export const StatutBadge = ({ statut }) => {
  const [color, label] = STATUTS[statut] || ["gray", statut];
  return <span className={`badge-modern badge-modern-${color}`}>{label}</span>;
};

/** Carte indicateur : même carte KPI que toute l'application. */
export const Kpi = (props) => <StatCard {...props} />;

/**
 * Message d'erreur / de succès. S'il apparaît hors de l'écran (page défilée),
 * une copie flottante s'affiche en bas de l'écran pour qu'on le voie là où l'on travaille.
 * Elle disparaît quand le message d'origine redevient visible ou quand on le ferme
 * (succès / info : au bout de 6 s). Seuls les messages refermables (onClose) flottent :
 * les bandeaux fixes de la page restent à leur place.
 */
export const Alert = ({ msg, type = "danger", onClose }) => {
  const ref = useRef(null);
  const [flotte, setFlotte] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!msg || !onClose || !el || typeof IntersectionObserver === "undefined") return undefined;
    let timer = null;
    const obs = new IntersectionObserver(([e]) => {
      clearTimeout(timer);
      if (e.isIntersecting) { setFlotte(false); return; }
      setFlotte(true);
      if (type === "success" || type === "info") timer = setTimeout(() => setFlotte(false), 6000);
    });
    obs.observe(el);
    return () => { obs.disconnect(); clearTimeout(timer); setFlotte(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msg, type]);

  if (!msg) return null;
  const contenu = (
    <>
      <span>{msg}</span>
      {(type === "danger" || type === "warning") && <Pourquoi message={msg} />}
      {onClose && <button type="button" className="at-alert-close" onClick={onClose} aria-label="Fermer">×</button>}
    </>
  );
  return (
    <>
      <div ref={ref} className={`at-alert at-alert-${type}`} role="alert">{contenu}</div>
      {flotte && createPortal(
        <div className={`at-alert at-alert-${type} at-alert-flottante`} role="alert">{contenu}</div>,
        document.body,
      )}
    </>
  );
};

/** Onglets segmentés. tabs = [[clé, libellé], ...] */
export const Tabs = ({ tabs, value, onChange }) => (
  <div className="at-tabs" role="tablist">
    {tabs.map(([k, l]) => (
      <button key={k} type="button" role="tab" className={`at-tab ${value === k ? "active" : ""}`} onClick={() => onChange(k)}>
        {l}
      </button>
    ))}
  </div>
);

/** Bouton icône compact (actions de tableau). tone : "" | "success" | "danger" */
export const IconBtn = ({ title, tone = "", onClick, children, disabled, tabIndex }) => (
  <button type="button" className={`at-icon-btn ${tone}`} title={title} aria-label={title} onClick={onClick} disabled={disabled} tabIndex={tabIndex}>
    {children}
  </button>
);

// enforceFocus=false / keyboard=false : utile quand une petite fenêtre (portail) s'ouvre par-dessus
export const FormModal = ({ show, title, onClose, onSubmit, submitLabel = "Enregistrer", busy, size, children, extraButtons = null, enforceFocus = true, keyboard = true }) => (
  <Modal show={show} onHide={onClose} centered size={size} dialogClassName="atelier-modal" scrollable enforceFocus={enforceFocus} keyboard={keyboard}>
    <form onSubmit={(e) => { e.preventDefault(); onSubmit?.(); }} style={{ display: "contents" }}>
      <Modal.Header closeButton><Modal.Title>{title}</Modal.Title></Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
        {extraButtons}
        {onSubmit && (
          <button type="submit" className="btn-modern btn-modern-primary" disabled={busy}>
            {busy ? "Enregistrement…" : submitLabel}
          </button>
        )}
      </Modal.Footer>
    </form>
  </Modal>
);

export const Field = ({ label, children, col = "col-12", hint }) => (
  <div className={col}>
    <label className="form-label">{label}</label>
    {children}
    {hint && <div className="at-hint">{hint}</div>}
  </div>
);

/**
 * Tableau du module. ✅ Bouton « Colonnes » (réglage de l'utilisateur, gardé sur son compte) :
 * clé d'une colonne = `id`, sinon son titre texte ; 1re colonne, colonnes sans titre et `fixe` toujours affichées.
 * `choixColonnes={false}` pour un tableau de document (lignes de facture…).
 */
// ✅ Pagination intégrée (20 / 50 / 100 / Tous) : seules les lignes de la page sont affichées.
//    pagination={false} seulement pour une liste courte et fixe (ex. lignes d'un document).
//    footer : ligne(s) de total sous le tableau (<tr>…</tr>), toujours visibles.
export const Table = ({ cols: colsBrutes, rows, empty = "Aucune donnée pour cette période", emptyGuide = null, rowKey = (r, i) => r._id || i, tableId, choixColonnes = true, rowClassName, pagination = true, parPage = 20, footer = null, onRowDoubleClick }) => {
  const { user } = useAuth();
  const toutes = colsBrutes.filter(Boolean);
  const cleDe = (c) => c.id || (typeof c.label === "string" && c.label.trim() ? c.label.trim() : null);
  const infos = toutes.filter(cleDe).map((c) => ({
    cle: cleDe(c), label: typeof c.label === "string" ? c.label : cleDe(c), fixe: !!c.fixe || c === toutes[0], masqueParDefaut: !!c.masqueParDefaut,
  }));
  const idTableau = tableId || idTableauAuto(infos.map((c) => c.cle));
  // ✅ V1.9 §19 : page, lignes par page et position gardées au retour ; bouton sur écran tactile
  const pg = usePagination(rows || [], parPage, idTableau);
  const lignes = pagination ? pg.visibles : (rows || []);
  usePositionRetour(idTableau, (rows || []).length > 0);
  const boutonVue = onRowDoubleClick && estTactile();
  const [masqueesEnr, setMasqueesEnr] = useColonnesMasquees(idTableau, user?._id || user?.id);
  // Colonnes facultatives (masqueParDefaut) : cachées tant que l'utilisateur ne les affiche pas (« +clé » gardé)
  const parDefaut = infos.filter((c) => c.masqueParDefaut && !c.fixe).map((c) => c.cle);
  const enr = new Set(masqueesEnr);
  const masquees = [...masqueesEnr.filter((k) => !k.startsWith("+")), ...parDefaut.filter((k) => !enr.has(`+${k}`) && !enr.has(k))];
  const setMasquees = (liste) => { const st = new Set(liste); setMasqueesEnr([...liste.filter((k) => !parDefaut.includes(k)), ...parDefaut.filter((k) => !st.has(k)).map((k) => `+${k}`)]); };
  const avecChoix = choixColonnes && infos.filter((c) => !c.fixe).length >= 3;
  const caches = new Set(avecChoix ? masquees : []);
  const fixes = new Set(infos.filter((c) => c.fixe).map((c) => c.cle));
  const cols = toutes.filter((c) => { const k = cleDe(c); return !k || fixes.has(k) || !caches.has(k); });
  return (
  <>
  {avecChoix && (
    <div className="tableau-outils">
      <ChoixColonnes colonnes={infos} masquees={masquees} onChange={setMasquees} />
    </div>
  )}
  <div className="card-modern at-table-wrap">
    <table className="at-table">
      <thead>
        <tr>{cols.map((c, j) => <th key={j} className={c.right ? "text-end" : ""}>{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {lignes.length === 0 && (
          <tr>
            <td colSpan={cols.length} className="at-empty">
              <FaInbox className="at-empty-icon" />
              {empty}
              <EtatVide guide={emptyGuide} />
            </td>
          </tr>
        )}
        {lignes.map((r, i) => (
          <tr key={rowKey(r, i)} className={rowClassName?.(r) || undefined} onDoubleClick={onRowDoubleClick ? () => onRowDoubleClick(r) : undefined} style={onRowDoubleClick ? { cursor: "pointer" } : undefined}>
            {cols.map((c, j) => (
              <td key={j} className={c.right ? "text-end at-num" : ""}>
                {j === 0 && boutonVue && (
                  <button type="button" className="at-icon-btn" style={{ marginRight: 6 }} title="Consulter l'historique" aria-label="Consulter l'historique" onClick={() => onRowDoubleClick(r)}><FaEye /></button>
                )}
                {c.render ? c.render(r) : r[c.key]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {footer && <tfoot>{footer}</tfoot>}
    </table>
    {pagination && <Pagination pagination={pg} />}
  </div>
  </>
  );
};
