import { useEffect, useState } from "react";
import { FaHandHoldingUsd, FaWallet } from "react-icons/fa";
import { getSolde } from "../../api/ventes";
import { useAuth } from "../../context/AuthContext";
import { isGlobalView } from "../../utils/boutiqueStorage";
import { tnd } from "../../utils/atelier";
import ReglementModal from "./ReglementModal";

// ============================================================
// ✅ Fiche client : « Doit X » + Encaisser (toutes ses factures impayées),
// ou « Crédit disponible X ». Rien si soldé ou sans module Ventes.
// ============================================================
const SoldeClient = ({ clientId, label, onChange }) => {
  const { hasModule, hasPermission } = useAuth();
  const visible = hasModule("commercial") && !isGlobalView()
    && ["reglements", "ventes", "ventes:read", "comptoir"].some((m) => hasPermission(m));
  const canPay = hasPermission("reglements");
  const [solde, setSolde] = useState(null);
  const [encaisser, setEncaisser] = useState(false);
  const [ok, setOk] = useState(null);

  const load = () => getSolde(clientId).then((r) => setSolde(r.data.data)).catch(() => setSolde(null));
  useEffect(() => { if (visible && clientId) load(); }, [clientId, visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!visible || !solde) return null;
  const doit = Number(solde.solde) > 0;
  const credit = Number(solde.creditDisponible ?? (solde.solde < 0 ? -solde.solde : 0)) || 0;
  if (!doit && !credit && !ok) return null;

  return (
    <>
      {ok && <div className="at-alert at-alert-success mb-3" role="status"><span>{ok}</span><button type="button" className="at-alert-close" onClick={() => setOk(null)} aria-label="Fermer">×</button></div>}
      {doit && (
        <div className="at-alert at-alert-danger mb-3" role="status">
          <span><FaHandHoldingUsd /> Ce client vous doit <b>{tnd(solde.solde)}</b> (factures et tickets).</span>
          {canPay && <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setEncaisser(true)}>Encaisser</button>}
        </div>
      )}
      {!doit && credit > 0 && (
        <div className="at-alert at-alert-info mb-3" role="status">
          <span><FaWallet /> Crédit disponible : <b>{tnd(credit)}</b> (utilisable au prochain achat).</span>
        </div>
      )}
      {encaisser && (
        <ReglementModal
          client={{ id: clientId, label }}
          toutCocher
          onClose={() => setEncaisser(false)}
          onSaved={(r) => { setEncaisser(false); setOk(`Paiement ${r.numero} enregistré`); load(); onChange?.(); }}
        />
      )}
    </>
  );
};

export default SoldeClient;
