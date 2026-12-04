import { describe, it, expect } from "vitest";
import { scoreRecherche, estExact } from "./recherche";

// ✅ §2.2 : « CH-045 », le code scanné ou « chargeur 45W » retrouvent le même article
const art = { code: "6191234567890", reference: "CH-045", texte: "CH-045 · Chargeur 45W (stock 3)" };

describe("recherche d'articles (§2.2)", () => {
  it("référence ou code-barres exact : en tête", () => {
    expect(scoreRecherche(art, "CH-045")).toBe(3);
    expect(scoreRecherche(art, "ch045")).toBe(3);
    expect(scoreRecherche(art, "6191234567890")).toBe(3);
  });
  it("tous les mots, dans n'importe quel ordre, sans accents ni casse", () => {
    expect(scoreRecherche(art, "chargeur 45W")).toBe(2);
    expect(scoreRecherche(art, "45w CHARGEUR")).toBe(2);
    expect(scoreRecherche({ texte: "Câble USB-C" }, "cable usb")).toBe(2);
  });
  it("espaces et tirets ignorés en second choix", () => {
    expect(scoreRecherche(art, "chargeur 45 W")).toBe(2); // « 45 » et « w » sont tous deux présents
    expect(scoreRecherche({ texte: "Câble USB-C" }, "usbc")).toBe(1);
  });
  it("non trouvé", () => {
    expect(scoreRecherche(art, "coque")).toBe(0);
  });
  it("exact : code ou référence seulement", () => {
    expect(estExact(art, " ch-045 ")).toBe(true);
    expect(estExact(art, "chargeur")).toBe(false);
  });
});
