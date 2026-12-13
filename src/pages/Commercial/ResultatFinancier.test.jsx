import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { VueResultat } from "./ResultatFinancier";

// ✅ Exemple du cahier (Partie II §7) : Atelier 15 000 / Commerce 20 000, communes 2 800
const col = (ca, marge, dep, com, primes) => {
  const net = marge - dep - com;
  return {
    ca, ca_ttc: null, couts_directs: ca - marge, marge_brute: marge, taux_marge: Math.round((marge / ca) * 1000) / 10,
    depenses_affectees: dep, resultat_avant_communes: marge - dep, charges_communes: com,
    benefice_net: net, primes_commissions: primes, benefice_final: net - primes, taux_rentabilite: Math.round(((net - primes) / ca) * 1000) / 10,
  };
};
const reparti = {
  regle: { mode: "ca" },
  atelier: col(15000, 10000, 3000, 1200, 1600),
  commerce: { ...col(20000, 8000, 1500, 1600, 400), ca_ttc: 23800, lignes_sans_cout: 0 },
  global: { ...col(35000, 18000, 4500, 2800, 2000), charges_communes_non_reparties: 0 },
  communes: { mois: [] },
};
const nonReparti = {
  regle: { mode: "aucune" },
  atelier: col(15000, 10000, 3000, 0, 1600),
  commerce: { ...col(20000, 8000, 1500, 0, 400), lignes_sans_cout: 0 },
  global: { ...col(35000, 18000, 4500, 2800, 2000), charges_communes_non_reparties: 2800 },
  communes: { mois: [{ mois: "2026-12", mode: "aucune", part_atelier: null, total: 2800, atelier: 0, commerce: 0 }] },
};
const TOUTES = [["atelier", "Atelier"], ["commerce", "Commerce"], ["global", "Global"]];
const rendu = (r, colonnes = TOUTES, vue = "tout") => renderToStaticMarkup(
  <MemoryRouter><VueResultat r={r} colonnes={colonnes} vue={vue} /></MemoryRouter>,
);
const sansEspaces = (s) => s.replace(/[\s\u202F\u00A0]/gu, "");

describe("Résultat par activité", () => {
  it("tableau comparé avec répartition : bénéfices finaux 4 200 / 4 500 / 8 700", () => {
    const html = sansEspaces(rendu(reparti));
    expect(html).toContain("4200,000TND");
    expect(html).toContain("4500,000TND");
    expect(html).toContain("8700,000TND");
    expect(html).toContain("1600,000TND"); // charges communes Commerce
    expect(html).not.toContain("nesontpasréparties");
  });
  it("sans répartition : résultats 5 400 / 6 100, global 8 700, avertissement", () => {
    const html = sansEspaces(rendu(nonReparti));
    expect(html).toContain("5400,000TND");
    expect(html).toContain("6100,000TND");
    expect(html).toContain("8700,000TND");
    expect(html).toContain("nesontpasréparties");
    expect(html).toContain("Sansrépartition");
  });
  it("montants du Commerce cliquables (opérations), pas ceux de l'Atelier", () => {
    const html = rendu(reparti, [["atelier", "Atelier"]], "atelier");
    expect(html).not.toContain("rf-lien\">15");
    const htmlC = rendu(reparti, [["commerce", "Commerce"]], "commerce");
    expect((htmlC.match(/class="rf-lien"/g) || []).length).toBeGreaterThanOrEqual(4);
  });
  it("société sans Commerce : une seule colonne, pas de Global", () => {
    const html = rendu(reparti, [["atelier", "Atelier"]], "atelier");
    expect(html).not.toContain(">Global<");
    expect(html).not.toContain(">Commerce<");
  });
});
