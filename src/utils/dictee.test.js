import { describe, it, expect } from "vitest";
import { ponctuer, ajouterDicte } from "./dictee";

describe("dictée vocale", () => {
  it("ponctuation dite à voix haute", () => {
    expect(ponctuer("écran cassé virgule tactile ne marche pas point final")).toBe("écran cassé, tactile ne marche pas.");
    expect(ponctuer("client prévenu à la ligne attend la pièce")).toBe("client prévenu\nattend la pièce");
    expect(ponctuer("réparable point d'interrogation")).toBe("réparable ?");
  });
  it("ajout après le texte existant", () => {
    expect(ajouterDicte("", "écran cassé")).toBe("Écran cassé");
    expect(ajouterDicte("Écran cassé,", "tactile mort")).toBe("Écran cassé, tactile mort");
    expect(ajouterDicte("Écran cassé.", "pièce commandée")).toBe("Écran cassé. Pièce commandée");
    expect(ajouterDicte("Note", "  ")).toBe("Note");
  });
});
