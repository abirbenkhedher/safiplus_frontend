import { FaPlay } from "react-icons/fa";
import { posterSrc } from "../../utils/tutoriels";

// ✅ Carte d'une vidéo d'aide : aperçu + durée + titre
const VignetteVideo = ({ tutoriel, onOuvrir, compacte = false }) => (
  <button type="button" className={`vignette-video ${compacte ? "compacte" : ""}`} onClick={() => onOuvrir(tutoriel)}
    aria-label={`Lire la vidéo : ${tutoriel.titre}`}>
    <span className="vignette-video-image">
      <img src={posterSrc(tutoriel)} alt="" loading="lazy" />
      <span className="vignette-video-play"><FaPlay /></span>
      {tutoriel.duree && <span className="vignette-video-duree">{tutoriel.duree}</span>}
    </span>
    <span className="vignette-video-texte">
      <span className="vignette-video-titre">{tutoriel.titre}</span>
      {!compacte && tutoriel.resume && <span className="vignette-video-resume">{tutoriel.resume}</span>}
    </span>
    <style>{`
      .vignette-video {
        display: flex; flex-direction: column; gap: 8px; width: 100%; padding: 0; text-align: left;
        background: var(--surface); border: 1px solid var(--gray-200); border-radius: 12px; overflow: hidden;
        cursor: pointer; transition: transform 150ms ease, box-shadow 150ms ease, border-color 150ms ease;
      }
      .vignette-video:hover { transform: translateY(-2px); box-shadow: 0 8px 22px rgba(0,0,0,0.08); border-color: var(--primary); }
      .vignette-video:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
      .vignette-video-image { position: relative; display: block; aspect-ratio: 16 / 9; background: #0f172a; }
      .vignette-video-image img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .vignette-video-play {
        position: absolute; left: 10px; bottom: 10px; width: 40px; height: 40px; border-radius: 50%;
        display: flex; align-items: center; justify-content: center; padding-left: 3px;
        background: rgba(255,255,255,0.92); color: #0f172a; font-size: 16px; box-shadow: 0 4px 14px rgba(0,0,0,0.35);
        transition: transform 150ms ease;
      }
      .vignette-video:hover .vignette-video-play { transform: scale(1.08); }
      .vignette-video-duree {
        position: absolute; right: 8px; bottom: 8px; padding: 1px 6px; border-radius: 5px;
        background: rgba(0,0,0,0.75); color: #fff; font-size: 11.5px; font-weight: 600;
      }
      .vignette-video-texte { display: flex; flex-direction: column; gap: 2px; padding: 0 12px 12px; }
      .vignette-video-titre { font-weight: 600; font-size: 14px; color: var(--gray-800); }
      .vignette-video-resume { font-size: 12.5px; color: var(--gray-500); }
      .vignette-video.compacte { flex-direction: row; align-items: center; gap: 10px; padding: 6px; border-radius: 10px; }
      .vignette-video.compacte .vignette-video-image { width: 96px; flex-shrink: 0; border-radius: 7px; overflow: hidden; }
      .vignette-video.compacte .vignette-video-play { inset: 0; margin: auto; width: 26px; height: 26px; font-size: 9px; padding-left: 2px; }
      .vignette-video.compacte .vignette-video-duree { right: 4px; bottom: 4px; font-size: 10px; padding: 0 4px; }
      .vignette-video.compacte .vignette-video-texte { padding: 0; }
      .vignette-video.compacte .vignette-video-titre { font-size: 13px; }
      @media (prefers-reduced-motion: reduce) { .vignette-video, .vignette-video-play { transition: none; } }
    `}</style>
  </button>
);

export default VignetteVideo;
