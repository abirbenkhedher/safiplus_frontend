// ✅ Prime sur bénéfice : montants par personne en millimes (même règle que le serveur)
export const toM = (v) => Math.round((Number(v) || 0) * 1000);

const partager = (totM, nb) => {
  const part = Math.floor(totM / nb);
  let reste = totM - part * nb;
  return Array.from({ length: nb }, () => part + (reste-- > 0 ? 1 : 0));
};

// unite_chacun / unite_partage : montant fixe × unités éligibles (réparations, appareils vendus)
export const calculerPrimes = ({ mode, taux, montant, benefice, nb, unites = 0 }) => {
  if (!nb) return [];
  if (mode === "fixe") return Array(nb).fill(toM(montant));
  if (mode === "unite_chacun" || mode === "unite_partage") {
    const totM = toM(montant) * (Number(unites) || 0);
    return mode === "unite_chacun" ? Array(nb).fill(totM) : partager(totM, nb);
  }
  const baseM = Math.round((toM(benefice) * (Number(taux) || 0)) / 100);
  if (mode === "pct_chacun") return Array(nb).fill(baseM);
  return partager(baseM, nb);
};
