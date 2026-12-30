import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import ChoixLangue from "../../i18n/ChoixLangue";
import EcouterBouton from "../../components/common/EcouterBouton";
import DemandesAccord from "../../components/reparations/DemandesAccord";
import {
  FaTools,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaHourglassHalf,
  FaCheckCircle,
  FaClock,
  FaExclamationTriangle,
} from "react-icons/fa";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Libellé de statut sans accents ni majuscules (« Sortie réparée » → « sortie reparee »)
const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const SuiviPublic = () => {
  // /s/:token = lien secret (suivi complet) ; /suivi/:numero = ancien QR code (état seulement)
  const { numero, token } = useParams();
  const [reparation, setReparation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadReparation() {
    try {
      setLoading(true);
      const url = token
        ? `${API_URL}/reparations/public/suivi/${encodeURIComponent(token)}`
        : `${API_URL}/reparations/public/${encodeURIComponent(numero)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Réparation non trouvée");
      }

      setReparation(data.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ✅ Relit la demande sans vider l'écran (prix changé, déjà répondu…)
  const relire = () => fetch(`${API_URL}/reparations/public/suivi/${encodeURIComponent(token)}`)
    .then((r) => r.json()).then((d) => { if (d.success) setReparation(d.data); }).catch(() => {});

  useEffect(() => {
    loadReparation();
  }, [numero, token]);

  const formatDate = (date) =>
    !date ? "-" : new Date(date).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  const formatDateTime = (date) =>
    !date ? "-" : new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const formatMoney = (amount) => `${(amount || 0).toFixed(2)} DT`;

 // ✅ Helper : formate un tableau de pannes en string
const formatPannes = (pannes) => {
  if (!pannes) return "N/A";
  if (typeof pannes === "string") return pannes;
  if (Array.isArray(pannes) && pannes.length > 0) {
    return pannes.filter(Boolean).join(", ");
  }
  return "N/A";
};

  // ✅ Comparaison sans accents ni majuscules (avant : « repare » comparé à « REPARE » → jamais vrai)
  const isTermine = (label) => {
    const l = norm(label);
    if (!l || l.includes("non")) return false;
    // « réparé(e)(s) » mais pas « en réparation »
    return /\brepare(e|s|es)?\b/.test(l) || l.includes("pret") || l.includes("termine");
  };

  const isEnCours = (label) => {
    const l = norm(label);
    return !!l && !isTermine(label) && (l.includes("en cours") || l.includes("en reparation") || l.includes("diagnostic"));
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #f5f7fa 0%, #e4e8f0 100%)",
        padding: "20px",
      }}>
        <div style={{ textAlign: "center" }}>
          <div className="spinner-modern" style={{ margin: "0 auto 16px" }} />
          <p style={{ color: "#64748b", fontSize: "14px" }}>Chargement du suivi...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #f5f7fa 0%, #e4e8f0 100%)",
        padding: "20px",
      }}>
        <div style={{
          maxWidth: "500px",
          width: "100%",
          background: "white",
          padding: "40px 30px",
          borderRadius: "20px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.1)",
          textAlign: "center",
        }}>
          <div style={{
            width: "70px", height: "70px", borderRadius: "50%",
            background: "#fee2e2", color: "#dc2626",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px", fontSize: "28px",
          }}>
            <FaExclamationTriangle />
          </div>
          <h1 style={{ fontSize: "20px", fontWeight: "700", color: "#0f172a", marginBottom: "8px" }}>
            Réparation introuvable
          </h1>
          <p style={{ fontSize: "14px", color: "#64748b", marginBottom: "24px" }}>
            {token
              ? "Ce lien de suivi n'est pas valide. Demandez un nouveau lien à la boutique."
              : <>Le numéro <strong>{numero}</strong> n'existe pas ou a été supprimé.</>}
          </p>
          <a
            href="/"
            style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              padding: "12px 24px", background: "var(--primary)", color: "white",
              borderRadius: "10px", textDecoration: "none",
              fontWeight: "600", fontSize: "14px",
            }}
          >
            Retour à l'accueil
          </a>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg, #f5f7fa 0%, #e4e8f0 100%)",
      padding: "20px 16px 40px",
    }}>
      <ChoixLangue flottant />
      <div style={{ maxWidth: "600px", margin: "0 auto" }}>

        {/* HEADER */}
        <div style={{
          background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
          color: "white",
          padding: "28px 24px",
          borderRadius: "20px",
          marginBottom: "16px",
          boxShadow: "0 12px 24px rgba(var(--primary-rgb), 0.3)",
          textAlign: "center",
        }}>
          <div style={{
            width: "70px", height: "70px", borderRadius: "20px",
            background: "rgba(255,255,255,0.2)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 16px", fontSize: "28px",
            backdropFilter: "blur(10px)",
          }}>
            <FaTools />
          </div>
          <div style={{
            fontSize: "11px", fontWeight: "700",
            textTransform: "uppercase", letterSpacing: "1px",
            opacity: 0.85, marginBottom: "6px",
          }}>
            Suivi de réparation
          </div>
          <h1 style={{
            fontSize: "28px", fontWeight: "800",
            margin: 0, fontFamily: "monospace", letterSpacing: "1px",
          }}>
            {reparation.numero}
          </h1>
          <p style={{ fontSize: "12.5px", marginTop: "8px", opacity: 0.9 }}>
            {reparation.client?.nom ? `Bonjour ${reparation.client.nom} · ` : ""}Déposé le {formatDateTime(reparation.dateReception)}
          </p>
        </div>

        {/* ✅ Ancien QR code (numéro) : état seulement, sans données personnelles ni montants */}
        {reparation.restreint && (
          <div style={{
            background: "#eff6ff", color: "#1e40af", padding: "12px 16px", borderRadius: "14px",
            marginBottom: "16px", fontSize: "12.5px", lineHeight: 1.5,
          }}>
            Pour voir le détail (panne, montants, reste à payer), utilisez le lien ou le QR code de votre
            ticket le plus récent, ou demandez-le à la boutique.
          </div>
        )}

        {/* STATUT ACTUEL */}
        <div style={{
          background: "white",
          padding: "24px",
          borderRadius: "20px",
          marginBottom: "16px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}>
          <div style={{
            display: "flex", alignItems: "center", gap: "10px",
            marginBottom: "16px", paddingBottom: "12px",
            borderBottom: "1px solid #e5e7eb",
          }}>
            <div style={{
              width: "32px", height: "32px", borderRadius: "8px",
              background: isTermine(reparation.status?.label)
                ? "#d1fae5"
                : isEnCours(reparation.status?.label)
                  ? "#dbeafe"
                  : "#fef3c7",
              color: isTermine(reparation.status?.label)
                ? "#059669"
                : isEnCours(reparation.status?.label)
                  ? "#2563eb"
                  : "#d97706",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>
              {isTermine(reparation.status?.label) ? (
                <FaCheckCircle size={14} />
              ) : isEnCours(reparation.status?.label) ? (
                <FaClock size={14} />
              ) : (
                <FaHourglassHalf size={14} />
              )}
            </div>
            <h2 style={{
              fontSize: "13px", fontWeight: "700", color: "#374151",
              margin: 0, textTransform: "uppercase", letterSpacing: "0.5px",
            }}>
              Statut actuel
            </h2>
          </div>

          <div style={{ textAlign: "center", padding: "12px 0" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "10px",
              padding: "14px 24px", borderRadius: "14px",
              background: reparation.status?.color || "#64748b",
              color: "white",
              fontSize: "16px", fontWeight: "800",
              boxShadow: `0 8px 20px ${reparation.status?.color || "#64748b"}40`,
            }}>
              {isTermine(reparation.status?.label) && <FaCheckCircle />}
              {isEnCours(reparation.status?.label) && <FaClock />}
              {!isTermine(reparation.status?.label) && !isEnCours(reparation.status?.label) && <FaHourglassHalf />}
              {reparation.status?.label}
            </div>

            {isTermine(reparation.status?.label) && (
              <p style={{
                fontSize: "13px", color: "#059669",
                fontWeight: "600", marginTop: "16px", marginBottom: 0,
              }}>
                ✅ Votre appareil est prêt à être récupéré
              </p>
            )}
            {isEnCours(reparation.status?.label) && (
              <p style={{
                fontSize: "13px", color: "#2563eb",
                fontWeight: "600", marginTop: "16px", marginBottom: 0,
              }}>
                ⏳ Réparation en cours...
              </p>
            )}
            {!isTermine(reparation.status?.label) && !isEnCours(reparation.status?.label) && (
              <p style={{
                fontSize: "13px", color: "#d97706",
                fontWeight: "600", marginTop: "16px", marginBottom: 0,
              }}>
                ⏳ En attente de traitement
              </p>
            )}

            {/* ✅ Description du problème : en cours depuis plus de 48 h ou non réparé */}
            {reparation.observationClient?.texte && (
              <div style={{
                marginTop: "16px", padding: "12px 14px", textAlign: "start",
                background: "#fffbeb", border: "1px solid #fde68a", borderRadius: "12px",
              }}>
                <div style={{ fontSize: "12px", fontWeight: "700", color: "#92400e", marginBottom: "4px" }}>
                  📝 Description du problème
                </div>
                <div style={{ fontSize: "13.5px", color: "#78350f", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {reparation.observationClient.texte}
                </div>
                {/* ✅ Le client peut écouter la description */}
                <EcouterBouton texte={reparation.observationClient.texte} />
              </div>
            )}
          </div>
        </div>

        {/* ✅ Supplément à accepter ou refuser (lien secret uniquement) */}
        {token && !reparation.restreint && (
          <DemandesAccord token={token} demandes={reparation.demandes} reponses={reparation.reponses}
            acompte={reparation.acompte} prixTotal={reparation.prixTotal} onMaj={setReparation} onRecharger={relire} />
        )}

        {/* APPAREIL */}
        <div style={{
          background: "white", padding: "20px",
          borderRadius: "20px", marginBottom: "16px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}>
          <h3 style={{
            fontSize: "12.5px", fontWeight: "700", color: "#374151",
            margin: "0 0 14px 0", textTransform: "uppercase",
            letterSpacing: "0.5px", display: "flex", alignItems: "center", gap: "8px",
          }}>
            <FaTools size={12} /> Appareil
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Row label="Type" value={reparation.objet} />
            <Row label="Catégorie" value={reparation.categorie} />
            {/* ✅ CORRECTION : marque et modele sont des STRINGS renvoyées par l'API */}
            <Row label="Marque" value={reparation.marque || "-"} />
            <Row label="Modèle" value={reparation.modele || "-"} />
          </div>
        </div>

        {/* PANNE (lien secret uniquement) */}
        {!reparation.restreint && <div style={{
          background: "white", padding: "20px",
          borderRadius: "20px", marginBottom: "16px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}>
          <h3 style={{
            fontSize: "12.5px", fontWeight: "700", color: "#374151",
            margin: "0 0 14px 0", textTransform: "uppercase",
            letterSpacing: "0.5px", display: "flex", alignItems: "center", gap: "8px",
          }}>
            <FaExclamationTriangle size={12} /> Panne signalée
          </h3>

          <div style={{
  padding: "14px 16px", background: "#fef3c7",
  borderRadius: "10px", borderLeft: "4px solid #f59e0b",
  fontSize: "14px", color: "#78350f", fontWeight: "600",
  marginBottom: "12px",
}}>
  {/* ✅ Multi-pannes formatées */}
  {formatPannes(reparation.panneType)}
</div>

          {/* Description : affichée en haut uniquement si en cours > 48 h ou non réparé */}
        </div>}

        {/* DATES */}
        <div style={{
          background: "white", padding: "20px",
          borderRadius: "20px", marginBottom: "16px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}>
          <h3 style={{
            fontSize: "12.5px", fontWeight: "700", color: "#374151",
            margin: "0 0 14px 0", textTransform: "uppercase",
            letterSpacing: "0.5px", display: "flex", alignItems: "center", gap: "8px",
          }}>
            <FaCalendarAlt size={12} /> Dates
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Row label="Reçu le" value={formatDate(reparation.dateReception)} />
            {reparation.datePrevisionnelle && (
              <Row label="Prévu le" value={formatDate(reparation.datePrevisionnelle)} />
            )}
            {reparation.dateFinReelle && (
              <Row label="Réparé le" value={formatDate(reparation.dateFinReelle)} success />
            )}
            {reparation.dateLivraison && (
              <Row label="Livré le" value={formatDate(reparation.dateLivraison)} success />
            )}
          </div>
        </div>

        {/* PAIEMENT (lien secret uniquement) */}
        {!reparation.restreint && <div style={{
          background: "white", padding: "20px",
          borderRadius: "20px", marginBottom: "16px",
          boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
        }}>
          <h3 style={{
            fontSize: "12.5px", fontWeight: "700", color: "#374151",
            margin: "0 0 14px 0", textTransform: "uppercase",
            letterSpacing: "0.5px", display: "flex", alignItems: "center", gap: "8px",
          }}>
            <FaMoneyBillWave size={12} /> Paiement
          </h3>

          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <Row label="Prix de base" value={formatMoney(reparation.prix)} />

            {reparation.imprevusAcceptes?.length > 0 && (
              <div style={{
                padding: "12px 14px", background: "#d1fae5",
                borderRadius: "10px", border: "1px solid #05966930",
              }}>
                <div style={{
                  fontSize: "10.5px", fontWeight: "700", color: "#059669",
                  textTransform: "uppercase", letterSpacing: "0.3px",
                  marginBottom: "8px",
                }}>
                  ✅ Imprévus acceptés
                </div>
                {reparation.imprevusAcceptes.map((imp, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between",
                    fontSize: "12.5px", color: "#065f46",
                    marginBottom: i < reparation.imprevusAcceptes.length - 1 ? "4px" : 0,
                  }}>
                    <span>• {imp.description}</span>
                    <strong>+ {formatMoney(imp.prix)}</strong>
                  </div>
                ))}
              </div>
            )}

            {reparation.imprevusEnAttente > 0 && (
              <div style={{
                padding: "10px 14px", background: "#fef3c7",
                borderRadius: "10px", border: "1px solid #f59e0b30",
                fontSize: "12px", color: "#92400e", fontWeight: "600",
                display: "flex", alignItems: "center", gap: "8px",
              }}>
                <FaClock size={11} />
                {reparation.imprevusEnAttente} imprévu(s) en attente de validation
              </div>
            )}

            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", padding: "12px 14px",
              background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
              borderRadius: "10px", marginTop: "4px",
            }}>
              <span style={{
                fontSize: "11px", fontWeight: "700", color: "white",
                textTransform: "uppercase", letterSpacing: "0.5px",
                opacity: 0.9,
              }}>
                💰 Prix total
              </span>
              <strong style={{ fontSize: "18px", fontWeight: "800", color: "white" }}>
                {formatMoney(reparation.prixTotal)}
              </strong>
            </div>

            <Row label="Acompte versé" value={`− ${formatMoney(reparation.acompte)}`} success />

            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "center", padding: "14px 16px",
              background: reparation.reste > 0 ? "#fee2e2" : "#d1fae5",
              borderRadius: "12px",
              border: reparation.reste > 0 ? "1px solid #dc262640" : "1px solid #05966940",
            }}>
              <span style={{
                fontSize: "11.5px", fontWeight: "700",
                color: reparation.reste > 0 ? "#dc2626" : "#059669",
                textTransform: "uppercase", letterSpacing: "0.3px",
              }}>
                Reste à payer
              </span>
              <strong style={{
                fontSize: "18px", fontWeight: "800",
                color: reparation.reste > 0 ? "#dc2626" : "#059669",
              }}>
                {formatMoney(reparation.reste)}
              </strong>
            </div>
          </div>
        </div>}

        {/* BOUTIQUE */}
        {reparation.boutique && (
          <div style={{
            background: "white", padding: "16px 20px", borderRadius: "20px", marginBottom: "16px",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)", fontSize: "13px", color: "#374151",
          }}>
            <b>{reparation.boutique.nom}</b>
            {reparation.boutique.adresse && <div style={{ color: "#6b7280" }}>{reparation.boutique.adresse}</div>}
            {reparation.boutique.telephone && (
              <a href={`tel:${reparation.boutique.telephone}`} style={{ color: "var(--primary)", fontWeight: 600 }}>
                📞 {reparation.boutique.telephone}
              </a>
            )}
          </div>
        )}
        {/* FOOTER */}
        <div style={{
          textAlign: "center", padding: "20px",
          fontSize: "12px", color: "#94a3b8",
        }}>
          <p style={{ margin: 0 }}>
            Dernière mise à jour : {formatDateTime(reparation.updatedAt)}
          </p>
          <p style={{ margin: "6px 0 0" }}>
            Cette page est mise à jour automatiquement
          </p>
        </div>

      </div>
    </div>
  );
};

// ✅ Petit composant ligne
const Row = ({ label, value, mono, success }) => (
  <div style={{
    display: "flex", justifyContent: "space-between",
    alignItems: "center", padding: "6px 0",
  }}>
    <span style={{ fontSize: "12.5px", color: "#6b7280", fontWeight: "500" }}>
      {label}
    </span>
    <span style={{
      fontSize: "13px",
      color: success ? "#059669" : "#1f2937",
      fontWeight: "600",
      fontFamily: mono ? "monospace" : "inherit",
      textAlign: "right",
      maxWidth: "60%",
      wordBreak: "break-word",
    }}>
      {value || "-"}
    </span>
  </div>
);

export default SuiviPublic;