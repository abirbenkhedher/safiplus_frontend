import { Modal } from "react-bootstrap";
import { videoSrc, posterSrc } from "../../utils/tutoriels";

// ============================================================
// ✅ Lecteur de vidéo d'aide (fenêtre). La vidéo n'est téléchargée
// qu'à l'ouverture ; nginx la sert par morceaux (lecture immédiate).
// ============================================================
const VideoModal = ({ tutoriel, onClose }) => (
  <Modal show={!!tutoriel} onHide={onClose} centered size="xl" dialogClassName="video-aide-modal"
    style={{ zIndex: 10010 }} backdropClassName="video-aide-backdrop">
    {tutoriel && (
      <>
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: 17 }}>{tutoriel.titre}</Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: 0, background: "#000" }}>
          <video
            key={tutoriel.id}
            src={videoSrc(tutoriel)}
            poster={posterSrc(tutoriel)}
            controls
            autoPlay
            playsInline
            preload="metadata"
            controlsList="nodownload"
            style={{ width: "100%", display: "block", aspectRatio: "16 / 9", background: "#000" }}
          >
            Votre navigateur ne peut pas lire cette vidéo.
          </video>
        </Modal.Body>
        {tutoriel.resume && (
          <Modal.Footer style={{ justifyContent: "flex-start", fontSize: 13.5, color: "var(--gray-600)" }}>
            {tutoriel.resume}
          </Modal.Footer>
        )}
      </>
    )}
  </Modal>
);

export default VideoModal;
