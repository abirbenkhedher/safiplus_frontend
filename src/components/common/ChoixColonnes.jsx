import { useEffect, useRef, useState } from "react";
import { FaColumns, FaLock } from "react-icons/fa";

// ============================================================
// ✅ Bouton « Colonnes » : cocher / décocher les colonnes affichées d'un tableau.
//    colonnes : [{ cle, label, fixe }] — fixe = toujours affichée (identifiant, actions).
//    masquees : clés masquées ; onChange(nouvellesMasquees).
// ============================================================
const ChoixColonnes = ({ colonnes, masquees, onChange }) => {
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!ouvert) return undefined;
    const fermer = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); };
    const echap = (e) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", fermer);
    document.addEventListener("touchstart", fermer);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", fermer);
      document.removeEventListener("touchstart", fermer);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);

  const set = new Set(masquees);
  const nbMasquees = colonnes.filter((c) => !c.fixe && set.has(c.cle)).length;
  const visiblesLibres = colonnes.filter((c) => !c.fixe && !set.has(c.cle)).length;
  const basculer = (c) => {
    if (c.fixe) return;
    if (set.has(c.cle)) set.delete(c.cle);
    else {
      // Au moins une colonne (hors colonnes fixes) reste affichée
      if (visiblesLibres <= 1 && !colonnes.some((x) => x.fixe)) return;
      set.add(c.cle);
    }
    onChange([...set]);
  };

  return (
    <div className="choix-colonnes" ref={ref}>
      <button type="button" className={`choix-colonnes-btn ${nbMasquees ? "actif" : ""}`} onClick={() => setOuvert((o) => !o)}
        title="Choisir les colonnes affichées" aria-expanded={ouvert}>
        <FaColumns size={12} /> Colonnes{nbMasquees ? <span className="choix-colonnes-nb">{colonnes.length - nbMasquees}/{colonnes.length}</span> : null}
      </button>
      {ouvert && (
        <div className="choix-colonnes-menu" role="dialog" aria-label="Colonnes affichées">
          <div className="choix-colonnes-titre">Colonnes affichées</div>
          <div className="choix-colonnes-liste">
            {colonnes.map((c) => (
              <label key={c.cle} className={`choix-colonnes-ligne ${c.fixe ? "fixe" : ""}`} title={c.fixe ? "Toujours affichée" : ""}>
                <input type="checkbox" checked={c.fixe || !set.has(c.cle)} disabled={c.fixe} onChange={() => basculer(c)} />
                <span>{c.label}</span>
                {c.fixe && <FaLock size={9} className="choix-colonnes-cadenas" />}
              </label>
            ))}
          </div>
          <div className="choix-colonnes-actions">
            <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={!nbMasquees} onClick={() => onChange([])}
              title="Revenir à l'affichage d'origine (toutes les colonnes)">
              Tout afficher (réinitialiser)
            </button>
            <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={() => setOuvert(false)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChoixColonnes;
