import { useEffect, useRef, useState } from "react";
import { FaStop, FaVolumeUp } from "react-icons/fa";
import { lectureDisponible, langueDuTexte, decouper, choisirVoix } from "../../utils/lectureVocale";

// ============================================================
// ✅ « Écouter » : lit un texte à voix haute avec la voix du téléphone / de l'ordinateur.
// Un appui lance, un autre arrête. Masqué si le navigateur ne sait pas lire à voix haute.
// ============================================================
const EcouterBouton = ({ texte }) => {
  const [lecture, setLecture] = useState(false);
  const [erreur, setErreur] = useState(false);
  const session = useRef(0); // une lecture arrêtée ne doit plus changer l'affichage
  const enCours = useRef([]); // garde les morceaux en mémoire (sinon Chrome peut oublier la fin)

  useEffect(() => {
    if (!lectureDisponible()) return undefined;
    window.speechSynthesis.getVoices(); // lance le chargement des voix
    const couper = () => window.speechSynthesis.cancel();
    window.addEventListener("pagehide", couper);
    return () => { session.current += 1; window.removeEventListener("pagehide", couper); couper(); };
  }, []);

  const morceaux = decouper(texte);
  if (!lectureDisponible() || !morceaux.length) return null;

  const basculer = () => {
    const synthese = window.speechSynthesis;
    const n = ++session.current;
    synthese.cancel();
    setErreur(false);
    if (lecture) { setLecture(false); return; }

    const langue = langueDuTexte(texte);
    const voix = choisirVoix(synthese.getVoices(), langue);
    const finir = (echec) => {
      if (session.current !== n) return;
      session.current += 1;
      setLecture(false);
      if (echec) { synthese.cancel(); setErreur(true); }
    };
    enCours.current = morceaux.map((m, i) => {
      const u = new window.SpeechSynthesisUtterance(m);
      u.lang = voix?.lang || (langue === "ar" ? "ar" : "fr-FR");
      if (voix) u.voice = voix;
      u.rate = 0.95;
      u.onerror = () => finir(true);
      if (i === morceaux.length - 1) u.onend = () => finir(false);
      return u;
    });
    setLecture(true);
    enCours.current.forEach((u) => synthese.speak(u));
  };

  return (
    <div style={{ marginTop: "10px" }}>
      <button type="button" onClick={basculer} aria-pressed={lecture}
        style={{
          display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px",
          minHeight: "44px", padding: "8px 18px", borderRadius: "12px", border: "none", cursor: "pointer",
          background: lecture ? "#b91c1c" : "#92400e", color: "#fff", fontSize: "14px", fontWeight: 700,
        }}>
        {lecture ? <FaStop size={13} /> : <FaVolumeUp size={16} />}
        <span>{lecture ? "Arrêter la lecture" : "Écouter la description"}</span>
      </button>
      {erreur && (
        <div role="alert" style={{ marginTop: "8px", fontSize: "12.5px", color: "#b91c1c" }}>
          Votre téléphone n'a pas pu lire ce texte à voix haute.
        </div>
      )}
    </div>
  );
};

export default EcouterBouton;
