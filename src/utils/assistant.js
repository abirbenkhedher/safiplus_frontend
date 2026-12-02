import { useSyncExternalStore } from "react";

// ============================================================
// ✅ Lien entre l'application et l'assistant IA (bulle AssistantChat)
//  - assistantDisponible : l'assistant est configuré sur le serveur
//  - demanderAssistant({ question, erreur }) : ouvre la bulle et pose la question
//    (erreur = message affiché à l'écran → bouton « Pourquoi ? »)
// ============================================================
let disponible = false;
const abonnes = new Set();
export const EVENEMENT_ASSISTANT = "assistant:demander";

export const definirAssistantDisponible = (v) => {
  if (disponible === !!v) return;
  disponible = !!v;
  abonnes.forEach((f) => f());
};

const abonner = (f) => { abonnes.add(f); return () => abonnes.delete(f); };
export const useAssistantDisponible = () => useSyncExternalStore(abonner, () => disponible, () => false);

/** Texte d'un message (chaîne, élément React simple, erreur axios…) → chaîne courte. */
export const texteMessage = (m) => {
  if (!m) return "";
  if (typeof m === "string" || typeof m === "number") return String(m);
  if (m?.response?.data?.message) return String(m.response.data.message);
  if (m?.message && typeof m.message === "string") return m.message;
  if (Array.isArray(m)) return m.map(texteMessage).join(" ");
  if (m?.props?.children !== undefined) return texteMessage(m.props.children);
  return "";
};

export const demanderAssistant = ({ question = "", erreur = "" } = {}) => {
  window.dispatchEvent(new CustomEvent(EVENEMENT_ASSISTANT, {
    detail: { question, erreur: texteMessage(erreur).replace(/^(?:\s|⚠️|⚠|❌|✖)+/u, "").trim().slice(0, 400) },
  }));
};
