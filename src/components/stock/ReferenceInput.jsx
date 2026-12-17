import { useEffect, useRef, useState } from "react";
import apiClient from "../../api/client";

// ============================================================
// ✅ Référence interne (§2.2) : obligatoire et unique.
//    Création : la référence proposée (plus grande référence de la société, toutes
//    boutiques, + 1 ; préfixe du type d'article) est ÉCRITE dans la case, modifiable.
//    Modification : vider le champ garde la référence actuelle.
// ============================================================
const ReferenceInput = ({ value, onChange, typeArticle, existante = "", style, className = "form-control-modern" }) => {
  const [apercu, setApercu] = useState("");
  const proposee = useRef(""); // dernière référence écrite automatiquement
  const vide = !value;
  useEffect(() => {
    if (existante || !typeArticle) return undefined;
    // Saisie à la main : on ne remplace jamais ce que l'utilisateur a tapé
    if (value && value !== proposee.current) return undefined;
    let actif = true;
    apiClient.get("/stock/reference/apercu", { params: { typeArticle } })
      .then((r) => {
        if (!actif) return;
        const ref = r.data?.data?.reference || "";
        setApercu(ref);
        if (ref) { proposee.current = ref; onChange(ref); }
      })
      .catch(() => {});
    return () => { actif = false; };
  }, [typeArticle, existante, vide]); // eslint-disable-line react-hooks/exhaustive-deps
  const placeholder = existante
    ? existante
    : typeArticle ? `Automatique : ${apercu || "…"}` : "Automatique (choisissez le type)";
  return (
    <input className={className} style={{ fontWeight: !existante && value && value === apercu ? 700 : undefined, ...style }}
      value={value} placeholder={placeholder}
      title="Proposée : plus grande référence de la société (toutes boutiques) + 1. Modifiable."
      onChange={(e) => onChange(e.target.value.toUpperCase())} />
  );
};

export default ReferenceInput;
