import { useEffect, useRef, useState } from "react";
import apiClient from "../../api/client";

// ============================================================
// ✅ Référence interne (§2.2) : obligatoire et unique.
//    Création : la référence proposée (plus grande référence de la société, toutes
//    boutiques, + 1 ; préfixe du type d'article) est ÉCRITE dans la case, modifiable.
//    Modification : vider le champ garde la référence actuelle.
//    Effacée par l'utilisateur : la case reste VIDE (il tape la sienne) ; laissée vide, le serveur
//    donne la référence suivante à l'enregistrement. Jamais réécrite par-dessus une saisie.
// ============================================================
const ReferenceInput = ({ value, onChange, typeArticle, existante = "", style, className = "form-control-modern" }) => {
  const [apercu, setApercu] = useState("");
  const proposee = useRef(""); // dernière référence écrite automatiquement
  const touche = useRef(false); // l'utilisateur a modifié / effacé la case
  const valeur = useRef(value);
  useEffect(() => { valeur.current = value; }, [value]);
  useEffect(() => {
    if (existante || !typeArticle) return undefined;
    let actif = true;
    apiClient.get("/stock/reference/apercu", { params: { typeArticle } })
      .then((r) => {
        if (!actif) return;
        const ref = r.data?.data?.reference || "";
        setApercu(ref); // toujours affichée en gris (« Automatique : … ») si la case est vide
        const v = valeur.current;
        // Écrite dans la case seulement si elle est vide et jamais touchée, ou si elle contient encore
        // la proposition automatique (type d'article changé) — jamais par-dessus une saisie ou un effacement
        const ecrire = (!v && !touche.current) || (v && v === proposee.current);
        if (ref && ecrire) { proposee.current = ref; onChange(ref); }
      })
      .catch(() => {});
    return () => { actif = false; };
  }, [typeArticle, existante]); // eslint-disable-line react-hooks/exhaustive-deps
  const placeholder = existante
    ? existante
    : typeArticle ? `Automatique : ${apercu || "…"}` : "Automatique (choisissez le type)";
  return (
    <input className={className} style={{ fontWeight: !existante && value && value === apercu ? 700 : undefined, ...style }}
      value={value} placeholder={placeholder}
      title="Proposée : plus grande référence de la société (toutes boutiques) + 1. Modifiable ; laissée vide, la suivante est donnée à l'enregistrement."
      onChange={(e) => { touche.current = true; onChange(e.target.value.toUpperCase()); }} />
  );
};

export default ReferenceInput;
