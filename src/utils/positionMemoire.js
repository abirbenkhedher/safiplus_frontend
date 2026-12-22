import { useEffect, useRef } from "react";
import { lireMemoire, ecrireMemoire } from "./filtresMemoire";

// ============================================================
// ✅ Cahier V1.9 §19 — Position au retour
//   Une liste retient la position de défilement de la page ; quand on y revient
//   (après une fiche, un compte, une autre page), elle s'y replace dès que ses lignes
//   sont chargées. Mêmes règles d'effacement que les filtres (F5, déconnexion).
//   Défilement fait pendant qu'une fenêtre (modal) est ouverte : ignoré.
// ============================================================
export const usePositionRetour = (cle, pret) => {
  const faite = useRef(false);
  useEffect(() => {
    if (!cle) return undefined;
    let y = null;
    const noter = () => { if (!document.body.classList.contains("modal-open")) y = window.scrollY; };
    window.addEventListener("scroll", noter, { passive: true });
    return () => {
      window.removeEventListener("scroll", noter);
      if (y !== null) ecrireMemoire(`pos:${cle}`, y); // valeur du dernier défilement (pas lue au démontage)
    };
  }, [cle]);
  useEffect(() => {
    if (!cle || !pret || faite.current) return;
    faite.current = true;
    const y = Number(lireMemoire(`pos:${cle}`)) || 0;
    if (y > 0) requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
  }, [cle, pret]);
};

/** Écran tactile (téléphone, tablette) : pas de double-clic → bouton visible. */
export const estTactile = () => typeof window !== "undefined" && !!window.matchMedia?.("(hover: none), (pointer: coarse)").matches;
export const estEtroit = () => typeof window !== "undefined" && window.innerWidth <= 768;
