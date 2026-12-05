import { describe, it, expect } from "vitest";
import { calculerPrimes } from "./primesBenefice";

describe("calculerPrimes", () => {
  it("10 % pour chacun", () => {
    expect(calculerPrimes({ mode: "pct_chacun", taux: 10, benefice: 1000, nb: 2 })).toEqual([100000, 100000]);
  });
  it("10 % partagé : total exact, reste d'arrondi sur les premiers", () => {
    const m = calculerPrimes({ mode: "pct_partage", taux: 10, benefice: 1000.001, nb: 3 });
    expect(m.reduce((a, b) => a + b, 0)).toBe(100000);
    expect(m).toEqual([33334, 33333, 33333]);
  });
  it("montant fixe pour chacun", () => {
    expect(calculerPrimes({ mode: "fixe", montant: "100", benefice: 2000, nb: 3 })).toEqual([100000, 100000, 100000]);
  });
  it("aucun bénéficiaire", () => {
    expect(calculerPrimes({ mode: "fixe", montant: 5, benefice: 1, nb: 0 })).toEqual([]);
  });
});
