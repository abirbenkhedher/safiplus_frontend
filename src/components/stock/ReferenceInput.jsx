import { useEffect, useState } from "react";
import apiClient from "../../api/client";

// ============================================================
// ✅ Référence interne (§2.2) : obligatoire et unique, AUTOMATIQUE si laissée vide.
//    Création : l'aperçu montre la référence qui sera donnée (préfixe du type + numéro).
//    Modification : vider le champ garde la référence actuelle.
// ============================================================
const ReferenceInput = ({ value, onChange, typeArticle, existante = "", style, className = "form-control-modern" }) => {
  const [apercu, setApercu] = useState("");
  useEffect(() => {
    if (existante || !typeArticle) return undefined;
    let actif = true;
    apiClient.get("/stock/reference/apercu", { params: { typeArticle } })
      .then((r) => { if (actif) setApercu(r.data?.data?.reference || ""); })
      .catch(() => {});
    return () => { actif = false; };
  }, [typeArticle, existante]);
  const placeholder = existante
    ? existante
    : typeArticle ? `Automatique : ${apercu || "…"}` : "Automatique (choisissez le type)";
  return (
    <input className={className} style={style} value={value} placeholder={placeholder}
      onChange={(e) => onChange(e.target.value.toUpperCase())} />
  );
};

export default ReferenceInput;
