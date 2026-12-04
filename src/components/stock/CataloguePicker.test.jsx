import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CataloguePicker from "./CataloguePicker";

// ✅ §2.3 Listes dépendantes : en choisissant « Accessoires GSM », seules ses catégories sont proposées
const n = (id, nom, parent = null, ancetres = []) => ({ _id: id, nom, parent, ancetres, niveau: ancetres.length + 1, chemin: nom });
const noeuds = [
  n("acc", "Accessoires GSM"),
  n("pro", "Protection", "acc", ["acc"]),
  n("coq", "Coques silicone", "pro", ["acc", "pro"]),
  n("sma", "Smartphones"),
  n("and", "Android", "sma", ["sma"]),
];
const niveaux = ["Famille", "Catégorie", "Sous-catégorie", "Gamme"];
const rendu = (value) => renderToStaticMarkup(<CataloguePicker noeuds={noeuds} niveaux={niveaux} value={value} onChange={() => {}} />);

describe("CataloguePicker : listes en cascade", () => {
  it("rien de choisi : seulement les familles", () => {
    const html = rendu("");
    expect(html).toContain("Accessoires GSM");
    expect(html).toContain("Smartphones");
    expect(html).not.toContain("Protection");
    expect((html.match(/<select/g) || []).length).toBe(1);
  });
  it("famille Accessoires GSM : ses catégories seulement, sous-catégorie facultative", () => {
    const html = rendu("acc");
    expect(html).toContain("Protection");
    expect(html).not.toContain("Android");
    expect(html).toContain("Catégorie (facultatif)");
    expect((html.match(/<select/g) || []).length).toBe(2);
  });
  it("catégorie Protection : la liste des sous-catégories apparaît", () => {
    const html = rendu("pro");
    expect(html).toContain("Coques silicone");
    expect((html.match(/<select/g) || []).length).toBe(3);
  });
});
