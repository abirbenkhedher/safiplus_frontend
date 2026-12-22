import { FaEye } from "react-icons/fa";
import { estTactile } from "../../utils/positionMemoire";

// ============================================================
// ✅ Cahier V1.9 §19 — Sur téléphone / tablette, pas de double-clic :
//   bouton visible pour ouvrir la ligne (document, historique). Rien sur ordinateur.
// ============================================================
const BoutonOuvrir = ({ onClick, titre = "Consulter" }) => (estTactile() && onClick ? (
  <button type="button" className="at-icon-btn" style={{ marginRight: 6 }} title={titre} aria-label={titre} onClick={(e) => { e.stopPropagation(); onClick(); }}>
    <FaEye size={12} />
  </button>
) : null);

export default BoutonOuvrir;
