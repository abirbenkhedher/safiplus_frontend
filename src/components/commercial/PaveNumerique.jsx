import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaBackspace, FaCheck, FaTimes } from "react-icons/fa";

// ============================================================
// ✅ Pavé numérique à l'écran (mode caisse tactile)
// Sur une caisse tactile, le clavier du système recouvre la moitié de l'écran :
// les montants, quantités et remises se saisissent ici, avec de grosses touches.
// Le premier chiffre tapé REMPLACE la valeur affichée (comme sur une caisse).
// Le clavier physique marche aussi (chiffres, virgule, Retour, Entrée, Échap).
// ============================================================
const TOUCHES = ["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"];

const PaveNumerique = ({ label, valeur, decimales = true, onValider, onFermer }) => {
  const [saisie, setSaisie] = useState(String(valeur ?? ""));
  const [remplace, setRemplace] = useState(true);

  const taper = useCallback((t) => {
    setSaisie((s0) => {
      let s = remplace ? "" : s0;
      if (t === "⌫") return remplace ? "" : s0.slice(0, -1);
      if (t === "C") return "";
      if (t === ".") {
        if (!decimales || s.includes(".")) return s0;
        return (s || "0") + ".";
      }
      if (s.includes(".") && s.split(".")[1].length >= 3) return s;
      if (s === "0") s = "";
      return s + t;
    });
    setRemplace(false);
  }, [remplace, decimales]);

  const valider = useCallback(() => {
    const s = saisie.endsWith(".") ? saisie.slice(0, -1) : saisie;
    onValider(s);
  }, [saisie, onValider]);

  useEffect(() => {
    const k = (e) => {
      if (/^[0-9]$/.test(e.key)) taper(e.key);
      else if (e.key === "." || e.key === ",") taper(".");
      else if (e.key === "Backspace") taper("⌫");
      else if (e.key === "Delete") taper("C");
      else if (e.key === "Enter") valider();
      else if (e.key === "Escape") onFermer();
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [taper, valider, onFermer]);

  return createPortal(
    <div className="pave-overlay" role="dialog" aria-modal="true" aria-label={label}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <div className="pave-box">
        <div className="pave-head">
          <span>{label}</span>
          <button type="button" className="pave-fermer" aria-label="Fermer" onClick={onFermer}><FaTimes /></button>
        </div>
        <div className={`pave-ecran${remplace ? " pave-ecran-ancien" : ""}`} aria-live="polite">{saisie === "" ? "—" : saisie}</div>
        <div className="pave-touches">
          {TOUCHES.map((t) => (
            <button key={t} type="button" className="pave-touche" disabled={t === "." && !decimales}
              aria-label={t === "⌫" ? "Effacer le dernier chiffre" : t === "." ? "Virgule" : t} onClick={() => taper(t)}>
              {t === "⌫" ? <FaBackspace /> : t === "." ? "," : t}
            </button>
          ))}
          <button type="button" className="pave-touche pave-effacer" onClick={() => taper("C")}>Effacer</button>
          <button type="button" className="pave-touche pave-ok" onClick={valider}><FaCheck /> Valider</button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

/**
 * Champ numérique : normal (input number) hors mode tactile ;
 * en mode tactile, un appui ouvre le pavé numérique (pas de clavier système).
 */
export const ChampNum = ({ tactile, value, onChange, label, decimales = true, className = "form-control-modern", style, placeholder, min, max, step, id, disabled }) => {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => setOuvert(false), []);
  const valider = useCallback((v) => { setOuvert(false); onChange(v); }, [onChange]);
  if (!tactile) {
    return (
      <input id={id} type="number" className={className} style={style} placeholder={placeholder} aria-label={label} title={label}
        min={min} max={max} step={step ?? (decimales ? "0.001" : "1")} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    );
  }
  return (
    <>
      <input id={id} type="text" readOnly inputMode="none" className={`${className} champ-num-tactile`} style={style} placeholder={placeholder}
        aria-label={label} value={value} disabled={disabled} onClick={() => !disabled && setOuvert(true)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOuvert(true); } }} />
      {ouvert && <PaveNumerique label={label} valeur={value} decimales={decimales} onValider={valider} onFermer={fermer} />}
    </>
  );
};

export default PaveNumerique;
