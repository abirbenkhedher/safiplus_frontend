import { describe, it, expect, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LignesAchatTable from "./LignesAchatTable";

// ✅ §3.1 Grille d'achat : mode simple / avancé et alerte de variation du prix d'achat
const article = { _id: "a1", designation: "Câble USB-C", reference: "CAB-0001", code: "", quantite: 10, dernierCoutAchat: 4, tauxTVA: 19, unite: "pièce" };
const ligne = { stock: "a1", libre: false, designation: "Câble USB-C", quantite: 60, prixUnitaire: 4.5, prixSaisis: "HT", tauxTVA: 19, remise: 0, remisePct: 0, remiseType: "montant", fraisImputables: 0 };
const rendu = () => renderToStaticMarkup(
  <LignesAchatTable lignes={[ligne]} setLignes={() => {}} articles={[article]} optionsArticles={[{ value: "a1", label: "CAB-0001 · Câble USB-C" }]} base="HT" remise frais />
);
const modeStocke = (m) => { globalThis.localStorage = { getItem: () => m, setItem: () => {} }; };

describe("LignesAchatTable (§3.1)", () => {
  afterEach(() => { delete globalThis.localStorage; });

  it("mode avancé : TVA, PU TTC, PU HT, remise et frais visibles", () => {
    modeStocke("avance");
    const html = rendu();
    for (const t of ["TVA %", "PU TTC", "PU HT", "Remise", "Frais"]) expect(html).toContain(t);
    expect(html).toContain("Mode simple");
  });

  it("mode simple : seulement le prix de la base (HT), sans TVA, remise ni frais inutilisés", () => {
    modeStocke("simple");
    const html = rendu();
    expect(html).toContain("PU HT");
    expect(html).not.toContain("PU TTC");
    expect(html).not.toContain("TVA %");
    expect(html).not.toContain(">Remise<");
    expect(html).not.toContain(">Frais<");
    expect(html).toContain("Mode avancé");
  });

  it("alerte : 4,500 HT contre 4,000 au dernier achat = +12,5 %", () => {
    modeStocke("avance");
    expect(rendu()).toContain("+12,5 % vs dernier achat");
  });
});
