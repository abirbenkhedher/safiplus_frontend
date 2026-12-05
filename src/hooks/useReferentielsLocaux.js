import { useCallback, useMemo, useState } from "react";

const idOf = (x) => (x && typeof x === "object" ? x._id : x) || "";

/**
 * ✅ Référentiels d'un formulaire + marques / modèles créés ou modifiés sur place
 * (création rapide sans quitter le formulaire). Les ajouts locaux priment sur la
 * liste reçue du parent, qui peut être rechargée plus tard (onChange).
 */
export const useReferentielsLocaux = (referentiels, onChange) => {
  const [locaux, setLocaux] = useState({ marques: [], modeles: [] });

  const refs = useMemo(() => {
    const fusion = (cle) => {
      const map = new Map((referentiels[cle] || []).map((x) => [String(x._id), x]));
      locaux[cle].forEach((x) => map.set(String(x._id), { ...map.get(String(x._id)), ...x }));
      return [...map.values()].sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr"));
    };
    return { ...referentiels, marques: fusion("marques"), modeles: fusion("modeles") };
  }, [referentiels, locaux]);

  /** cle : "marques" | "modeles" ; item : réponse de l'API (objet / marque peuplés ou non) */
  const maj = useCallback((cle, item) => {
    if (!item?._id) return;
    const normal = cle === "marques"
      ? { _id: item._id, nom: item.nom, objet: idOf(item.objet), ordre: item.ordre }
      : { _id: item._id, nom: item.nom, marque: idOf(item.marque), ordre: item.ordre };
    setLocaux((l) => ({ ...l, [cle]: [...l[cle].filter((x) => String(x._id) !== String(item._id)), normal] }));
    onChange?.(cle, normal);
  }, [onChange]);

  return [refs, maj];
};
