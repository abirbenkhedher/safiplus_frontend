import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaHandHoldingUsd, FaPhoneAlt } from "react-icons/fa";
import { getCreances } from "../../api/ventes";
import { tnd, dateFr } from "../../utils/atelier";
import { clientLabel } from "./calculs";
import ReglementModal from "./ReglementModal";

// ============================================================
// ✅ « Qui me doit de l'argent » : clients avec un solde à payer,
// encaissement en un clic (toutes leurs factures impayées cochées).
// max : nombre de lignes affichées (le reste via « Tout voir »).
// ============================================================
const QuiMeDoit = ({ max = 5, canPay = true, onChange }) => {
  const [rows, setRows] = useState(null);
  const [encaisser, setEncaisser] = useState(null); // { id, label }
  const [ok, setOk] = useState(null);

  const load = () => getCreances().then((r) => setRows((r.data.data || []).filter((c) => c.solde > 0))).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  if (rows === null) return null;
  const total = rows.reduce((s, c) => s + c.solde, 0);

  return (
    <div className="card-modern mb-3" style={{ padding: "14px 16px" }}>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="at-card-title" style={{ margin: 0 }}><FaHandHoldingUsd /> Qui me doit de l'argent</div>
        {rows.length > 0 && (
          <div className="d-flex align-items-center gap-3">
            <span>Total : <b style={{ color: "var(--danger)" }}>{tnd(total)}</b> · {rows.length} client(s)</span>
            {rows.length > max && <Link className="at-link" to="/reglements?tab=creances">Tout voir</Link>}
          </div>
        )}
      </div>
      {ok && <div className="at-alert at-alert-success mb-2" role="status"><span>{ok}</span><button type="button" className="at-alert-close" onClick={() => setOk(null)} aria-label="Fermer">×</button></div>}
      {rows.length === 0 ? (
        <div className="at-muted">Personne ne vous doit d'argent. 👍</div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {rows.slice(0, max).map((c) => (
            <div key={c.client} className="d-flex justify-content-between align-items-center flex-wrap gap-2" style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
              <div style={{ minWidth: 0 }}>
                <Link to={`/clients/${c.client}`}><b>{c.clientInfo?.nom || "—"}</b></Link>
                <div className="at-muted" style={{ fontSize: 12.5 }}>
                  {c.clientInfo?.phone && <a href={`tel:${c.clientInfo.phone}`} style={{ color: "inherit" }}><FaPhoneAlt size={10} /> {c.clientInfo.phone}</a>}
                  {c.nbImpayees ? ` · ${c.nbImpayees} facture(s) depuis le ${dateFr(c.plusAncienne)}` : ""}
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                <b style={{ color: "var(--danger)" }}>{tnd(c.solde)}</b>
                {canPay && (
                  <button type="button" className="btn-modern btn-modern-primary btn-sm"
                    onClick={() => setEncaisser({ id: c.client, label: clientLabel(c.clientInfo || {}) || c.clientInfo?.nom })}>Encaisser</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {encaisser && (
        <ReglementModal
          client={encaisser}
          toutCocher
          onClose={() => setEncaisser(null)}
          onSaved={(r) => { setEncaisser(null); setOk(`Paiement ${r.numero} enregistré`); load(); onChange?.(); }}
        />
      )}
    </div>
  );
};

export default QuiMeDoit;
