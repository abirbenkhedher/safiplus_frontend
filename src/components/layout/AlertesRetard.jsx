import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaBell,
  FaExclamationTriangle,
  FaTimes,
  FaChevronRight,
} from "react-icons/fa";
import { useReparationsEnRetard } from "../../hooks/useReparationsEnRetard";
import { saveRetardMode } from "../../utils/filterStorage";
const AlertesRetard = ({ onCount }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth <= 640 : false
  );
  const panelRef = useRef(null);
  const buttonRef = useRef(null);
  const navigate = useNavigate();

  const { reparationsEnRetard, count } = useReparationsEnRetard();

  // ✅ Total de la cloche unique du téléphone (GroupeNotifications)
  useEffect(() => { onCount?.(count); }, [count, onCount]);

  // ✅ Détecter le mobile en temps réel
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 640);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // ✅ Fermer au clic extérieur (souris + tactile)
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        panelRef.current &&
        !panelRef.current.contains(e.target) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // ✅ Fermer avec Échap
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    if (isOpen) window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen]);

  // ✅ Bloquer le scroll du body quand ouvert sur mobile
  useEffect(() => {
    if (isOpen && isMobile) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [isOpen, isMobile]);

  const handleClickAlerte = (reparationId) => {
    setIsOpen(false);
    navigate(`/reparations/${reparationId}`);
  };

  if (count === 0) return null;

  // ✅ Styles dynamiques selon mobile/desktop
  const panelStyles = isMobile
    ? {
        // 📱 MOBILE : plein largeur, centré, ancré sous le header
        position: "fixed",
        top: "calc(var(--header-height) + 8px)",
        left: "8px",
        right: "8px",
        width: "auto",
        maxHeight: "calc(100dvh - var(--header-height) - 16px)",
        background: "var(--surface)",
        borderRadius: "16px",
        boxShadow: "0 12px 32px rgba(0,0,0,0.2)",
        border: "1px solid var(--gray-200)",
        overflow: "hidden",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        animation: "slideDown 200ms ease-out",
      }
    : {
        // 💻 DESKTOP : ancré à droite du bouton
        position: "absolute",
        top: "calc(100% + 10px)",
        right: 0,
        width: "380px",
        maxWidth: "calc(100vw - 32px)",
        background: "var(--surface)",
        borderRadius: "16px",
        boxShadow: "0 12px 32px rgba(0,0,0,0.15)",
        border: "1px solid var(--gray-200)",
        overflow: "hidden",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        maxHeight: "520px",
        animation: "slideDown 200ms ease-out",
      };

  return (
    <div style={{ position: "relative" }}>
      {/* BOUTON CLOCHE */}
      <button
        ref={buttonRef}
        className="header-notif-btn"
        onClick={() => setIsOpen(!isOpen)}
        title={`${count} réparation(s) en retard`}
        style={{
          position: "relative",
          width: "42px",
          height: "42px",
          borderRadius: "12px",
          border: "none",
          background: isOpen
            ? "linear-gradient(135deg, #ef4444, #dc2626)"
            : "linear-gradient(135deg, var(--alerte-fond), var(--alerte-fond-2))",
          color: isOpen ? "white" : "var(--alerte-texte)",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "18px",
          boxShadow: isOpen
            ? "0 6px 16px rgba(239, 68, 68, 0.4)"
            : "0 2px 8px rgba(239, 68, 68, 0.15)",
          transition: "all 200ms ease",
          animation: !isOpen ? "bellShake 3s ease-in-out infinite" : "none",
        }}
      >
        <FaBell />
        <span className="header-notif-libelle">Réparations en retard</span>

        {/* BADGE COMPTEUR */}
        <span
          className="header-notif-badge"
          style={{
            position: "absolute",
            top: "-6px",
            right: "-6px",
            minWidth: "20px",
            height: "20px",
            borderRadius: "10px",
            background: "#dc2626",
            color: "white",
            fontSize: "11px",
            fontWeight: "800",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 5px",
            border: "2px solid var(--surface)",
            boxShadow: "0 2px 6px rgba(0,0,0,0.2)",
            animation: "badgePulse 1.5s ease-in-out infinite",
          }}
        >
          {count > 9 ? "9+" : count}
        </span>
      </button>

      {/* OVERLAY MOBILE (fond sombre derrière) */}
      {isOpen && isMobile && (
        <div
          onClick={() => setIsOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.4)",
            zIndex: 9998,
            animation: "fadeIn 200ms ease-out",
          }}
        />
      )}

      {/* PANNEAU DÉROULANT */}
      {isOpen && (
        <div ref={panelRef} style={panelStyles}>
          {/* HEADER */}
          <div
            style={{
              padding: "16px 18px",
              background: "linear-gradient(135deg, var(--alerte-fond-2), var(--alerte-fond))",
              borderBottom: "1px solid var(--alerte-bord)",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "linear-gradient(135deg, #ef4444, #dc2626)",
                color: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                flexShrink: 0,
              }}
            >
              <FaExclamationTriangle />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: "13px",
                  fontWeight: "800",
                  color: "var(--alerte-texte-fort)",
                }}
              >
                Alertes de délai
              </div>
              <div
                style={{
                  fontSize: "11.5px",
                  color: "var(--alerte-texte)",
                  fontWeight: "600",
                }}
              >
                {count} réparation(s) en retard (+48h)
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              style={{
                width: "28px",
                height: "28px",
                borderRadius: "6px",
                border: "none",
                background: "var(--surface)",
                color: "var(--alerte-texte-fort)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <FaTimes size={12} />
            </button>
          </div>

          {/* LISTE DES ALERTES — scrollable */}
          <div
            style={{
              flex: 1,
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
              minHeight: 0,
            }}
          >
            {reparationsEnRetard.map((rep) => (
              <div
                key={rep._id}
                onClick={() => handleClickAlerte(rep._id)}
                style={{
                  padding: "14px 18px",
                  borderBottom: "1px solid var(--gray-100)",
                  cursor: "pointer",
                  transition: "all 150ms ease",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  background: "var(--surface)",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--alerte-fond)";
                  e.currentTarget.style.paddingLeft = "22px";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "var(--surface)";
                  e.currentTarget.style.paddingLeft = "18px";
                }}
              >
                {/* Indicateur */}
                <div
                  style={{
                    width: "40px",
                    height: "40px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, var(--alerte-fond-2), var(--alerte-fond))",
                    border: "1px solid var(--alerte-bord)",
                    color: "var(--alerte-texte)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "16px",
                    flexShrink: 0,
                  }}
                >
                  <FaExclamationTriangle />
                </div>

                {/* Infos */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      marginBottom: "3px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span
                      style={{
                        fontFamily: "monospace",
                        fontSize: "12.5px",
                        fontWeight: "800",
                        color: "var(--alerte-texte-fort)",
                      }}
                    >
                      {rep.numero}
                    </span>
                    <span
                      style={{
                        padding: "1px 7px",
                        borderRadius: "8px",
                        background: "#dc2626",
                        color: "white",
                        fontSize: "9.5px",
                        fontWeight: "700",
                        letterSpacing: "0.3px",
                      }}
                    >
                      +{rep.depassement}h
                    </span>
                  </div>
                  {/* ✅ Plus d'objets — ce sont des strings */}
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--gray-700)",
                      fontWeight: "600",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {rep.marque} {rep.modele} — {rep.client}
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "var(--alerte-texte)",
                      fontWeight: "600",
                      marginTop: "2px",
                    }}
                  >
                    En cours depuis {rep.label}
                  </div>
                </div>

                <FaChevronRight
                  size={12}
                  style={{ color: "var(--alerte-texte)", flexShrink: 0 }}
                />
              </div>
            ))}
          </div>


          {/* FOOTER — toujours visible */}
          <div
            style={{
              padding: "12px 18px",
              background: "var(--gray-50)",
              borderTop: "1px solid var(--gray-200)",
              textAlign: "center",
              flexShrink: 0,
            }}
          >

<button
  onClick={() => {
    setIsOpen(false);
    // ✅ Sauvegarde le mode retard AVANT de naviguer
    //    (import normal : avant, un chargement à la volée pouvait échouer en silence en production)
    saveRetardMode(true);
    navigate("/reparations?retard=1");
  }}
  style={{
    background: "none", border: "none", color: "var(--primary)",
    fontSize: "12px", fontWeight: "700", cursor: "pointer",
    display: "inline-flex", alignItems: "center", gap: "6px",
    padding: "6px 12px", borderRadius: "8px",
  }}
>
  Voir toutes les réparations en retard →
</button>
          </div>

        </div>
      )}
    </div>
  );
};

export default AlertesRetard;