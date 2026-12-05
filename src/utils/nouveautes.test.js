import { describe, it, expect } from "vitest";
import { NOUVEAUTES, nouveautesAMontrer } from "./nouveautes";
import { TUTORIELS } from "./tutoriels";

describe("nouveautés", () => {
  it("identifiants uniques et valides (comme le serveur)", () => {
    const ids = NOUVEAUTES.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^[a-z0-9-]{1,60}$/));
  });
  it("chaque nouveauté a son explication, un exemple et où la trouver ; la vidéo existe", () => {
    for (const n of NOUVEAUTES) {
      expect(n.titre && n.aQuoiCa && n.exemple && n.ou).toBeTruthy();
      if (n.video) expect(TUTORIELS.some((t) => t.id === n.video)).toBe(true);
    }
  });
  it("cache les nouveautés lues et celles d'un module absent", () => {
    const liste = nouveautesAMontrer(["prime-benefice-cloture"], (m) => m !== "atelier");
    expect(liste.some((n) => n.id === "prime-benefice-cloture")).toBe(false);
    expect(liste.every((n) => !n.module)).toBe(true);
    expect(nouveautesAMontrer([]).length).toBe(NOUVEAUTES.length);
  });
});
