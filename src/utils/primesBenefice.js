// ✅ Prime sur bénéfice : montants par personne en millimes (même règle que le serveur)
export const toM = (v) => Math.round((Number(v) || 0) * 1000);

export const calculerPrimes = ({ mode, taux, montant, benefice, nb }) => {
  if (!nb) return [];
  if (mode === "fixe") return Array(nb).fill(toM(montant));
  const baseM = Math.round((toM(benefice) * (Number(taux) || 0)) / 100);
  if (mode === "pct_chacun") return Array(nb).fill(baseM);
  const part = Math.floor(baseM / nb);
  let reste = baseM - part * nb;
  return Array.from({ length: nb }, () => part + (reste-- > 0 ? 1 : 0));
};
