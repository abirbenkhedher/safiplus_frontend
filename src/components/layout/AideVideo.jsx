import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaChevronRight } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { tutorielsVisibles, tutorielsDeLaPage } from "../../utils/tutoriels";
import VignetteVideo from "../aide/VignetteVideo";
import VideoModal from "../aide/VideoModal";

// ============================================================
// ✅ « Vidéos d'aide » : propose les vidéos de la page affichée, puis « Toutes les vidéos ».
// Ouvert depuis le menu du nom (événement « aide-video-ouvrir ») ; le panneau s'affiche sous ce menu.
// ============================================================
const AideVideo = () => {
  const { hasModule, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const [lecture, setLecture] = useState(null);
  const ref = useRef(null);

  const ici = tutorielsDeLaPage(tutorielsVisibles(hasModule, isAdmin()), pathname);

  useEffect(() => {
    if (!ouvert) return undefined;
    const dehors = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); };
    const echap = (e) => { if (e.key === "Escape") setOuvert(false); };
    document.addEventListener("mousedown", dehors);
    window.addEventListener("keydown", echap);
    return () => { document.removeEventListener("mousedown", dehors); window.removeEventListener("keydown", echap); };
  }, [ouvert]);

  useEffect(() => {
    const ouvrir = () => setOuvert(true);
    window.addEventListener("aide-video-ouvrir", ouvrir);
    return () => window.removeEventListener("aide-video-ouvrir", ouvrir);
  }, []);

  const lire = (t) => { setOuvert(false); setLecture(t); };

  return (
    <div ref={ref}>
      {ouvert && (
        <div className="header-dropdown-menu aide-video-menu">
          <div className="header-dropdown-header"><strong>Vidéos d'aide</strong></div>
          <div className="aide-video-liste">
            {ici.length > 0 ? (
              <>
                <div className="aide-video-sous-titre">Pour cette page</div>
                {ici.map((t) => <VignetteVideo key={t.id} tutoriel={t} onOuvrir={lire} compacte />)}
              </>
            ) : (
              <div className="aide-video-vide">Pas encore de vidéo pour cette page.</div>
            )}
          </div>
          <div className="header-dropdown-list" style={{ borderTop: "1px solid var(--gray-100)" }}>
            <div className="header-dropdown-item" role="button" tabIndex={0}
              onClick={() => { setOuvert(false); navigate("/aide"); }}
              onKeyDown={(e) => { if (e.key === "Enter") { setOuvert(false); navigate("/aide"); } }}>
              <span style={{ flex: 1 }}>Toutes les vidéos</span><FaChevronRight size={11} />
            </div>
          </div>
        </div>
      )}

      <VideoModal tutoriel={lecture} onClose={() => setLecture(null)} />

      <style>{`
        .aide-video-menu { width: 340px; }
        .aide-video-liste { padding: 8px; display: flex; flex-direction: column; gap: 6px; max-height: 60vh; overflow-y: auto; }
        .aide-video-sous-titre { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; color: var(--gray-500); padding: 2px 4px; }
        .aide-video-vide { padding: 10px 6px; font-size: 13px; color: var(--gray-500); }
        @media (max-width: 576px) {
          .aide-video-menu { position: fixed; top: calc(var(--header-height) + 4px); left: 12px; right: 12px; width: auto; }
        }
      `}</style>
    </div>
  );
};

export default AideVideo;
