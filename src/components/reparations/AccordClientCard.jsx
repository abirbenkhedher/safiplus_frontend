import { useState } from "react";
import { FaWhatsapp, FaCopy, FaMobileAlt } from "react-icons/fa";

const prixDT = (v) => `${(Number(v) || 0).toFixed(2)} DT`;
const dateHeure = (d) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const enAttente = (i) => (i.accepte === null || i.accepte === undefined) && Number(i.prixSupplementaire) > 0;

/** Numéro international sans « + » (wa.me) ; vide si le numéro n'est pas utilisable. */
const numeroWhatsApp = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = /^(\d)\1{7}$/.test(d) ? "" : `216${d}`;
  return d.length >= 10 ? d : "";
};
const telephone = (ua) => (/iPhone|iPad/.test(ua || "") ? "iPhone" : /Android/.test(ua || "") ? "Android" : ua ? "ordinateur" : "");

// ============================================================
// ✅ FICHE RÉPARATION : demander l'accord du client et voir ses réponses (2026-12-30)
//   onSms(message) : ouvre l'envoi de SMS avec le message prêt (absent si option SMS inactive)
// ============================================================
const AccordClientCard = ({ reparation, onSms }) => {
  const [copie, setCopie] = useState(false);
  const label = String(reparation.status?.label || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  const fini = !!reparation.dateCloture || /SORTIE|LIVRE|NON REPARE/.test(label); // même règle que le serveur
  const demandes = fini || !reparation.suiviToken ? [] : (reparation.diagnosticImprevus?.imprevus || []).filter(enAttente);
  const reponses = reparation.reponsesClient || [];
  if (!demandes.length && !reponses.length) return null;

  const lien = `${window.location.origin}/s/${reparation.suiviToken}`;
  const total = demandes.reduce((s, i) => s + Number(i.prixSupplementaire), 0);
  const quoi = demandes.map((i) => i.description).join(", ");
  const court = quoi.length > 40 ? `${quoi.slice(0, 37).trim()}...` : quoi;
  const message = `Réparation ${reparation.numero} : supplément de ${prixDT(total)} (${court}). Accepter ou refuser ici : ${lien}`;
  const num = numeroWhatsApp(reparation.client?.phone);

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(lien);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch { window.prompt("Copiez le lien :", lien); }
  };

  return (
    <div style={{ marginTop: 14, padding: "14px 16px", borderRadius: 10, background: "var(--gray-50)", border: "1px solid var(--gray-200)" }}>
      {demandes.length > 0 && (
        <>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gray-800)" }}>Demander l'accord du client</div>
          <div style={{ fontSize: 12.5, color: "var(--gray-500)", margin: "4px 0 10px" }}>
            Envoyez-lui le lien : il appuie sur « J'accepte » ou « Je refuse » depuis son téléphone.
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {num && (
              <a className="btn-modern btn-modern-outline" href={`https://wa.me/${num}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
                <FaWhatsapp /> WhatsApp
              </a>
            )}
            {onSms && (
              <button type="button" className="btn-modern btn-modern-outline" onClick={() => onSms(message)}><FaMobileAlt /> SMS</button>
            )}
            <button type="button" className="btn-modern btn-modern-outline" onClick={copier}><FaCopy /> {copie ? "Lien copié" : "Copier le lien"}</button>
          </div>
        </>
      )}
      {reponses.length > 0 && (
        <div style={{ marginTop: demandes.length ? 14 : 0 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--gray-800)", marginBottom: 6 }}>Réponses du client depuis son lien</div>
          {reponses.map((r) => (
            <div key={r._id} style={{ fontSize: 12.5, color: "var(--gray-700)", marginBottom: 6 }}>
              <b style={{ color: r.accepte ? "var(--success)" : "var(--danger)" }}>{r.accepte ? "Accepté" : "Refusé"}</b>
              {" · "}<span>{r.description}</span> · + {prixDT(r.prixSupplementaire)}
              <div style={{ fontSize: 11.5, color: "var(--gray-500)" }}>
                {[dateHeure(r.date), telephone(r.appareil), r.ip ? `IP ${r.ip}` : ""].filter(Boolean).join(" · ")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AccordClientCard;
