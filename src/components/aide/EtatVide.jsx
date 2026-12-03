import { useState } from "react";
import { FaPlus, FaPlayCircle } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { TUTORIELS, tutorielsVisibles } from "../../utils/tutoriels";
import VideoModal from "./VideoModal";

// ============================================================
// ✅ Liste vide qui guide : une phrase d'explication, le bouton pour
// créer le premier élément et la vidéo qui montre comment faire.
//  guide = { texte, action: { label, onClick }, video: "id de tutoriels.js" }
// (rendu sous le message « Aucun … » de DataTable / Table)
// ============================================================
const EtatVide = ({ guide }) => {
  const { hasModule, isAdmin } = useAuth();
  const [lecture, setLecture] = useState(null);
  if (!guide) return null;
  const video = guide.video && tutorielsVisibles(hasModule, isAdmin()).find((t) => t.id === guide.video)
    ? TUTORIELS.find((t) => t.id === guide.video) : null;
  return (
    <div className="etat-vide-guide">
      {guide.texte && <p className="etat-vide-texte">{guide.texte}</p>}
      {(guide.action || video) && (
        <div className="etat-vide-actions">
          {guide.action && (
            <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={guide.action.onClick}>
              {guide.action.icon || <FaPlus />} {guide.action.label}
            </button>
          )}
          {video && (
            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setLecture(video)}>
              <FaPlayCircle /> Voir comment ({video.duree})
            </button>
          )}
        </div>
      )}
      <VideoModal tutoriel={lecture} onClose={() => setLecture(null)} />
      <style>{`
        .etat-vide-guide { margin-top: 8px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
        .etat-vide-texte { margin: 0; max-width: 440px; font-size: 13px; color: var(--gray-500); text-align: center; line-height: 1.5; white-space: normal; }
        .etat-vide-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
      `}</style>
    </div>
  );
};

export default EtatVide;
