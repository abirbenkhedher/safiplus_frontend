import { describe, it, expect } from "vitest";
import { rechercheTolerante, distance } from "./rechercheTolerante";

// ✅ 2026-12-23 : recherche qui tolère les fautes (même code que le serveur)
const L = ["Écran iPhone 11 OLED", "Écran iPhone 12", "Batterie Samsung A52", "Kitman Bluetooth", "Coque iPhone 11 silicone", "Afficheur Huawei Y9"].map((d) => ({ d }));
const noms = (q) => rechercheTolerante(L, q, (a) => ({ texte: a.d }), (a) => a.d).resultats.map((a) => a.d);

describe("recherche qui tolère les fautes", () => {
  it("derja et phonétique", () => {
    expect(noms("ecran ayfoun 11")).toEqual(["Écran iPhone 11 OLED"]);
    expect(noms("chacha iphone 12")).toEqual(["Écran iPhone 12"]);
    expect(noms("samsong batri")).toEqual(["Batterie Samsung A52"]);
  });
  it("synonymes", () => {
    expect(noms("ecouteur")).toEqual(["Kitman Bluetooth"]);
    expect(noms("ecran huawei")).toEqual(["Afficheur Huawei Y9"]);
  });
  it("correction affichée avec la forme du catalogue", () => {
    expect(rechercheTolerante(L, "koke ifone", (a) => ({ texte: a.d })).correction).toBe("Coque iPhone");
  });
  it("les nombres ne sont jamais corrigés", () => {
    expect(noms("iphone 13")).toEqual([]);
    expect(noms("11")).toEqual([]);
  });
  it("distance avec transposition", () => {
    expect(distance("samsnug", "samsung")).toBe(1);
  });
});
