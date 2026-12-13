import { useEffect, useState } from "react";
import { FaTimes } from "react-icons/fa";
import apiClient from "../../api/client";
import { useFamilles } from "../../hooks/useFamilles";

// ============================================================
// ✅ Répartition des dépenses GÉNÉRALES entre les familles (réglage de la société, admin)
//   prorata du CA (défaut) · parts égales (familles actives) · pourcentages fixes (total 100 %)
// ============================================================
const MODES = [
  ["ca", "Au prorata du CA", "Chaque famille porte une part égale à sa part du CA réalisé de la période."],
  ["egal", "Parts égales", "Partagées à égalité entre les familles qui ont des réparations sur la période."],
  ["fixe", "Pourcentages fixes", "Vous fixez la part de chaque famille (total 100 %), quel que soit son CA."],
];

const RepartitionDepensesModal = ({ onClose, onSaved }) => {
  const familles = useFamilles();
  const [mode, setMode] = useState("ca");
  const [pcts, setPcts] = useState({});
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient.get("/statistiques/repartition-depenses").then((r) => {
      setMode(r.data.data.mode);
      setPcts(Object.fromEntries((r.data.data.parts || []).map((x) => [x.famille, x.pct])));
    }).catch(() => {});
  }, []);

  const total = Object.values(pcts).reduce((s, v) => s + (Number(v) || 0), 0);
  const save = async () => {
    setErr("");
    setSaving(true);
    try {
      const parts = Object.entries(pcts).filter(([, v]) => Number(v) > 0).map(([famille, pct]) => ({ famille, pct: Number(pct) }));
      await apiClient.put("/statistiques/repartition-depenses", { mode, parts });
      onSaved?.();
    } catch (e) {
      setErr(e?.response?.data?.message || "Erreur lors de l'enregistrement");
    } finally { setSaving(false); }
  };

  return (
    <div className="rdm-back" onClick={onClose}>
      <div className="rdm" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Répartition des dépenses générales">
        <div className="rdm-head">
          <h3>Répartition des dépenses générales</h3>
          <button type="button" onClick={onClose} aria-label="Fermer"><FaTimes /></button>
        </div>
        <p className="rdm-intro">
          Dépenses sans famille ni dossier (loyer, électricité…). Les dépenses d'une famille ou d'un dossier
          restent toujours à leur famille.
        </p>
        {MODES.map(([k, titre, aide]) => (
          <label key={k} className={`rdm-mode ${mode === k ? "on" : ""}`}>
            <input type="radio" name="mode" checked={mode === k} onChange={() => setMode(k)} />
            <span><strong>{titre}</strong><small>{aide}</small></span>
          </label>
        ))}
        {mode === "fixe" && (
          <div className="rdm-pcts">
            {familles.map((f) => (
              <div key={f._id} className="rdm-pct">
                <span>{f.nom}</span>
                <input type="number" min="0" max="100" step="0.5" value={pcts[f._id] ?? ""}
                  onChange={(e) => setPcts((p) => ({ ...p, [f._id]: e.target.value }))} placeholder="0" />
                <span>%</span>
              </div>
            ))}
            <div className={`rdm-total ${Math.abs(total - 100) < 0.001 ? "ok" : "ko"}`}>Total : {Math.round(total * 100) / 100} % (doit faire 100 %)</div>
          </div>
        )}
        {err && <div className="rdm-err">{err}</div>}
        <div className="rdm-actions">
          <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Annuler</button>
          <button type="button" className="btn-modern btn-modern-primary" onClick={save} disabled={saving}>
            {saving ? "Enregistrement…" : "Enregistrer"}
          </button>
        </div>
      </div>
      <style>{`
        .rdm-back { position: fixed; inset: 0; background: rgba(0,0,0,.5); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 16px; }
        .rdm { background: var(--surface); border-radius: 12px; padding: 20px; width: 100%; max-width: 520px; max-height: 90vh; overflow-y: auto; }
        .rdm-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px; }
        .rdm-head h3 { font-size: 16px; font-weight: 700; margin: 0; }
        .rdm-head button { background: none; border: none; font-size: 18px; cursor: pointer; color: var(--gray-500); }
        .rdm-intro { font-size: 12.5px; color: var(--gray-600); margin: 0 0 12px; }
        .rdm-mode { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--gray-200); border-radius: 8px; margin-bottom: 8px; cursor: pointer; }
        .rdm-mode.on { border-color: var(--primary); background: var(--primary-light); }
        .rdm-mode span { display: flex; flex-direction: column; font-size: 13px; }
        .rdm-mode small { color: var(--gray-500); font-size: 11.5px; }
        .rdm-pcts { margin: 8px 0; }
        .rdm-pct { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; font-size: 13px; }
        .rdm-pct span:first-child { flex: 1; }
        .rdm-pct input { width: 90px; padding: 6px 8px; border: 1px solid var(--gray-300); border-radius: 6px; background: var(--surface); color: inherit; }
        .rdm-total { font-size: 12.5px; font-weight: 700; text-align: right; }
        .rdm-total.ok { color: var(--success); } .rdm-total.ko { color: var(--danger); }
        .rdm-err { color: var(--danger); background: var(--danger-light); border-radius: 6px; padding: 8px; font-size: 13px; margin-top: 8px; }
        .rdm-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
      `}</style>
    </div>
  );
};

export default RepartitionDepensesModal;
