import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const prixDT = (v) => `${(Number(v) || 0).toFixed(2)} DT`;
const dateHeure = (d) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const carte = { background: "white", padding: "20px", borderRadius: "20px", marginBottom: "16px", boxShadow: "0 4px 12px rgba(0,0,0,0.05)" };
const bouton = (fond, couleur, bord) => ({
  flex: 1, minHeight: "48px", borderRadius: "12px", border: `2px solid ${bord}`, background: fond, color: couleur,
  fontSize: "15px", fontWeight: "700", cursor: "pointer",
});

// ============================================================
// ✅ PAGE DE SUIVI (lien secret) : le client accepte ou refuse un supplément (2026-12-30)
//   Deux appuis (choix puis confirmation) : la réponse est définitive.
// ============================================================
const DemandesAccord = ({ token, demandes = [], reponses = [], acompte = 0, prixTotal = 0, onMaj, onRecharger }) => {
  const [choix, setChoix] = useState(null); // { id, accepte }
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const confirmer = async (d) => {
    setEnvoi(true); setErreur("");
    try {
      const res = await fetch(`${API_URL}/reparations/public/suivi/${encodeURIComponent(token)}/imprevus/${d.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accepte: choix.accepte, prix: d.prix }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setErreur(data.message || "Votre réponse n'a pas pu être enregistrée. Réessayez.");
        if (res.status === 409) onRecharger?.(); // demande changée ou déjà répondue
      } else onMaj(data.data);
      setChoix(null);
    } catch {
      setErreur("Pas de connexion internet : votre réponse n'est pas enregistrée. Réessayez.");
    } finally {
      setEnvoi(false);
    }
  };

  if (!demandes.length && !reponses.length && !erreur) return null;
  return (
    <div style={{ ...carte, border: demandes.length ? "2px solid #f59e0b" : "none" }}>
      {demandes.length > 0 && (
        <>
          <h2 style={{ fontSize: "17px", fontWeight: "800", color: "#92400e", margin: "0 0 6px" }}>Votre accord est demandé</h2>
          <p style={{ fontSize: "13.5px", color: "#4b5563", margin: "0 0 14px", lineHeight: 1.5 }}>
            Le réparateur a trouvé autre chose à réparer. Êtes-vous d'accord avec ce supplément ?
          </p>
        </>
      )}
      {erreur && (
        <div role="alert" style={{ background: "#fee2e2", color: "#b91c1c", padding: "10px 14px", borderRadius: "10px", fontSize: "13px", fontWeight: 600, marginBottom: "12px" }}>
          {erreur}
        </div>
      )}
      {demandes.map((d) => {
        const enCours = choix?.id === d.id;
        return (
          <div key={d.id} style={{ background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "14px", padding: "14px", marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", fontSize: "15px", color: "#1f2937" }}>
              <b style={{ wordBreak: "break-word" }}>{d.description}</b>
              <b style={{ whiteSpace: "nowrap" }}>+ {prixDT(d.prix)}</b>
            </div>
            <div style={{ fontSize: "12.5px", color: "#6b7280", margin: "6px 0 12px" }}>
              <span>Reste à payer si vous acceptez :</span> <b>{prixDT(Math.max(0, prixTotal + d.prix - acompte))}</b>
            </div>
            {enCours ? (
              <>
                <div style={{ fontSize: "13.5px", fontWeight: 700, color: "#1f2937", marginBottom: "8px" }}>
                  {choix.accepte ? "Vous acceptez ce supplément ?" : "Vous refusez ce supplément ?"}
                </div>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button type="button" disabled={envoi} onClick={() => setChoix(null)} style={bouton("white", "#374151", "#d1d5db")}>Retour</button>
                  <button type="button" disabled={envoi} onClick={() => confirmer(d)}
                    style={choix.accepte ? bouton("#059669", "white", "#059669") : bouton("#dc2626", "white", "#dc2626")}>
                    {envoi ? "Envoi…" : "Confirmer"}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: "flex", gap: "10px" }}>
                <button type="button" disabled={envoi} onClick={() => { setErreur(""); setChoix({ id: d.id, accepte: false }); }} style={bouton("white", "#dc2626", "#dc2626")}>Je refuse</button>
                <button type="button" disabled={envoi} onClick={() => { setErreur(""); setChoix({ id: d.id, accepte: true }); }} style={bouton("#059669", "white", "#059669")}>J'accepte</button>
              </div>
            )}
          </div>
        );
      })}
      {reponses.length > 0 && (
        <div>
          <div style={{ fontSize: "12.5px", fontWeight: 700, color: "#374151", marginBottom: "8px" }}>Vos réponses</div>
          {reponses.map((r, i) => (
            <div key={i} style={{ fontSize: "13px", color: r.accepte ? "#065f46" : "#991b1b", marginBottom: "6px", lineHeight: 1.5 }}>
              <b>{r.accepte ? "Accepté" : "Refusé"}</b> · <span>{r.description}</span> · + {prixDT(r.prix)}
              <div style={{ fontSize: "11.5px", color: "#6b7280" }}>{dateHeure(r.date)}</div>
            </div>
          ))}
          <div style={{ fontSize: "12px", color: "#6b7280", marginTop: "8px" }}>Pour changer d'avis, appelez la boutique.</div>
        </div>
      )}
    </div>
  );
};

export default DemandesAccord;
