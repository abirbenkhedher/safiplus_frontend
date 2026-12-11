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
  it("cache les nouveautés lues (Compris) et celles d'un module absent", () => {
    const liste = [
      { id: "a", module: "atelier" }, { id: "b" }, { id: "c", module: "commerce" },
    ];
    expect(nouveautesAMontrer([], () => true, liste).map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(nouveautesAMontrer(["b"], () => true, liste).map((n) => n.id)).toEqual(["a", "c"]);
    expect(nouveautesAMontrer([], (m) => m !== "atelier", liste).map((n) => n.id)).toEqual(["b", "c"]);
    expect(nouveautesAMontrer(["a", "b", "c"], () => true, liste)).toEqual([]);
  });
});
