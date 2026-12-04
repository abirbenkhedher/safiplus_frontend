import { useMemo } from "react";
import SearchSelect from "../reparations/SearchSelect";

// ============================================================
// ✅ §2.3 Choix d'un niveau du catalogue
//   - LISTES EN CASCADE (conforme au cahier) : Famille → Catégorie → Sous-catégorie…
//     en choisissant « Accessoires GSM », seules ses catégories sont proposées ;
//     les niveaux suivants peuvent rester vides.
//   - Raccourci : recherche sur le chemin complet (« coque silicone »).
//   Vide = non classé.
// ============================================================
const CataloguePicker = ({ noeuds = [], niveaux = [], value, onChange, recherche = true, placeholder = "Rechercher : coque silicone, chargeur type c…" }) => {
  const actifs = useMemo(() => noeuds.filter((n) => n.isActive !== false || String(n._id) === String(value || "")), [noeuds, value]);
  const parId = useMemo(() => new Map(actifs.map((n) => [String(n._id), n])), [actifs]);
  const enfants = useMemo(() => {
    const m = new Map();
    actifs.forEach((n) => {
      const k = String(n.parent || "racine");
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(n);
    });
    m.forEach((l) => l.sort((a, b) => a.nom.localeCompare(b.nom, "fr")));
    return m;
  }, [actifs]);
  // Chemin sélectionné : racine → … → nœud choisi
  const chemin = useMemo(() => {
    const n = parId.get(String(value || ""));
    return n ? [...(n.ancetres || []).map(String), String(n._id)] : [];
  }, [parId, value]);

  // Une liste par niveau : la suivante n'apparaît que si le niveau au-dessus est choisi et a des sous-niveaux
  const listes = [];
  for (let i = 0; i < 4; i++) {
    const parent = i === 0 ? "racine" : chemin[i - 1];
    if (i > 0 && !parent) break;
    const options = enfants.get(parent) || [];
    if (!options.length) break;
    listes.push({ i, options, choisi: chemin[i] || "", parent: i === 0 ? "" : parent });
  }
  const options = useMemo(() => actifs.map((n) => ({ value: n._id, label: n.chemin })), [actifs]);

  return (
    <div>
      <div className="d-flex flex-wrap gap-2">
        {listes.map(({ i, options: opts, choisi, parent }) => (
          <div key={i} style={{ flex: "1 1 160px", minWidth: 0 }}>
            <div className="at-muted" style={{ fontSize: 11.5, marginBottom: 2 }}>{niveaux[i] || `Niveau ${i + 1}`}{i > 0 ? " (facultatif)" : ""}</div>
            <select className="form-control-modern" value={choisi}
              // Vider un niveau = remonter au niveau au-dessus
              onChange={(e) => onChange(e.target.value || parent || "")}>
              <option value="">{i === 0 ? "— Non classé —" : "— Aucune —"}</option>
              {opts.map((n) => <option key={n._id} value={n._id}>{n.nom}</option>)}
            </select>
          </div>
        ))}
      </div>
      {recherche && options.length > 8 && (
        <div className="mt-2">
          <SearchSelect options={options} value="" onChange={(v) => { if (v) onChange(v); }} placeholder={placeholder} />
        </div>
      )}
    </div>
  );
};

export default CataloguePicker;
