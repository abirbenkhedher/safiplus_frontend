// ============================================================
// ✅ Client impatient (popup des retards) — dessin SVG original animé en CSS
// niveau 1 : retard < 3 jours      → impatient (tapote du pied, regarde sa montre)
// niveau 2 : retard 3 à 5 jours    → agacé (sourcils froncés, petit tremblement)
// niveau 3 : retard ≥ 5 jours      → énervé (marques d'agacement, tremblement plus net)
// Reste professionnel : pas de cris ni de geste agressif.
// Animations coupées si l'appareil demande moins d'animations (accessibilité).
// ============================================================

const BULLES = {
  1: "Toujours pas prêt ?",
  2: "Ça fait des jours que j'attends…",
  3: "C'est beaucoup trop long !",
};

const ClientImpatient = ({ niveau = 1 }) => {
  const n = [1, 2, 3].includes(niveau) ? niveau : 1;
  // Sourcils : plus inclinés quand l'agacement monte
  const pente = { 1: 1.5, 2: 3, 3: 4.5 }[n];
  // Bouche : de « pincée » à « franchement mécontente »
  const bouche = {
    1: "M45 45 L55 45",
    2: "M45 46 Q50 43.5 55 46",
    3: "M44.5 47 Q50 42.5 55.5 47",
  }[n];

  return (
    <div className={`ci ci-n${n}`} aria-hidden="true">
      <svg className="ci-svg" viewBox="0 0 100 130" width="100%" height="100%">
        <g className="ci-corps">
          {/* Jambe gauche (fixe) */}
          <rect x="39" y="90" width="9" height="28" rx="3" fill="#334155" />
          <ellipse cx="42" cy="120" rx="8" ry="4" fill="#1e293b" />
          {/* Jambe droite + pied qui tapote */}
          <rect x="52" y="90" width="9" height="28" rx="3" fill="#334155" />
          <g className="ci-pied">
            <ellipse cx="59" cy="120" rx="8" ry="4" fill="#1e293b" />
          </g>

          {/* Buste (chemise) */}
          <rect x="31" y="56" width="38" height="40" rx="11" fill="#4361ee" />
          <path d="M44 56 L50 64 L56 56" fill="#e2e8f0" />

          {/* Bras croisés + montre */}
          {/* Bras croisés (deux avant-bras en X) + mains + montre */}
          <rect x="29" y="67" width="40" height="9" rx="4.5" fill="#2f45c4" transform="rotate(10 49 71.5)" />
          <rect x="31" y="67" width="40" height="9" rx="4.5" fill="#3a53d8" transform="rotate(-10 51 71.5)" />
          <circle cx="68" cy="75" r="4" fill="#f2c094" />
          <circle cx="32" cy="75" r="4" fill="#f2c094" />
          <rect x="36" y="70.5" width="8" height="5" rx="1.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="0.8" transform="rotate(-10 40 73)" />
          <circle className="ci-cadran" cx="40" cy="73" r="1.3" fill="#ef4444" />

          {/* Tête (s'incline pour regarder la montre) */}
          <g className="ci-tete">
            <circle cx="50" cy="38" r="16" fill="#f2c094" />
            <path d="M34 36 Q35 20 50 21 Q65 20 66 36 Q61 27 50 28 Q39 27 34 36 Z" fill="#3b2a20" />
            <circle cx="34.5" cy="39" r="2.6" fill="#e8ab7c" />
            <circle cx="65.5" cy="39" r="2.6" fill="#e8ab7c" />
            {/* Sourcils froncés */}
            <path d={`M40 ${32 - pente / 2} L47 ${32 + pente / 2}`} stroke="#2b1d16" strokeWidth="2" strokeLinecap="round" />
            <path d={`M60 ${32 - pente / 2} L53 ${32 + pente / 2}`} stroke="#2b1d16" strokeWidth="2" strokeLinecap="round" />
            {/* Yeux (descendent vers la montre) */}
            <g className="ci-yeux">
              <circle cx="44" cy="37.5" r="1.8" fill="#0f172a" />
              <circle cx="56" cy="37.5" r="1.8" fill="#0f172a" />
            </g>
            <path d={bouche} stroke="#7c2d12" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </g>

          {/* Marques d'agacement (niveau 3) */}
          {n === 3 && (
            <g className="ci-agace" stroke="#dc2626" strokeWidth="2" strokeLinecap="round">
              <path d="M70 18 L76 14" />
              <path d="M72 24 L79 23" />
              <path d="M68 12 L70 6" />
            </g>
          )}
        </g>
      </svg>
      <div className="ci-bulle">{BULLES[n]}</div>

      <style>{`
        .ci { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .ci-svg { width: 84px; height: 109px; flex-shrink: 0; overflow: visible; }
        .ci-bulle {
          position: relative; padding: 8px 12px; border-radius: 12px; font-size: 13px; font-weight: 700;
          background: var(--surface, #fff); color: var(--gray-800, #1f2937);
          border: 2px solid #f59e0b; box-shadow: 0 4px 12px rgba(15,23,42,0.12);
          animation: ciBulle 600ms ease-out 400ms both;
        }
        .ci-bulle::before {
          content: ""; position: absolute; left: -9px; top: 50%; margin-top: -7px;
          border-width: 7px 9px 7px 0; border-style: solid; border-color: transparent #f59e0b transparent transparent;
        }
        .ci-n2 .ci-bulle { border-color: #f97316; }
        .ci-n2 .ci-bulle::before { border-right-color: #f97316; }
        .ci-n3 .ci-bulle { border-color: #dc2626; color: #b91c1c; }
        .ci-n3 .ci-bulle::before { border-right-color: #dc2626; }

        .ci-pied { transform-box: fill-box; transform-origin: 20% 80%; animation: ciTape 0.55s ease-in-out infinite; }
        .ci-tete { transform-box: fill-box; transform-origin: 50% 90%; animation: ciMontre 4s ease-in-out infinite; }
        .ci-yeux { animation: ciYeux 4s ease-in-out infinite; }
        .ci-cadran { animation: ciCadran 1s steps(2) infinite; }
        .ci-n2 .ci-corps { animation: ciTremble 2s ease-in-out infinite; }
        .ci-n3 .ci-corps { animation: ciTremble3 2s ease-in-out infinite; }
        .ci-n3 .ci-pied { animation-duration: 0.4s; }
        .ci-agace { animation: ciAgace 0.8s ease-in-out infinite; }

        @keyframes ciTape { 0%, 100% { transform: rotate(0deg); } 50% { transform: rotate(-16deg); } }
        @keyframes ciMontre {
          0%, 55%, 100% { transform: rotate(0deg) translateY(0); }
          65%, 85% { transform: rotate(-8deg) translateY(2px); }
        }
        @keyframes ciYeux { 0%, 55%, 100% { transform: translate(0, 0); } 65%, 85% { transform: translate(-1px, 1.5px); } }
        @keyframes ciCadran { 0% { opacity: 1; } 100% { opacity: 0.2; } }
        @keyframes ciTremble {
          0%, 80%, 100% { transform: translateX(0); }
          84% { transform: translateX(-1.2px); } 88% { transform: translateX(1.2px); }
          92% { transform: translateX(-1px); } 96% { transform: translateX(1px); }
        }
        @keyframes ciTremble3 {
          0%, 70%, 100% { transform: translateX(0); }
          74% { transform: translateX(-2px); } 78% { transform: translateX(2px); }
          82% { transform: translateX(-2px); } 86% { transform: translateX(2px); }
          90% { transform: translateX(-1px); } 94% { transform: translateX(1px); }
        }
        @keyframes ciAgace { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.35; transform: scale(0.9); } }
        @keyframes ciBulle { 0% { opacity: 0; transform: scale(0.6); } 70% { transform: scale(1.05); } 100% { opacity: 1; transform: scale(1); } }
        .ci-agace { transform-box: fill-box; transform-origin: center; }

        @media (max-width: 480px) {
          .ci-svg { width: 62px; height: 81px; }
          .ci-bulle { font-size: 12px; padding: 6px 10px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ci-pied, .ci-tete, .ci-yeux, .ci-cadran, .ci-corps, .ci-agace, .ci-bulle { animation: none !important; }
        }
      `}</style>
    </div>
  );
};

export default ClientImpatient;
