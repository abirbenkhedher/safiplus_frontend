import { useEffect, useRef, useState } from "react";
import { FaMicrophone, FaStop } from "react-icons/fa";

// ============================================================
// ✅ DICTÉE VOCALE (2026-12-24) : on parle, le texte s'écrit dans le champ.
//   Reconnaissance vocale du navigateur (Chrome, Edge, Chrome Android) : gratuite,
//   sans clé ni quota ; il faut internet (le son est transcrit par Google / Microsoft).
//   Navigateur sans dictée (Firefox…) : le bouton n'apparaît pas.
//   Langue au choix : français ou arabe (Tunisie), retenue sur ce poste.
//   Mots dits : « virgule », « point final », « point d'interrogation », « à la ligne ».
// ============================================================
import { Reconnaissance, LANGUES, CLE_LANGUE, langueInitiale, ponctuer, ajouterDicte } from "../../utils/dictee";

const MESSAGES = {
  "not-allowed": "Microphone refusé : autorisez le micro pour ce site (icône du cadenas dans la barre d'adresse).",
  "service-not-allowed": "Microphone refusé : autorisez le micro pour ce site (icône du cadenas dans la barre d'adresse).",
  "audio-capture": "Aucun microphone trouvé sur ce poste.",
  network: "La dictée a besoin d'internet.",
  "no-speech": "Rien entendu : parlez après avoir appuyé sur le micro.",
  "language-not-supported": "Cette langue n'est pas disponible dans ce navigateur.",
};

/**
 * Bouton micro à poser à côté d'un champ texte.
 * @param {string} valeur texte actuel du champ
 * @param {Function} onChange (nouveauTexte) => void
 */
const DicteeBouton = ({ valeur = "", onChange, disabled = false, size = 36, style }) => {
  const [actif, setActif] = useState(false);
  const [langue, setLangue] = useState(langueInitiale);
  const [erreur, setErreur] = useState("");
  const reco = useRef(null);
  const base = useRef("");
  const finals = useRef("");
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => () => { try { reco.current?.abort(); } catch { /* déjà arrêtée */ } }, []);

  if (!Reconnaissance) return null;

  const arreter = () => { try { reco.current?.stop(); } catch { /* déjà arrêtée */ } };

  const demarrer = () => {
    setErreur("");
    const r = new Reconnaissance();
    r.lang = langue;
    r.continuous = true;
    r.interimResults = true;
    base.current = valeur || "";
    finals.current = "";
    const fr = langue.startsWith("fr");
    r.onresult = (e) => {
      let provisoire = "";
      for (let i = e.resultIndex; i < e.results.length; i += 1) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finals.current = `${finals.current} ${t}`;
        else provisoire += ` ${t}`;
      }
      const dit = `${finals.current} ${provisoire}`;
      onChangeRef.current?.(ajouterDicte(base.current, fr ? ponctuer(dit) : dit));
    };
    r.onerror = (e) => { if (e.error !== "aborted") setErreur(MESSAGES[e.error] || `Dictée impossible (${e.error}).`); };
    r.onend = () => {
      setActif(false);
      // Texte définitif seulement (les mots encore « provisoires » sont retirés)
      const dit = finals.current;
      onChangeRef.current?.(ajouterDicte(base.current, fr ? ponctuer(dit) : dit));
    };
    reco.current = r;
    try { r.start(); setActif(true); } catch (err) { setErreur(`Dictée impossible (${err.message}).`); }
  };

  const changerLangue = () => {
    const i = LANGUES.findIndex((l) => l.code === langue);
    const suivante = LANGUES[(i + 1) % LANGUES.length].code;
    setLangue(suivante);
    try { localStorage.setItem(CLE_LANGUE, suivante); } catch { /* stockage indisponible */ }
  };
  const L = LANGUES.find((l) => l.code === langue) || LANGUES[0];

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-end", gap: 2, flexShrink: 0, ...style }}>
      <span style={{ display: "inline-flex", gap: 4 }}>
        <button type="button" disabled={disabled} onClick={actif ? arreter : demarrer}
          className={actif ? "dictee-actif" : undefined}
          title={actif ? "Arrêter la dictée" : `Dicter (${L.nom}) : parlez, le texte s'écrit`}
          aria-label={actif ? "Arrêter la dictée" : "Dicter"}
          style={{
            width: size, height: size, borderRadius: 8, border: "none", cursor: disabled ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: actif ? "var(--danger)" : "var(--primary-light)", color: actif ? "#fff" : "var(--primary)",
            animation: actif ? "dictee-pulse 1.2s ease-in-out infinite" : "none",
          }}>
          {actif ? <FaStop size={12} /> : <FaMicrophone size={14} />}
        </button>
        {!actif && (
          <button type="button" onClick={changerLangue} disabled={disabled} title={`Langue de la dictée : ${L.nom} (cliquer pour changer)`}
            style={{ height: size, minWidth: 26, borderRadius: 8, border: "1px solid var(--gray-200)", background: "var(--surface)", color: "var(--gray-600)", fontSize: 11, fontWeight: 700, cursor: "pointer", padding: "0 4px" }}>
            {L.court}
          </button>
        )}
      </span>
      {actif && <span style={{ fontSize: 11, color: "var(--danger)", whiteSpace: "nowrap" }}>● J'écoute…</span>}
      {erreur && !actif && <span role="alert" style={{ fontSize: 11, color: "var(--danger)", maxWidth: 220, textAlign: "right" }}>{erreur}</span>}
      <style>{"@keyframes dictee-pulse{0%,100%{box-shadow:0 0 0 0 rgba(239,68,68,.5)}50%{box-shadow:0 0 0 6px rgba(239,68,68,0)}}"}</style>
    </span>
  );
};

export default DicteeBouton;
