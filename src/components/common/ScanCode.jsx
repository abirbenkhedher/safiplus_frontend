import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FaCamera, FaTimes } from "react-icons/fa";
import "../../styles/scan.css";

// ============================================================
// ✅ Scan d'un code-barres / QR code par la CAMÉRA (téléphone, tablette, webcam)
// La douchette USB et la saisie au clavier passent par le champ texte lui-même :
// ce bouton ajoute la troisième voie. Partout où l'on saisit ou cherche un code
// produit, on a donc TOUJOURS : écrire, douchette, ou caméra.
// - BarcodeDetector natif quand le navigateur l'a (Chrome Android, macOS)
// - sinon ZXing (chargé seulement au premier scan : pas de poids sur l'appli)
// La caméra exige HTTPS (ou localhost).
// ============================================================
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93", "codabar", "itf", "qr_code", "data_matrix"];

const bip = () => {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 1200; g.gain.value = 0.08;
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.12);
    o.onended = () => ctx.close();
  } catch { /* pas de son : sans importance */ }
};

const ScannerCamera = ({ onCode, onClose }) => {
  const videoRef = useRef(null);
  const [erreur, setErreur] = useState("");
  const fini = useRef(false);

  useEffect(() => {
    let stream = null;
    let timer = null;
    let zxingControls = null;
    let annule = false;

    const trouve = (texte) => {
      const code = String(texte || "").trim();
      if (!code || fini.current) return;
      fini.current = true;
      bip();
      try { navigator.vibrate?.(80); } catch { /* ignoré */ }
      onCode(code);
    };

    const demarrer = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErreur("Caméra indisponible : ouvrez l'application en HTTPS, ou saisissez le code au clavier.");
        return;
      }
      try {
        let natif = null;
        if ("BarcodeDetector" in window) {
          try {
            const supportes = await window.BarcodeDetector.getSupportedFormats();
            const formats = FORMATS.filter((f) => supportes.includes(f));
            if (formats.length) natif = new window.BarcodeDetector({ formats });
          } catch { natif = null; }
        }

        if (natif) {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
          if (annule) return;
          const v = videoRef.current;
          v.srcObject = stream;
          await v.play();
          const boucle = async () => {
            if (annule || fini.current) return;
            try {
              const res = await natif.detect(v);
              if (res?.[0]?.rawValue) { trouve(res[0].rawValue); return; }
            } catch { /* image pas prête */ }
            timer = setTimeout(boucle, 150);
          };
          boucle();
        } else {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          if (annule) return;
          const lecteur = new BrowserMultiFormatReader();
          zxingControls = await lecteur.decodeFromConstraints(
            { video: { facingMode: { ideal: "environment" } }, audio: false },
            videoRef.current,
            (resultat) => { if (resultat) trouve(resultat.getText()); },
          );
          if (annule) zxingControls.stop();
        }
      } catch (e) {
        const refus = e?.name === "NotAllowedError" || e?.name === "SecurityError";
        setErreur(refus
          ? "Accès à la caméra refusé. Autorisez la caméra dans le navigateur, ou saisissez le code au clavier."
          : "Impossible d'ouvrir la caméra. Saisissez le code au clavier ou utilisez la douchette.");
      }
    };
    demarrer();

    return () => {
      annule = true;
      clearTimeout(timer);
      try { zxingControls?.stop(); } catch { /* ignoré */ }
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);

  // Échap ferme
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [onClose]);

  return createPortal(
    <div className="scan-overlay" role="dialog" aria-modal="true" aria-label="Scanner un code-barres" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="scan-box">
        <div className="scan-head">
          <b><FaCamera /> Scanner un code</b>
          <button type="button" className="scan-close" aria-label="Fermer" onClick={onClose}><FaTimes /></button>
        </div>
        {erreur ? (
          <div className="at-alert at-alert-warning m-3" role="status"><span>{erreur}</span></div>
        ) : (
          <div className="scan-video">
            <video ref={videoRef} muted playsInline />
            <div className="scan-cadre" />
          </div>
        )}
        <div className="scan-pied at-muted">Placez le code-barres dans le cadre, il est lu automatiquement.</div>
      </div>
    </div>,
    document.body,
  );
};

/**
 * Bouton caméra à poser à côté d'un champ de code / de recherche.
 * onScan(code) reçoit le texte lu.
 */
export const ScanButton = ({ onScan, disabled, title = "Scanner avec la caméra", className = "", tabIndex }) => {
  const [ouvert, setOuvert] = useState(false);
  const recu = useRef(onScan);
  useEffect(() => { recu.current = onScan; }, [onScan]);
  const onCode = useCallback((code) => { setOuvert(false); recu.current?.(code); }, []);
  const fermer = useCallback(() => setOuvert(false), []);
  return (
    <>
      <button type="button" className={`btn-modern btn-modern-outline scan-btn ${className}`} title={title} aria-label={title}
        tabIndex={tabIndex} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => setOuvert(true)}>
        <FaCamera />
      </button>
      {ouvert && <ScannerCamera onCode={onCode} onClose={fermer} />}
    </>
  );
};

/**
 * Champ « code / code-barres » : on écrit, on scanne à la douchette, ou à la caméra.
 */
/** `onGenerer` (facultatif) : bouton « Générer » quand le champ est vide (code-barres interne, §2.2). */
export const CodeInput = ({ value, onChange, placeholder = "Écrire ou scanner le code", upper = true, inputProps = {}, disabled, onGenerer }) => {
  const norm = (v) => (upper ? String(v).toUpperCase() : String(v));
  const [genere, setGenere] = useState(false);
  return (
    <div className="scan-group">
      <input className="form-control-modern" value={value} disabled={disabled} placeholder={placeholder}
        onChange={(e) => onChange(norm(e.target.value))}
        // Douchette : le « Entrée » final ne doit pas valider le formulaire
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        {...inputProps} />
      <ScanButton disabled={disabled} onScan={(c) => onChange(norm(c))} />
      {onGenerer && !value && (
        <button type="button" className="btn-modern btn-modern-outline btn-sm" disabled={disabled || genere} title="Créer un code-barres interne (EAN-13, unique dans la société)"
          onClick={async () => { setGenere(true); try { const c = await onGenerer(); if (c) onChange(c); } finally { setGenere(false); } }}>
          Générer
        </button>
      )}
    </div>
  );
};

export default ScanButton;
