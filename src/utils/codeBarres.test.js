import { describe, it, expect } from "vitest";
import { BitArray, Code128Reader, EAN13Reader } from "@zxing/library";
import { modulesEan13, modulesCode128, cleEan13, estEan13, svgCodeBarre } from "./codeBarres";

// ✅ Les codes dessinés sont relus par le même lecteur que la caméra (zxing) :
//    si un motif est faux, la lecture échoue.
const ligne = (modules) => {
  const bits = `${"0".repeat(20)}${modules}${"0".repeat(20)}`;
  const row = new BitArray(bits.length);
  for (let i = 0; i < bits.length; i++) if (bits[i] === "1") row.set(i);
  return row;
};

describe("codes-barres dessinés (§2.2 lot 3)", () => {
  it("clé EAN-13", () => {
    expect(cleEan13("619123456789")).toBe("7"); // le code « 6191234567890 » du cahier est fictif (clé fausse)
    expect(estEan13("6191234567897")).toBe(true);
    expect(estEan13("6191234567890")).toBe(false);
  });

  it.each(["6191234567897", "2000000000015", "4006381333931", "0012345678905"])("EAN-13 %s relu par zxing", (code) => {
    const r = new EAN13Reader().decodeRow(0, ligne(modulesEan13(code)), new Map());
    expect(r.getText()).toBe(code);
  });

  it.each(["CH-045", "CAB-0001", "abc xyz 123", "AFF-IP11", "~!@#$%^&*()_+{}|:<>?", "A"])("Code 128 « %s » relu par zxing", (code) => {
    const r = new Code128Reader().decodeRow(0, ligne(modulesCode128(code)), new Map());
    expect(r.getText()).toBe(code);
  });

  it("SVG : EAN-13 ou Code 128 selon le code ; null si impossible", () => {
    expect(svgCodeBarre("2000000000015")).toContain("<svg");
    expect(svgCodeBarre("CH-045")).toContain("CH-045");
    expect(svgCodeBarre("")).toBeNull();
    expect(svgCodeBarre("é")).toBeNull();
  });
});
