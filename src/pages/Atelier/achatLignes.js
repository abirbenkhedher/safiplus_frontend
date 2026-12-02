// ✅ Factures d'achat : ligne laissée vide (ni article ni désignation) → ignorée à l'enregistrement
export const ligneAchatVide = (l) => !l.stock && !String(l.designation || "").trim();
