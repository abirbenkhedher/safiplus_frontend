import { useEffect, useState } from "react";
import { getAnnuaire } from "../api/users";

// ✅ Collaborateurs actifs de la société (commercial d'une vente, bénéficiaires…)
export const useCollaborateurs = () => {
  const [liste, setListe] = useState([]);
  useEffect(() => {
    let vivant = true;
    getAnnuaire()
      .then((r) => { if (vivant) setListe((r.data || []).filter((u) => u.isActive !== false)); })
      .catch(() => {});
    return () => { vivant = false; };
  }, []);
  return liste;
};
export const nomCollaborateur = (u) => (u ? [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username : "");
