import { useState } from "react";
import { FaPlayCircle } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { THEMES, tutorielsVisibles } from "../../utils/tutoriels";
import VignetteVideo from "../../components/aide/VignetteVideo";
import VideoModal from "../../components/aide/VideoModal";
import { Page, PageHeader } from "../../components/atelier/ui";

// ============================================================
// ✅ Page « Aide & vidéos » : toutes les vidéos, par thème
// (seulement celles des modules souscrits).
// ============================================================
const Aide = () => {
  const { hasModule, isAdmin } = useAuth();
  const [lecture, setLecture] = useState(null);
  const liste = tutorielsVisibles(hasModule, isAdmin());

  return (
    <Page>
      <PageHeader icon={<FaPlayCircle />} title="Aide & vidéos"
        subtitle="Des vidéos courtes pour apprendre chaque geste. Sur chaque page, « Vidéos d'aide » dans le menu de votre nom propose celles qui la concernent." />

      {THEMES.map((theme) => {
        const videos = liste.filter((t) => t.theme === theme.id);
        if (!videos.length) return null;
        return (
          <section key={theme.id} className="mb-4" aria-labelledby={`aide-${theme.id}`}>
            <h2 id={`aide-${theme.id}`} style={{ fontSize: 16, fontWeight: 700, margin: "0 0 12px", color: "var(--gray-800)" }}>{theme.titre}</h2>
            <div className="row g-3">
              {videos.map((t) => (
                <div key={t.id} className="col-12 col-sm-6 col-lg-4 col-xxl-3">
                  <VignetteVideo tutoriel={t} onOuvrir={setLecture} />
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {!liste.length && <div className="card-modern" style={{ padding: 20 }}>Aucune vidéo disponible pour le moment.</div>}

      <VideoModal tutoriel={lecture} onClose={() => setLecture(null)} />
    </Page>
  );
};

export default Aide;
