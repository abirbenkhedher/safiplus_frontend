import { describe, it, expect } from "vitest";
import { lireTableau, lireNombre, devinerColonnes, construireLignes, totalLignes, aUnEntete } from "./importLignes";

// ✅ §3.2 / §3.4 : exemples du cahier
const articles = [
  { _id: "s15", designation: "Silicone Samsung A15", reference: "SIL-A15", code: "" },
  { _id: "g16", designation: "Glass A16", reference: "GLA-A16", code: "" },
  { _id: "c45", designation: "Chargeur 45W", reference: "CH-045", code: "6191234567897" },
  { _id: "x1", designation: "Coque Silicone Noire", reference: "COQ-1", code: "" },
  { _id: "x2", designation: "Coque Silicone Rouge", reference: "COQ-2", code: "" },
];

describe("import de lignes (§3.2 / §3.4)", () => {
  it("nombres : virgule, point, milliers", () => {
    expect(lireNombre("3,000")).toBe(3);
    expect(lireNombre("1,200")).toBe(1.2);
    expect(lireNombre("1.200,50")).toBe(1200.5);
    expect(lireNombre("1 200,5")).toBe(1200.5);
    expect(lireNombre("150 DT")).toBe(150);
    expect(lireNombre("abc")).toBeNull();
  });

  it("copier-coller Excel : « Silicone A15 | 50 | 3,000 » et « Glass A16 | 100 | 1,200 » → 2 lignes, 270 DT", () => {
    const rows = lireTableau("Silicone A15\t50\t3,000\nGlass A16\t100\t1,200\n");
    const { entete, roles } = devinerColonnes(rows);
    expect(entete).toBe(false);
    expect(roles).toEqual(["designation", "quantite", "prix"]);
    const lignes = construireLignes(rows, roles, articles);
    expect(lignes.map((l) => [l.quantite, l.prix])).toEqual([[50, 3], [100, 1.2]]);
    expect(totalLignes(lignes)).toBe(270);
    expect(lignes[0].statut).toBe("ok");
    expect(lignes[0].candidats[0]._id).toBe("s15");
  });

  it("XLSX aux colonnes inversées, avec en-tête : correspondance par les noms", () => {
    const rows = [["Qté", "PU TTC", "Désignation"], ["50", "3,000", "Silicone A15"], ["100", "1,200", "Glass A16"]];
    expect(aUnEntete(rows)).toBe(true);
    const { roles } = devinerColonnes(rows);
    expect(roles).toEqual(["quantite", "prix", "designation"]);
    expect(totalLignes(construireLignes(rows.slice(1), roles, articles))).toBe(270);
  });

  it("§3.4 : quantité + montant → prix unitaire calculé (exemple 770 DT)", () => {
    const rows = lireTableau("Silicone A15\t50\t150,000\nGlass A16\t100\t120,000\nChargeur 45W\t20\t500,000");
    const roles = ["designation", "quantite", "montant"];
    const lignes = construireLignes(rows, roles, articles);
    expect(lignes.map((l) => l.prix)).toEqual([3, 1.2, 25]);
    expect(totalLignes(lignes)).toBe(770);
  });

  it("référence ou code-barres exact : reconnu directement", () => {
    const l = construireLignes([["6191234567897", "20", "25"]], ["reference", "quantite", "prix"], articles)[0];
    expect(l.statut).toBe("ok");
    expect(l.candidats[0]._id).toBe("c45");
  });

  it("ambigu : deux coques silicone → aucun choix arbitraire", () => {
    const l = construireLignes([["Coque silicone", "5", "2"]], ["designation", "quantite", "prix"], articles)[0];
    expect(l.statut).toBe("ambigu");
    expect(l.candidats.length).toBe(2);
  });

  it("inconnu et erreurs : quantité nulle, prix manquant", () => {
    const [a, b, c] = construireLignes([["Produit X", "2", "4"], ["Glass A16", "0", "1"], ["Glass A16", "3", ""]], ["designation", "quantite", "prix"], articles);
    expect(a.statut).toBe("inconnu");
    expect(b.erreur).toMatch(/Quantité/);
    expect(c.erreur).toMatch(/Prix/);
  });

  it("écart de ligne : quantité × prix ≠ montant", () => {
    const l = construireLignes([["Glass A16", "100", "1,200", "125"]], ["designation", "quantite", "prix", "montant"], articles)[0];
    expect(l.ecartLigne).toBe(-5);
  });
});
