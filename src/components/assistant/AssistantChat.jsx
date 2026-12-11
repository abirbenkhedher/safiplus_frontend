import { Fragment, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FaCommentDots, FaTimes, FaPaperPlane, FaArrowRight, FaPlayCircle, FaRedo, FaRobot, FaThumbsUp, FaThumbsDown } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { useReparationModal } from "../../context/ReparationModalContext";
import { getEtatAssistant, poserQuestion, donnerAvis, getNouveautesVues, marquerNouveautesVues } from "../../api/assistant";
import { NOUVEAUTES, nouveautesAMontrer } from "../../utils/nouveautes";
import { definirAssistantDisponible, EVENEMENT_ASSISTANT } from "../../utils/assistant";
import { TUTORIELS } from "../../utils/tutoriels";
import VideoModal from "../aide/VideoModal";

// ============================================================
// ✅ Assistant IA : bulle flottante sur toutes les pages.
// - déplaçable (souris / doigt), aimantée au bord gauche ou droit, position mémorisée par utilisateur
// - cachée quand une fenêtre est ouverte (ne couvre plus « Enregistrer ») et en caisse tactile
// - discrète au repos (petite, semi-transparente), normale au survol
// Il explique l'application (base de connaissances côté serveur) et propose
// des boutons « Aller à » et des vidéos. Il n'a accès à aucune donnée.
// Conversation gardée pendant la session du navigateur (par utilisateur).
// ============================================================

// Questions proposées selon la page affichée
const SUGGESTIONS = [
  { p: "/comptoir", q: ["Comment vendre à crédit ?", "Comment faire un retour client ?", "Comment ouvrir la caisse ?"] },
  { p: "/ventes", q: ["Comment faire un devis ?", "Comment transformer un devis en facture ?", "Comment annuler une facture ?"] },
  { p: "/reglements", q: ["Comment encaisser un client ?", "Comment rembourser un client ?"] },
  { p: "/stock", q: ["Comment ajouter un produit ?", "Comment faire une entrée en stock ?", "Comment corriger une quantité ?"] },
  { p: "/clients", q: ["Comment ajouter un client ?", "Comment voir qui me doit de l'argent ?", "Comment importer mes clients ?"] },
  { p: "/reparations", q: ["Comment créer une réparation ?", "Comment changer le statut ?", "Quand une réparation est-elle clôturée ?"] },
  { p: "/fin-de-journee", q: ["Comment fermer la caisse ?", "Comment clôturer la journée ?"] },
  { p: "/achats", q: ["Comment saisir une facture d'achat ?", "Comment ajouter un fournisseur ?"] },
  { p: "/depenses", q: ["Comment enregistrer une dépense ?"] },
  { p: "/users", q: ["Comment ajouter un employé ?", "Comment donner des droits à un employé ?"] },
];
const SUGG_COMMERCE = ["Comment vendre au comptoir ?", "Comment ajouter un produit ?", "Comment vendre à crédit ?"];
const SUGG_ATELIER = ["Comment créer une réparation ?", "Comment ajouter une pièce au stock ?", "Comment encaisser un client ?"];

// Texte simple : **gras**, listes « - » et « 1. », retours à la ligne (sans HTML injecté)
const enLigne = (t) => t.split(/(\*\*[^*]+\*\*)/g).map((m, i) =>
  m.startsWith("**") && m.endsWith("**") && m.length > 4 ? <strong key={i}>{m.slice(2, -2)}</strong> : <Fragment key={i}>{m}</Fragment>);
const Texte = ({ texte }) => {
  const blocs = [];
  String(texte || "").split(/\r?\n/).forEach((ligne) => {
    const l = ligne.trim();
    const puce = /^[-*•]\s+(.*)/.exec(l); const num = /^(\d+)[.)]\s+(.*)/.exec(l);
    const type = puce ? "ul" : num ? "ol" : l ? "p" : null;
    if (!type) { blocs.push(null); return; }
    const contenu = puce ? puce[1] : num ? num[2] : l;
    const dernier = blocs[blocs.length - 1];
    if ((type === "ul" || type === "ol") && dernier?.type === type) dernier.items.push(contenu);
    else blocs.push({ type, items: [contenu] });
  });
  return blocs.filter(Boolean).map((b, i) => (b.type === "p"
    ? <p key={i}>{enLigne(b.items[0])}</p>
    : b.type === "ul"
      ? <ul key={i}>{b.items.map((x, j) => <li key={j}>{enLigne(x)}</li>)}</ul>
      : <ol key={i}>{b.items.map((x, j) => <li key={j}>{enLigne(x)}</li>)}</ol>));
};

