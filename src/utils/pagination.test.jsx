import { describe, it, expect, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { usePagination } from "./pagination";
import { viderFiltresMemoire, ecrireMemoire } from "./filtresMemoire";

// ✅ Cahier V1.9 §19 : page et lignes par page gardées au retour sur la liste
const lignes = (n) => Array.from({ length: n }, (_, i) => ({ _id: i }));
const Sonde = ({ l, cle }) => {
  const pg = usePagination(l, 20, cle);
  return <i>{`${pg.page}|${pg.parPage}|${pg.visibles[0]?._id ?? "-"}|${pg.nbPages}`}</i>;
};
const rendu = (l, cle) => renderToStaticMarkup(<Sonde l={l} cle={cle} />).replace(/<\/?i>/g, "");

describe("usePagination avec clé (§19)", () => {
  beforeEach(() => viderFiltresMemoire());

  it("reprend la page et les lignes par page gardées", () => {
    ecrireMemoire("page:liste", 2);
    ecrireMemoire("parpage:liste", 50);
    expect(rendu(lignes(100), "liste")).toBe("2|50|50|2");
  });
  it("page gardée trop grande pour une liste plus courte : dernière page", () => {
    ecrireMemoire("page:liste", 9);
    expect(rendu(lignes(30), "liste")).toBe("2|20|20|2");
  });
  it("sans clé : première page, 20 lignes", () => {
    ecrireMemoire("page:liste", 3);
    expect(rendu(lignes(100), null)).toBe("1|20|0|5");
  });
  it("« Tous » gardé", () => {
    ecrireMemoire("parpage:liste", "all");
    expect(rendu(lignes(100), "liste")).toBe("1|all|0|1");
  });
});
