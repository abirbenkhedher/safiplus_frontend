import { useState } from "react";
import { FaPrint, FaWindows, FaAndroid, FaBook } from "react-icons/fa";
import { FormModal, Alert } from "../atelier/ui";
import {
  lireReglagesPoste, ecrireReglagesPoste, contenuTicket, ticketHTML, ticketESCPOS, imprimerHTML, envoyerRawBT,
} from "./imprimanteTicket";

// ============================================================
// ✅ Imprimante de CE poste (chaque caisse a la sienne) :
// largeur du papier, méthode (PC/Windows ou Android/RawBT), tiroir-caisse,
// ticket d'essai, et guide d'installation à imprimer pour le client.
// ============================================================

// Guide : une seule source pour l'écran et la version imprimée
const GUIDE = {
  navigateur: {
    titre: "Caisse Windows ou PC (Google Chrome)",
    etapes: [
      "Installez le pilote de l'imprimante de tickets, puis faites-en l'imprimante par défaut (Paramètres Windows › Imprimantes et scanners).",
      "Dans les « Préférences d'impression » du pilote : choisissez le papier 80 mm ou 58 mm (le même que dans Safiteck).",
      "Tiroir-caisse branché sur l'imprimante : dans les préférences du pilote, activez « Ouvrir le tiroir-caisse » (Cash drawer / Peripheral) avant chaque impression.",
      "Ouvrez Safiteck dans Google Chrome, puis installez l'application : icône ⊕ à droite de la barre d'adresse (ou menu ⋮ › Caster, enregistrer et partager › Installer). Un raccourci Safiteck est créé sur le bureau.",
      "Impression sans fenêtre : clic droit sur le raccourci Safiteck › Propriétés › champ « Cible » : ajoutez à la fin un espace puis --kiosk-printing. Validez.",
      "Fermez TOUTES les fenêtres de Chrome, puis relancez Safiteck par ce raccourci : les tickets partent directement sur l'imprimante.",
      "Démarrage automatique (facultatif) : touches Windows + R, tapez shell:startup, puis copiez le raccourci Safiteck dans le dossier qui s'ouvre.",
    ],
  },
  rawbt: {
    titre: "Caisse ou tablette Android (application RawBT)",
    etapes: [
      "Installez l'application « RawBT » depuis le Play Store.",
      "Dans RawBT : choisissez la connexion de l'imprimante (USB, Bluetooth ou réseau), le pilote « ESC/POS » et la largeur (58 ou 80 mm), puis imprimez la page de test de RawBT.",
      "Dans Safiteck (cet écran) : choisissez « Android — RawBT », la même largeur, et cochez le tiroir-caisse s'il est branché sur l'imprimante.",
      "Imprimez le ticket d'essai : Android demande avec quelle application ouvrir → choisissez RawBT et « Toujours ».",
      "Installez Safiteck sur l'écran d'accueil : Chrome › menu ⋮ › « Installer l'application » (ou « Ajouter à l'écran d'accueil »).",
    ],
  },
};
const COMMUN = [
  "Sur un écran tactile, la vente comptoir passe en « Mode caisse tactile » (plein écran, pavé numérique) ; sinon, touchez le bouton « Mode caisse tactile ».",
  "Le réglage de l'imprimante est propre à chaque caisse : faites-le sur chaque poste.",
  "La douchette (lecteur de code-barres USB) fonctionne sans réglage : elle écrit le code dans la recherche de la caisse.",
];

const guideHTML = () => {
  const bloc = (g) => `<h2>${g.titre}</h2><ol>${g.etapes.map((e) => `<li>${e}</li>`).join("")}</ol>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>Installer Safiteck sur une caisse tactile</title>
<style>@page { size: A4; margin: 16mm; } body { font-family: Arial, sans-serif; font-size: 13px; color: #111; line-height: 1.45; }
h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 18px 0 6px; } li { margin-bottom: 5px; } .m { color: #555; }</style>
</head><body><h1>Installer Safiteck sur une caisse tactile</h1><div class="m">Imprimante de tickets, tiroir-caisse, plein écran</div>
${bloc(GUIDE.navigateur)}${bloc(GUIDE.rawbt)}<h2>À savoir</h2><ul>${COMMUN.map((e) => `<li>${e}</li>`).join("")}</ul>
<script>window.onload = function () { window.print(); };</script></body></html>`;
};