// Bulle : taille, marge au bord, position par défaut (en bas à droite)
const TAILLE = 48;
const MARGE = 16;
const POSITION_DEFAUT = { cote: "droite", bas: 20 };
const lirePosition = (cle) => {
  try {
    const p = JSON.parse(localStorage.getItem(cle) || "null");
    return p && ["gauche", "droite"].includes(p.cote) && Number.isFinite(p.bas) ? p : POSITION_DEFAUT;
  } catch { return POSITION_DEFAUT; }
};
// Hauteur gardée dans l'écran même si la fenêtre a été réduite depuis
const bornerBasSur = (bas) => Math.round(Math.min(Math.max(bas, MARGE), Math.max(MARGE, window.innerHeight - TAILLE - 90)));

const lireSession = (cle) => { try { return JSON.parse(sessionStorage.getItem(cle) || "[]"); } catch { return []; } };

const AssistantChat = () => {
  const { user, espaceActif, isAdmin, hasModule } = useAuth();
  const { openNewReparation, show: dossierOuvert } = useReparationModal();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const cle = `assistant.conversation.${user?._id || user?.id || ""}`;

  const [actif, setActif] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState(() => lireSession(cle));
  const [saisie, setSaisie] = useState("");
  const [attente, setAttente] = useState(false);
  const [video, setVideo] = useState(null);
  const finRef = useRef(null);
  const champRef = useRef(null);

  // ---------- Position de la bulle (déplaçable, aimantée au bord) ----------
  const clePos = `assistant.bulle.${user?._id || user?.id || ""}`;
  const [pos, setPos] = useState(() => lirePosition(clePos));
  const [glisse, setGlisse] = useState(null); // { x, y } pendant le déplacement
  const depart = useRef(null);
  useEffect(() => { setPos(lirePosition(clePos)); }, [clePos]);
  const bornerBas = (bas) => Math.round(Math.min(Math.max(bas, MARGE), window.innerHeight - TAILLE - 90));
  const debut = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    depart.current = { x: e.clientX, y: e.clientY, bouge: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const deplacer = (e) => {
    const d = depart.current;
    if (!d) return;
    if (!d.bouge && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return; // simple clic
    d.bouge = true;
    setGlisse({ x: e.clientX, y: e.clientY });
  };
  const fin = (e) => {
    const d = depart.current;
    depart.current = null;
    if (!d) return;
    if (!d.bouge) { setOuvert(true); return; }
    // Aimant : bord le plus proche ; hauteur gardée (dans l'écran)
    const nouvelle = { cote: e.clientX < window.innerWidth / 2 ? "gauche" : "droite", bas: bornerBas(window.innerHeight - e.clientY - TAILLE / 2) };
    setGlisse(null);
    setPos(nouvelle);
    try { localStorage.setItem(clePos, JSON.stringify(nouvelle)); } catch { /* stockage indisponible */ }
  };
  const styleBulle = glisse
    ? { left: glisse.x - TAILLE / 2, top: glisse.y - TAILLE / 2, right: "auto", bottom: "auto", transition: "none" }
    : { [pos.cote === "gauche" ? "left" : "right"]: MARGE, bottom: `calc(${bornerBasSur(pos.bas)}px + env(safe-area-inset-bottom, 0px))` };

  // ---------- Fenêtre ouverte (modal, dossier de réparation, caisse tactile) : bulle cachée ----------
  const [fenetreOuverte, setFenetreOuverte] = useState(false);
  useEffect(() => {
    const verifier = () => setFenetreOuverte(document.body.classList.contains("modal-open") || !!document.querySelector(".caisse-tactile"));
    verifier();
    const obs = new MutationObserver(verifier);
    obs.observe(document.body, { childList: true, attributes: true, attributeFilter: ["class"] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    let vivant = true;
    getEtatAssistant().then((r) => {
      if (!vivant) return;
      setActif(!!r.data?.data?.actif);
      definirAssistantDisponible(!!r.data?.data?.actif);
    }).catch(() => {});
    return () => { vivant = false; definirAssistantDisponible(false); };
  }, []);

  // ---------- ✅ Nouveautés : compte ADMIN seulement ----------
  //   - seulement celles pas encore lues ; affichées à la connexion (une fois par session)
  //   - bouton 🆕 en haut de l'assistant tant qu'il en reste à lire
  //   - « Compris » les efface (vues gardées sur le compte)
  const userId = user?._id || user?.id || "";
  const estAdminCompte = user?.role === "ADMIN";
  const nouveautesModule = estAdminCompte ? NOUVEAUTES.filter((n) => !n.module || hasModule(n.module)) : [];
  const [vues, setVues] = useState(null);
  const [voirNouveautes, setVoirNouveautes] = useState(false);
  const nouveautes = vues ? nouveautesAMontrer(vues, () => true, nouveautesModule) : [];
  useEffect(() => {
    if (!actif || !estAdminCompte || !userId) return undefined;
    let vivant = true;
    getNouveautesVues().then((r) => {
      if (!vivant) return;
      const lues = r.data?.data?.vues || [];
      setVues(lues);
      if (!nouveautesAMontrer(lues).length) return; // rien à lire : ne pas ouvrir
      const deja = `assistant.nouveautes.${userId}`;
      if (!sessionStorage.getItem(deja)) {
        try { sessionStorage.setItem(deja, "1"); } catch { /* stockage indisponible */ }
        setVoirNouveautes(true);
        setOuvert(true);
      }
    }).catch(() => setVues([]));
    return () => { vivant = false; };
  }, [actif, estAdminCompte, userId]);
  const nonVues = nouveautes;
  const fermerNouveautes = () => {
    setVoirNouveautes(false);
    const ids = nonVues.map((n) => n.id);
    if (ids.length) {
      setVues((v) => [...(v || []), ...ids]);
      marquerNouveautesVues(ids).catch(() => {});
    }
  };

  useEffect(() => { try { sessionStorage.setItem(cle, JSON.stringify(messages.slice(-30))); } catch { /* stockage indisponible */ } }, [messages, cle]);
  // Nouveautés affichées sans conversation : on montre leur début, pas la fin du fil
  const nouveautesRef = useRef(null);
  useEffect(() => {
    if (!ouvert) return;
    if (voirNouveautes && nouveautesRef.current) nouveautesRef.current.scrollIntoView({ block: "start" });
    else finRef.current?.scrollIntoView({ block: "end" });
  }, [messages, attente, ouvert, voirNouveautes]);
  useEffect(() => { if (ouvert) setTimeout(() => champRef.current?.focus(), 50); }, [ouvert]);
  useEffect(() => {
    if (!ouvert) return undefined;
    const echap = (e) => { if (e.key === "Escape" && !video) setOuvert(false); };
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [ouvert, video]);

  // ✅ Bouton « Pourquoi ? » d'un message d'erreur : ouvre la bulle et pose la question
  const envoyerRef = useRef(null);
  useEffect(() => {
    const ecoute = (e) => { setOuvert(true); envoyerRef.current?.(e.detail?.question || "", e.detail?.erreur || ""); };
    window.addEventListener(EVENEMENT_ASSISTANT, ecoute);
    return () => window.removeEventListener(EVENEMENT_ASSISTANT, ecoute);
  }, []);

  const suggestions = SUGGESTIONS.find((s) => pathname === s.p || pathname.startsWith(`${s.p}/`))?.q
    || (espaceActif === "commerce" ? SUGG_COMMERCE : SUGG_ATELIER);

  const envoyer = async (texte, erreur = "") => {
    const question = String(texte ?? saisie).trim();
    if ((!question && !erreur) || attente) return;
    const historique = messages.filter((m) => !m.erreur).slice(-6).map((m) => ({ role: m.role, texte: m.texte }));
    const affiche = erreur ? `Pourquoi ce message ? « ${erreur} »${question ? ` — ${question}` : ""}` : question;
    setMessages((l) => [...l, { role: "user", texte: affiche }]);
    if (!erreur) setSaisie("");
    setAttente(true);
    try {
      const r = await poserQuestion({ question, erreur: erreur || undefined, historique, page: pathname, espace: espaceActif });
      const d = r.data?.data || {};
      setMessages((l) => [...l, { role: "assistant", texte: d.reponse, liens: d.liens || [], videos: d.videos || [], question: question || affiche, erreurAffichee: erreur, page: pathname }]);
    } catch (e) {
      const msg = e?.response?.data?.message || "Impossible de joindre l'assistant. Vérifiez la connexion internet.";
      setMessages((l) => [...l, { role: "assistant", texte: msg, erreur: true }]);
    } finally {
      setAttente(false);
    }
  };

  // Toujours la dernière version (lit l'état courant de la conversation)
  useEffect(() => { envoyerRef.current = envoyer; });

  // 👍 / 👎 : un seul avis par réponse
  const noter = (i, avis) => {
    const m = messages[i];
    if (!m || m.avis) return;
    setMessages((l) => l.map((x, j) => (j === i ? { ...x, avis } : x)));
    donnerAvis({ avis, question: m.question || "", reponse: m.texte, erreur: m.erreurAffichee || undefined, page: m.page }).catch(() => {});
  };

  const allerA = (path) => {
    if (window.innerWidth <= 576) setOuvert(false);
    if (path === "#nouvelle-reparation") openNewReparation();
    else navigate(path);
  };

  if (!actif || !user) return null;

  return (
    <>
      {!ouvert && !(fenetreOuverte || dossierOuvert) && (
        <button type="button" className={`assistant-bulle ${glisse ? "glisse" : ""}`} style={styleBulle}
          onPointerDown={debut} onPointerMove={deplacer} onPointerUp={fin}
          onPointerCancel={() => { depart.current = null; setGlisse(null); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOuvert(true); } }}
          aria-label="Ouvrir l'assistant d'aide" title="Une question ? Demandez à l'assistant (glissez pour déplacer la bulle)">
          <FaCommentDots />
        </button>
      )}

      {ouvert && (
        <section className={`assistant-panneau ${video ? "sous-video" : ""} ${pos.cote === "gauche" ? "a-gauche" : ""}`} role="dialog" aria-label="Assistant d'aide">
          <header className="assistant-entete">
            <span className="assistant-avatar"><FaRobot /></span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="assistant-titre">Assistant</div>
              <div className="assistant-sous-titre">Comment utiliser l'application</div>
            </div>
            {nouveautes.length > 0 && (
              <button type="button" className={`assistant-icone assistant-btn-nouv ${voirNouveautes ? "actif" : ""}`}
                onClick={() => (voirNouveautes ? fermerNouveautes() : setVoirNouveautes(true))}
                title="Nouveautés : ce qui a été ajouté" aria-label="Nouveautés">
                🆕{nonVues.length > 0 && <span className="assistant-pastille">{nonVues.length}</span>}
              </button>
            )}
            {messages.length > 0 && (
              <button type="button" className="assistant-icone" onClick={() => setMessages([])} title="Nouvelle conversation" aria-label="Nouvelle conversation"><FaRedo /></button>
            )}
            <button type="button" className="assistant-icone" onClick={() => setOuvert(false)} title="Fermer" aria-label="Fermer"><FaTimes /></button>
          </header>

          <div className="assistant-fil" aria-live="polite">
            {voirNouveautes && nouveautes.length > 0 && (
              <div className="assistant-nouveautes" ref={nouveautesRef}>
                <p><strong>🆕 Bonjour {user?.firstName || ""}, voici ce qui est nouveau</strong></p>
                {nouveautes.map((n) => (
                  <div key={n.id} className="assistant-nouveaute">
                    <div className="an-titre">
                      {n.titre}
                      {vues && !vues.includes(n.id) && <span className="an-badge">Nouveau</span>}
                      <span className="an-date">{n.date.split("-").reverse().join("/")}</span>
                    </div>
                    <div className="an-bloc"><span>À quoi ça sert</span>{n.aQuoiCa}</div>
                    <div className="an-bloc an-exemple"><span>Exemple</span>{n.exemple}</div>
                    <div className="an-bloc"><span>Où</span>{n.ou}</div>
                    {(n.lien || n.video) && (
                      <div className="assistant-actions">
                        {n.lien && (
                          <button type="button" className="assistant-action" onClick={() => allerA(n.lien.path)}>
                            <FaArrowRight /> {n.lien.nom}
                          </button>
                        )}
                        {n.video && (() => {
                          const t = TUTORIELS.find((x) => x.id === n.video);
                          return t ? (
                            <button type="button" className="assistant-action video" onClick={() => setVideo(t)}>
                              <FaPlayCircle /> Voir la vidéo <span className="assistant-duree">{t.duree}</span>
                            </button>
                          ) : null;
                        })()}
                      </div>
                    )}
                  </div>
                ))}
                <button type="button" className="assistant-compris" onClick={fermerNouveautes}>Compris, fermer les nouveautés</button>
                <div className="an-note">Après « Compris », elles disparaissent. L'assistant peut toujours les expliquer : posez-lui la question.</div>
              </div>
            )}
            {messages.length === 0 && (
              <div className="assistant-accueil">
                <p><strong>Bonjour {user?.firstName || ""} 👋</strong></p>
                <p>Posez votre question avec vos mots : « comment ajouter un produit ? », « où sont les dettes des clients ? »… Vous pouvez écrire en français, en arabe ou en derja.</p>
                <div className="assistant-suggestions">
                  {suggestions.map((q) => (
                    <button key={q} type="button" className="assistant-suggestion" onClick={() => envoyer(q)}>{q}</button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`assistant-msg ${m.role} ${m.erreur ? "erreur" : ""}`}>
                <div className="assistant-texte">{m.role === "user" ? m.texte : <Texte texte={m.texte} />}</div>
                {(m.liens?.length > 0 || m.videos?.length > 0) && (
                  <div className="assistant-actions">
                    {m.liens?.map((l) => (
                      <button key={l.path} type="button" className="assistant-action" onClick={() => allerA(l.path)}>
                        <FaArrowRight /> {l.nom}
                      </button>
                    ))}
                    {m.videos?.map((id) => {
                      const t = TUTORIELS.find((x) => x.id === id);
                      return t && (!t.admin || isAdmin()) ? (
                        <button key={id} type="button" className="assistant-action video" onClick={() => setVideo(t)}>
                          <FaPlayCircle /> {t.titre} <span className="assistant-duree">{t.duree}</span>
                        </button>
                      ) : null;
                    })}
                  </div>
                )}
                {m.role === "assistant" && !m.erreur && m.question && (
                  <div className="assistant-avis">
                    {m.avis ? (
                      <span>{m.avis === "oui" ? "Merci !" : "Merci, nous allons améliorer cette réponse."}</span>
                    ) : (
                      <>
                        <span>Utile ?</span>
                        <button type="button" onClick={() => noter(i, "oui")} title="Réponse utile" aria-label="Réponse utile"><FaThumbsUp /></button>
                        <button type="button" onClick={() => noter(i, "non")} title="Réponse pas utile" aria-label="Réponse pas utile"><FaThumbsDown /></button>
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {attente && (
              <div className="assistant-msg assistant"><div className="assistant-texte assistant-points" aria-label="L'assistant écrit"><span /><span /><span /></div></div>
            )}
            <div ref={finRef} />
          </div>

          <form className="assistant-saisie" onSubmit={(e) => { e.preventDefault(); envoyer(); }}>
            <textarea
              ref={champRef}
              rows={1}
              maxLength={500}
              value={saisie}
              placeholder="Votre question…"
              aria-label="Votre question"
              onChange={(e) => setSaisie(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); } }}
            />
            <button type="submit" className="assistant-envoyer" disabled={!saisie.trim() || attente} aria-label="Envoyer"><FaPaperPlane /></button>
          </form>
          <div className="assistant-mention">Réponses générées par IA : elles peuvent contenir des erreurs.</div>
        </section>
      )}

      <VideoModal tutoriel={video} onClose={() => setVideo(null)} />

      <style>{`
        .assistant-bulle {
          position: fixed; z-index: 1040; touch-action: none; user-select: none;
          width: 48px; height: 48px; border-radius: 50%; border: none; cursor: grab;
          background: var(--primary); color: #fff; font-size: 20px;
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 6px 18px rgba(0,0,0,0.2); opacity: 0.6;
          transition: opacity 150ms ease, transform 150ms ease, left 200ms ease, right 200ms ease, bottom 200ms ease;
        }
        .assistant-bulle:hover, .assistant-bulle:focus-visible { opacity: 1; transform: scale(1.06); }
        .assistant-bulle.glisse { opacity: 1; cursor: grabbing; transform: scale(1.1); box-shadow: 0 10px 28px rgba(0,0,0,0.3); }
        .assistant-bulle:focus-visible { outline: 3px solid var(--primary); outline-offset: 3px; }
        .assistant-panneau {
          position: fixed; right: 20px; bottom: 20px; z-index: 10000; /* au-dessus des fenêtres (bouton « Pourquoi ? ») */
          width: 380px; height: min(600px, calc(100dvh - var(--header-height) - 40px));
          display: flex; flex-direction: column; overflow: hidden;
          background: var(--surface); color: var(--gray-800);
          border: 1px solid var(--border, var(--gray-200)); border-radius: 16px;
          box-shadow: 0 16px 40px rgba(0,0,0,0.22);
        }
        .assistant-entete { display: flex; align-items: center; gap: 10px; padding: 12px 12px 12px 14px; background: var(--primary); color: #fff; }
        .assistant-avatar { width: 34px; height: 34px; border-radius: 50%; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .assistant-titre { font-weight: 700; font-size: 15px; line-height: 1.2; }
        .assistant-sous-titre { font-size: 12px; opacity: 0.85; }
        .assistant-icone { background: transparent; border: none; color: #fff; width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; cursor: pointer; }
        .assistant-icone:hover { background: rgba(255,255,255,0.18); }
        .assistant-fil { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
        .assistant-accueil { font-size: 14px; color: var(--gray-700); }
        .assistant-nouveautes { font-size: 13px; color: var(--gray-700); margin-bottom: 14px; }
        .assistant-nouveautes > p { margin: 0 0 8px; font-size: 14px; }
        .assistant-nouveaute {
          border: 1px solid var(--border, var(--gray-200)); border-left: 4px solid var(--primary);
          border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; background: var(--surface);
        }
        .an-titre { font-weight: 700; font-size: 14px; margin-bottom: 6px; color: var(--gray-900); display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
        .an-badge { font-size: 10px; font-weight: 700; text-transform: uppercase; background: #ef4444; color: #fff; border-radius: 999px; padding: 1px 7px; }
        .an-date { font-size: 11px; font-weight: 500; color: var(--gray-500); margin-left: auto; }
        .assistant-btn-nouv { position: relative; font-size: 15px; }
        .assistant-btn-nouv.actif { background: rgba(255,255,255,.25); }
        .assistant-pastille {
          position: absolute; top: -4px; right: -4px; min-width: 16px; height: 16px; border-radius: 999px;
          background: #ef4444; color: #fff; font-size: 10px; font-weight: 700; line-height: 16px; padding: 0 4px;
        }
        .an-bloc { margin-bottom: 6px; line-height: 1.4; }
        .an-bloc > span { display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: var(--gray-500); }
        .an-exemple { background: var(--gray-50, #f8fafc); border-radius: 8px; padding: 6px 8px; }
        .assistant-compris {
          width: 100%; padding: 8px; border-radius: 10px; border: none; font-weight: 700; cursor: pointer;
          background: var(--primary); color: #fff; margin-top: 2px;
        }
        .an-note { font-size: 11px; color: var(--gray-500); margin-top: 6px; text-align: center; }
        .assistant-accueil p { margin: 0 0 8px; }
        .assistant-suggestions { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
        .assistant-suggestion {
          text-align: left; padding: 8px 12px; border-radius: 10px; font-size: 13px; cursor: pointer;
          background: var(--surface); color: var(--primary); border: 1px solid var(--border, var(--gray-200));
        }
        .assistant-suggestion:hover { border-color: var(--primary); }
        .assistant-msg { max-width: 88%; display: flex; flex-direction: column; gap: 6px; }
        .assistant-msg.user { align-self: flex-end; }
        .assistant-msg.assistant { align-self: flex-start; }
        .assistant-texte { padding: 9px 12px; border-radius: 14px; font-size: 14px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: break-word; }
        .assistant-msg.user .assistant-texte { background: var(--primary); color: #fff; border-bottom-right-radius: 4px; }
        .assistant-msg.assistant .assistant-texte { background: var(--gray-100); color: var(--gray-800); border-bottom-left-radius: 4px; white-space: normal; }
        .assistant-msg.erreur .assistant-texte { background: #fef2f2; color: #b91c1c; }
        .assistant-texte p { margin: 0 0 6px; } .assistant-texte p:last-child { margin: 0; }
        .assistant-texte ul, .assistant-texte ol { margin: 0 0 6px; padding-left: 20px; }
        .assistant-texte li { margin-bottom: 2px; }
        .assistant-actions { display: flex; flex-direction: column; gap: 6px; }
        .assistant-action {
          display: flex; align-items: center; gap: 8px; text-align: left; cursor: pointer;
          padding: 7px 12px; border-radius: 10px; font-size: 13px; font-weight: 600;
          background: var(--surface); color: var(--primary); border: 1px solid var(--primary);
        }
        .assistant-action:hover { background: var(--primary); color: #fff; }
        .assistant-panneau.sous-video { z-index: 1040; }
        .assistant-panneau.a-gauche { right: auto; left: 20px; }
        .assistant-avis { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--gray-500); padding-left: 4px; }
        .assistant-avis button { background: transparent; border: none; color: var(--gray-500); width: 28px; height: 28px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .assistant-avis button:hover { background: var(--gray-100); color: var(--primary); }
        .assistant-duree { margin-left: auto; font-weight: 400; font-size: 11px; opacity: 0.75; }
        .assistant-points { display: flex; gap: 4px; align-items: center; min-height: 20px; }
        .assistant-points span { width: 7px; height: 7px; border-radius: 50%; background: var(--gray-500); animation: assistant-point 1s infinite ease-in-out; }
        .assistant-points span:nth-child(2) { animation-delay: 0.15s; } .assistant-points span:nth-child(3) { animation-delay: 0.3s; }
        @keyframes assistant-point { 0%, 80%, 100% { opacity: 0.3; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-3px); } }
        .assistant-saisie { display: flex; gap: 8px; align-items: flex-end; padding: 10px 12px; border-top: 1px solid var(--border, var(--gray-200)); }
        .assistant-saisie textarea {
          flex: 1; resize: none; max-height: 110px; min-height: 40px; padding: 9px 12px; font-size: 16px; line-height: 1.35;
          border-radius: 12px; border: 1px solid var(--border, var(--gray-200)); background: var(--surface); color: var(--gray-800); outline: none;
        }
        .assistant-saisie textarea:focus { border-color: var(--primary); }
        .assistant-envoyer { width: 40px; height: 40px; border-radius: 50%; border: none; background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .assistant-envoyer:disabled { opacity: 0.45; cursor: default; }
        .assistant-mention { font-size: 11px; color: var(--gray-500); text-align: center; padding: 0 12px 8px; }
        [data-theme="dark"] .assistant-msg.assistant .assistant-texte { background: #1f2430; color: #e5e7eb; }
        [data-theme="dark"] .assistant-msg.erreur .assistant-texte { background: #3b1d1d; color: #fca5a5; }
        @media (max-width: 576px) {
          .assistant-bulle { width: 42px; height: 42px; font-size: 18px; }
          .assistant-panneau { inset: 0; width: auto; height: 100dvh; border-radius: 0; border: none; padding-bottom: env(safe-area-inset-bottom, 0px); }
        }
        @media print { .assistant-bulle, .assistant-panneau { display: none !important; } }
      `}</style>
    </>
  );
};

export default AssistantChat;
