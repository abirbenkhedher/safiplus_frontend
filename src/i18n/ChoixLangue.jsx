// ✅ Choix de la langue : Français · عربي · English
import { LANGUES, LANGUE } from "./langue.js";
import { choisirLangue } from "./compte.js";

const NOMS = { fr: "FR", ar: "عربي", en: "EN" };

export default function ChoixLangue({ flottant = false, className = "" }) {
  return (
    <div className={`choix-langue${flottant ? " choix-langue-flottant" : ""} ${className}`.trim()} role="group" aria-label="Langue · اللغة · Language">
      {LANGUES.map((l) => (
        <button
          key={l.code}
          type="button"
          lang={l.code}
          dir={l.dir}
          title={l.nom}
          aria-pressed={l.code === LANGUE}
          className={l.code === LANGUE ? "actif" : ""}
          onClick={() => choisirLangue(l.code)}
        >
          {NOMS[l.code]}
        </button>
      ))}
    </div>
  );
}
