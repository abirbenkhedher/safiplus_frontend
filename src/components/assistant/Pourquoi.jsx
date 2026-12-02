import { FaRobot } from "react-icons/fa";
import { useAssistantDisponible, demanderAssistant, texteMessage } from "../../utils/assistant";

// ============================================================
// ✅ Bouton « Pourquoi ? » à côté d'un message d'erreur :
// ouvre l'assistant, qui explique la cause et la solution.
// N'apparaît que si l'assistant est configuré sur le serveur.
// ============================================================
const Pourquoi = ({ message, onClick, style }) => {
  const dispo = useAssistantDisponible();
  const texte = texteMessage(message);
  if (!dispo || !texte.trim()) return null;
  return (
    <button
      type="button"
      className="assistant-pourquoi"
      style={style}
      title="Demander à l'assistant pourquoi ce message s'affiche"
      onClick={(e) => { e.stopPropagation(); onClick?.(); demanderAssistant({ erreur: texte }); }}
    >
      <FaRobot aria-hidden="true" /> Pourquoi ?
      <style>{`
        .assistant-pourquoi {
          display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; white-space: nowrap;
          padding: 3px 10px; margin-left: 8px; border-radius: 999px; cursor: pointer;
          font-size: 12px; font-weight: 600; line-height: 1.4;
          background: var(--surface); color: var(--primary); border: 1px solid currentColor;
        }
        .assistant-pourquoi:hover { background: var(--primary); color: #fff; border-color: var(--primary); }
      `}</style>
    </button>
  );
};

export default Pourquoi;
