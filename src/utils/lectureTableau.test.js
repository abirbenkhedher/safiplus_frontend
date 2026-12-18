import { describe, it, expect } from "vitest";
import { regrouperLignes, cellules, lignesArticles } from "./lectureTableau";
import { devinerColonnes, construireLignes, totalLignes } from "./importLignes";

// Mot placé à la main : x0, largeur, ligne (y)
const mot = (texte, x0, y, larg = texte.length * 6) => ({ texte, x0, x1: x0 + larg, y0: y, y1: y + 10 });

describe("lecture d'un PDF / d'une photo (§3.3)", () => {
  // Facture fournisseur type : en-tête, 3 articles (exemple 770 DT), totaux
  const mots = [
    mot("Grossiste", 10, 5), mot("SA", 70, 5),
    mot("Désignation", 10, 40), mot("Qté", 200, 40), mot("PU", 260, 40), mot("Montant", 330, 40),
    mot("Silicone", 10, 60), mot("A15", 64, 61), mot("50", 200, 60), mot("3,000", 260, 60), mot("150,000", 330, 60),
    mot("Glass", 10, 80), mot("A16", 46, 79), mot("100", 200, 80), mot("1,200", 260, 80), mot("120,000", 330, 80),
    mot("Chargeur", 10, 100), mot("45W", 64, 100), mot("20", 200, 100), mot("25,000", 260, 100), mot("500,000", 330, 100), mot("DT", 380, 100),
    mot("Total", 200, 130), mot("HT", 236, 130), mot("770,000", 330, 130),
    mot("Timbre", 200, 150), mot("1,000", 330, 150),
  ];

  it("mots → lignes (même hauteur, dans l'ordre) → cellules (grand espace = colonne)", () => {
    const lignes = regrouperLignes([...mots].reverse());
    expect(lignes.length).toBe(7);
    expect(cellules(lignes[2])).toEqual(["Silicone A15", "50", "3,000", "150,000"]);
  });

  it("seules les lignes d'articles sont gardées (pas l'en-tête, ni les totaux, ni l'unité DT)", () => {
    const rows = lignesArticles(regrouperLignes(mots).map(cellules));
    expect(rows).toEqual([
      ["Silicone A15", "50", "3,000", "150,000"],
      ["Glass A16", "100", "1,200", "120,000"],
      ["Chargeur 45W", "20", "25,000", "500,000"],
    ]);
    const { roles } = devinerColonnes(rows);
    expect(roles).toEqual(["designation", "quantite", "prix", "montant"]);
    const lignes = construireLignes(rows, roles, []);
    expect(totalLignes(lignes)).toBe(770);
    expect(lignes.every((l) => !l.ecartLigne)).toBe(true);
  });

  it("référence en tête de ligne : colonne référence ajoutée (vide si absente)", () => {
    const rows = lignesArticles([["SIL-A15", "Silicone A15", "50", "3,000"], ["Glass A16", "100", "1,200"], ["6191234567897", "Chargeur", "20", "25"]]);
    expect(rows).toEqual([["SIL-A15", "Silicone A15", "50", "3,000"], ["", "Glass A16", "100", "1,200"], ["6191234567897", "Chargeur", "20", "25"]]);
  });

  it("libellé contenant « totale » gardé ; ligne « Net à payer » écartée", () => {
    const rows = lignesArticles([["Protection totale", "2", "10"], ["Net à payer", "771,000", "1"]]);
    expect(rows).toEqual([["Protection totale", "2", "10"]]);
  });
});