const TICKET_ESSAI = {
  numero: "ESSAI", date: new Date().toISOString(), prixSaisis: "TTC",
  lignes: [{ designation: "Article d'essai é à ç €", quantite: 1, prixUnitaire: 1, remisePct: 0, tauxTVA: 19 }],
  totalHT: 0.84, totalTVA: 0.16, netAPayer: 1, reglements: [],
};

const Choix = ({ actif, onClick, children }) => (
  <button type="button" className={`btn-modern ${actif ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={onClick}>{children}</button>
);

const ImprimantePosteModal = ({ params, onClose }) => {
  const [r, setR] = useState(lireReglagesPoste);
  const [msg, setMsg] = useState(null);
  const set = (k, v) => setR((x) => ({ ...x, [k]: v }));
  const g = GUIDE[r.methode];

  const essai = () => {
    const t = contenuTicket({ ...TICKET_ESSAI, date: new Date().toISOString() }, { params });
    t.pied = `Ticket d'essai — papier ${r.largeur} mm`;
    if (r.methode === "rawbt") envoyerRawBT(ticketESCPOS(t, r.largeur, { tiroir: r.tiroir }));
    else imprimerHTML(ticketHTML(t, r.largeur), ticketHTML(t, r.largeur, { autoPrint: true }));
  };
  const enregistrer = () => {
    if (!ecrireReglagesPoste(r)) { setMsg("Impossible d'enregistrer sur ce navigateur (navigation privée ?)"); return; }
    onClose(true);
  };
  const imprimerGuide = () => {
    const w = window.open("", "_blank");
    if (!w) { setMsg("Autorisez les fenêtres pour imprimer le guide."); return; }
    w.document.open(); w.document.write(guideHTML()); w.document.close();
  };

  return (
    <FormModal show size="lg" title={<><FaPrint /> Imprimante de ce poste</>} onClose={() => onClose(false)} onSubmit={enregistrer}
      extraButtons={<button type="button" className="btn-modern btn-modern-outline" onClick={essai}><FaPrint /> Ticket d'essai</button>}>
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <label className="form-label">Type de caisse</label>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <Choix actif={r.methode === "navigateur"} onClick={() => set("methode", "navigateur")}><FaWindows /> Windows / PC</Choix>
        <Choix actif={r.methode === "rawbt"} onClick={() => set("methode", "rawbt")}><FaAndroid /> Android — RawBT</Choix>
      </div>
      <label className="form-label">Largeur du papier</label>
      <div className="d-flex flex-wrap gap-2 mb-3">
        <Choix actif={r.largeur === 80} onClick={() => set("largeur", 80)}>80 mm</Choix>
        <Choix actif={r.largeur === 58} onClick={() => set("largeur", 58)}>58 mm</Choix>
      </div>
      {r.methode === "rawbt" ? (
        <div className="form-check mb-3">
          <input id="tiroir" type="checkbox" className="form-check-input" checked={r.tiroir} onChange={(e) => set("tiroir", e.target.checked)} />
          <label htmlFor="tiroir" className="form-check-label">Ouvrir le tiroir-caisse à chaque encaissement (tiroir branché sur l'imprimante)</label>
        </div>
      ) : (
        <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
          Tiroir-caisse : sous Windows, il s'ouvre par le pilote de l'imprimante (étape 3 du guide ci-dessous).
        </div>
      )}

      <div className="card-modern" style={{ padding: 14 }}>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
          <b><FaBook /> Installation — {g.titre}</b>
          <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={imprimerGuide}><FaPrint /> Imprimer le guide complet</button>
        </div>
        <ol className="mb-2" style={{ paddingLeft: 20, fontSize: 13.5 }}>
          {g.etapes.map((e) => <li key={e} style={{ marginBottom: 4 }}>{e}</li>)}
        </ol>
        <ul className="at-muted mb-0" style={{ paddingLeft: 20, fontSize: 12.5 }}>
          {COMMUN.map((e) => <li key={e}>{e}</li>)}
        </ul>
      </div>
    </FormModal>
  );
};

export default ImprimantePosteModal;
