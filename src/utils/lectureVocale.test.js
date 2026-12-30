import { describe, it, expect } from "vitest";
import { langueDuTexte, decouper, choisirVoix } from "./lectureVocale";

describe("lecture vocale", () => {
  it("langue d'après le texte", () => {
    expect(langueDuTexte("Écran cassé")).toBe("fr");
    expect(langueDuTexte("الشاشة مكسورة Samsung")).toBe("ar");
    expect(langueDuTexte("")).toBe("fr");
  });
  it("découpe sans perdre de mots ni dépasser la limite", () => {
    expect(decouper("Écran cassé. Ne charge plus !\nBatterie")).toEqual(["Écran cassé.", "Ne charge plus !", "Batterie"]);
    const long = "mot ".repeat(200).trim();
    const m = decouper(long);
    expect(m.every((x) => x.length <= 180)).toBe(true);
    expect(m.join(" ")).toBe(long);
    expect(decouper("x".repeat(400)).join("")).toBe("x".repeat(400));
    expect(decouper("  ")).toEqual([]);
  });
  it("voix : fr-FR d'abord, sinon la même langue, sinon aucune", () => {
    const v = [{ lang: "en-US" }, { lang: "fr-CA" }, { lang: "fr_FR" }, { lang: "ar-SA" }];
    expect(choisirVoix(v, "fr").lang).toBe("fr_FR");
    expect(choisirVoix(v, "ar").lang).toBe("ar-SA");
    expect(choisirVoix([{ lang: "en-US" }], "ar")).toBe(null);
  });
});
