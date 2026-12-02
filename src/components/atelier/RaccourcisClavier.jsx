import { useEffect, useState } from "react";
import { FaKeyboard } from "react-icons/fa";
import { Card } from "./ui";
import { SCOPES, raccourcisDe, toucheDe, libelleTouche, erreurTouche } from "../../utils/raccourcis";

// ============================================================
// ✅ Paramètres > Raccourcis clavier (par boutique)
// value    : params.raccourcis ({ document: {...}, comptoir: {...} })
// onChange : (raccourcis) => void
// « Changer » puis appuyer sur la touche voulue (Échap = annuler).
// ============================================================
const Kbd = ({ children, muted }) => (
  <kbd className={`rc-kbd ${muted ? "rc-kbd-muted" : ""}`}>{children}</kbd>
);

const RaccourcisClavier = ({ value, onChange, disabled }) => {
  const [ecoute, setEcoute] = useState(null); // { scope, action }
  const [erreur, setErreur] = useState(null);

  const setTouche = (scope, action, touche) => {
    const actuel = raccourcisDe({ raccourcis: value }, scope);
    onChange({ ...(value || {}), [scope]: { ...actuel, [action]: touche } });
  };

  // Capture de la prochaine touche
  useEffect(() => {
    if (!ecoute) return undefined;
    const onKey = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape" && !e.ctrlKey && !e.altKey) { setEcoute(null); return; }
      const t = toucheDe(e);
      if (!t) return; // touche de modification seule : attendre la suite
      const err = erreurTouche(t);
      if (err) { setErreur(err); return; }
      setErreur(null);
      setTouche(ecoute.scope, ecoute.action, t);
      setEcoute(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [ecoute]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="col-12">
        <p className="at-hint" style={{ fontStyle: "normal", margin: 0 }}>
          Travail au clavier, sans souris. Les touches valent pour tous les postes de cette boutique.
          Cliquez sur « Changer » puis appuyez sur la touche voulue (Échap pour annuler).
          F5, F11 et F12 sont réservées au navigateur.
        </p>
      </div>
      {Object.entries(SCOPES).filter(([, s]) => s.actif).map(([scope, s]) => {
        const touches = raccourcisDe({ raccourcis: value }, scope);
        const compte = {};
        Object.values(touches).forEach((t) => { if (t) compte[t] = (compte[t] || 0) + 1; });
        return (
          <div className="col-12" key={scope}>
            <Card title={s.titre} icon={<FaKeyboard />}>
              <div className="rc-liste">
                {s.actions.map(([action, defaut, libelle]) => {
                  const t = touches[action];
                  const enEcoute = ecoute?.scope === scope && ecoute?.action === action;
                  const doublon = t && compte[t] > 1;
                  return (
                    <div key={action} className={`rc-ligne ${enEcoute ? "rc-ecoute" : ""}`}>
                      <div className="rc-libelle">
                        {libelle}
                        {doublon && <span className="rc-alerte">Touche utilisée deux fois</span>}
                      </div>
                      <div className="rc-touche">
                        {enEcoute ? <span className="rc-attente">Appuyez sur une touche…</span>
                          : t ? <Kbd>{libelleTouche(t)}</Kbd> : <Kbd muted>Désactivé</Kbd>}
                      </div>
                      {!disabled && (
                        <div className="rc-actions">
                          <button type="button" className="btn-modern btn-modern-outline btn-sm"
                            onClick={() => { setErreur(null); setEcoute(enEcoute ? null : { scope, action }); }}>
                            {enEcoute ? "Annuler" : "Changer"}
                          </button>
                          {t !== defaut && (
                            <button type="button" className="at-link" title={`Remettre ${libelleTouche(defaut)}`}
                              onClick={() => setTouche(scope, action, defaut)}>Par défaut ({libelleTouche(defaut)})</button>
                          )}
                          {t && <button type="button" className="at-link" onClick={() => setTouche(scope, action, "")}>Désactiver</button>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {erreur && <div className="rc-erreur">⚠️ {erreur}</div>}
              {scope === "document" && (
                <div className="at-hint" style={{ fontStyle: "normal", marginTop: 10 }}>
                  Dans les lignes : <Kbd>Tab</Kbd> champ suivant · <Kbd>Maj + Tab</Kbd> champ précédent ·
                  {" "}<Kbd>Entrée</Kbd> choisit l'article, puis passe à la ligne suivante (créée si besoin).
                </div>
              )}
            </Card>
          </div>
        );
      })}
      <style>{`
        .rc-liste { display: flex; flex-direction: column; }
        .rc-ligne { display: grid; grid-template-columns: 1fr auto auto; gap: 12px; align-items: center; padding: 9px 4px; border-bottom: 1px solid var(--gray-100); }
        .rc-ligne:last-child { border-bottom: none; }
        .rc-ecoute { background: var(--primary-light, rgba(67,97,238,.08)); border-radius: 8px; }
        .rc-libelle { font-size: 13.5px; color: var(--gray-800); }
        .rc-alerte { margin-left: 8px; font-size: 11px; font-weight: 700; color: var(--danger, #dc2626); }
        .rc-touche { min-width: 120px; text-align: right; }
        .rc-actions { display: flex; gap: 10px; align-items: center; justify-content: flex-end; min-width: 220px; }
        .rc-kbd { display: inline-block; min-width: 34px; padding: 3px 9px; border-radius: 6px; font: 600 12.5px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
          background: var(--gray-50); color: var(--gray-800); border: 1px solid var(--gray-300); box-shadow: inset 0 -2px 0 var(--gray-200); text-align: center; }
        .rc-kbd-muted { color: var(--gray-400); font-family: inherit; font-weight: 500; }
        .rc-attente { font-size: 12.5px; font-weight: 700; color: var(--primary); }
        .rc-erreur { margin-top: 10px; font-size: 12.5px; color: var(--danger, #dc2626); font-weight: 600; }
        @media (max-width: 640px) {
          .rc-ligne { grid-template-columns: 1fr auto; }
          .rc-actions { grid-column: 1 / -1; justify-content: flex-start; min-width: 0; }
        }
      `}</style>
    </>
  );
};

export default RaccourcisClavier;
