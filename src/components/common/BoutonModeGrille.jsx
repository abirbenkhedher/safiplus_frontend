// ✅ §3.1 Bascule « Mode simple / Mode avancé » d'une grille de saisie
const BoutonModeGrille = ({ mode, setMode }) => (
  <button type="button" className="at-link" tabIndex={-1} style={{ marginLeft: "auto", fontSize: 13 }}
    title={mode === "avance" ? "Masquer TVA, autre prix, remise et frais (colonnes utilisées toujours visibles)" : "Afficher TVA, HT/TTC, remise et frais"}
    onClick={() => setMode(mode === "avance" ? "simple" : "avance")}>
    {mode === "avance" ? "Mode simple" : "Mode avancé"}
  </button>
);

export default BoutonModeGrille;
