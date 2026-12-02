import { describe, it, expect } from "vitest";
import { ticketESCPOS, ticketHTML } from "./imprimanteTicket";

const T = {
  nom: "GSM Express", entete: ["Avenue Habib Bourguiba, Tunis", "Tél 22 123 456"],
  numero: "TK-2026-0001", date: "02/12/2026 10:00:00", client: "",
  lignes: [{ designation: "Écouteurs Bluetooth très longue désignation pour tester la coupure", detail: "2 × 79,000", total: "158,000" }],
  totaux: [["Total HT", "132,773"], ["TVA", "25,227"]], total: "158,000",
  reglements: [["Espèces", "160,000"], ["Rendu", "2,000"]], reste: "", pied: "Merci de votre visite !",
};
// Lignes de texte imprimées (hors octets de commande ESC/GS)
const lignesTexte = (u8) => {
  const s = []; let cur = [];
  for (let i = 0; i < u8.length; i++) {
    const x = u8[i];
    if (x === 0x1b || x === 0x1d) { // commandes : ESC @ (2), ESC t n / ESC a n / ESC E n / GS ! n / ESC d n (3), ESC p (5), GS V (4)
      const c = u8[i + 1];
      i += x === 0x1b && c === 0x40 ? 1 : x === 0x1b && c === 0x70 ? 4 : x === 0x1d && c === 0x56 ? 3 : 2;
      continue;
    }
    if (x === 0x0a) { s.push(String.fromCharCode(...cur)); cur = []; } else cur.push(x);
  }
  return s;
};

describe("ticket ESC/POS (RawBT)", () => {
  it.each([[80, 48], [58, 32]])("papier %i mm : aucune ligne ne dépasse %i caractères", (largeur, n) => {
    const l = lignesTexte(ticketESCPOS(T, largeur));
    expect(l.length).toBeGreaterThan(10);
    l.forEach((x) => expect(x.length).toBeLessThanOrEqual(n));
    expect(l.some((x) => x.includes("TOTAL TTC") && x.endsWith("158,000") && x.length === n)).toBe(true);
  });
  it("accents en CP1252 (é = 0xE9), pas de « ? »", () => {
    const u8 = ticketESCPOS(T, 80);
    expect([...u8]).toContain(0xe9);
    expect(lignesTexte(u8).join("")).not.toContain("?");
  });
  it("initialise, coupe le papier, tiroir seulement si demandé", () => {
    const sans = [...ticketESCPOS(T, 80)];
    const avec = [...ticketESCPOS(T, 80, { tiroir: true })];
    expect(sans.slice(0, 2)).toEqual([0x1b, 0x40]);
    expect(sans.join(",")).toContain([0x1d, 0x56, 0x42].join(","));
    expect(sans.join(",")).not.toContain([0x1b, 0x70, 0].join(","));
    expect(avec.join(",")).toContain([0x1b, 0x70, 0, 25, 250].join(","));
  });
});

describe("ticket HTML", () => {
  it("adapte la largeur du papier", () => {
    expect(ticketHTML(T, 58)).toContain("size: 58mm auto");
    expect(ticketHTML(T, 80)).toContain("size: 80mm auto");
    expect(ticketHTML(T, 80)).not.toContain("window.print");
    expect(ticketHTML(T, 80, { autoPrint: true })).toContain("window.print");
  });
});
