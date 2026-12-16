// src/utils/filterStorage.js
import { viderFiltresMemoire } from "./filtresMemoire";

const FILTERS_KEY = "reparations_filters";
const RETARD_MODE_KEY = "reparations_retard_mode";
const REFRESH_FLAG = "reparations_refresh_flag";

// ============================================================
// ✅ Appelé UNE SEULE FOIS dans App.js
//    Pose un flag AVANT le refresh / fermeture d'onglet
// ============================================================
export const setupRefreshDetection = () => {
  window.addEventListener("beforeunload", () => {
    try {
      sessionStorage.setItem(REFRESH_FLAG, "1");
    } catch {
      // silently fail
    }
  });
};

// ============================================================
// ✅ Vérifie si on vient de faire un refresh
//    - Si oui → efface le flag et retourne true
//    - Sinon → retourne false
// ============================================================
const consumeRefreshFlag = () => {
  try {
    // ✅ Rechargement automatique (nouvelle version) : ce n'est pas un F5, on garde les filtres
    if (sessionStorage.getItem("reparations_rechargement_auto") === "1") {
      sessionStorage.removeItem("reparations_rechargement_auto");
      sessionStorage.removeItem(REFRESH_FLAG);
      return false;
    }
    if (sessionStorage.getItem(REFRESH_FLAG) === "1") {
      sessionStorage.removeItem(REFRESH_FLAG);
      return true;
    }
    return false;
  } catch {
    return false;
  }
};

// ============================================================
// ✅ Chargement des filtres
//    - Si refresh → efface filtres + mode retard
//    - Sinon → restaure ce qui était sauvegardé
// ============================================================
export const loadFilters = (defaultFilters) => {
  try {
    if (consumeRefreshFlag()) {
      sessionStorage.removeItem(FILTERS_KEY);
      sessionStorage.removeItem(RETARD_MODE_KEY);
      return defaultFilters;
    }

    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (!raw) return defaultFilters;

    const parsed = JSON.parse(raw);
    return { ...defaultFilters, ...parsed };
  } catch {
    return defaultFilters;
  }
};

// ============================================================
// ✅ Sauvegarde des filtres
// ============================================================
export const saveFilters = (filters) => {
  try {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
  } catch {
    // silently fail
  }
};

// ============================================================
// ✅ Effacement des filtres (reset manuel ou déconnexion)
// ============================================================
export const clearFilters = () => {
  viderFiltresMemoire(); // ✅ filtres des autres listes (déconnexion / autre compte)
  try {
    sessionStorage.removeItem(FILTERS_KEY);
    sessionStorage.removeItem(RETARD_MODE_KEY);
    sessionStorage.removeItem(REFRESH_FLAG);
  } catch {
    // silently fail
  }
};

/** ✅ « Effacer » de la page Réparations : ses filtres seulement (pas ceux des autres pages). */
export const clearReparationsFilters = () => {
  try {
    sessionStorage.removeItem(FILTERS_KEY);
    sessionStorage.removeItem(RETARD_MODE_KEY);
  } catch {
    // silently fail
  }
};

// ============================================================
// ✅ Mode "Réparations en retard"
// ============================================================
export const saveRetardMode = (isRetard) => {
  try {
    if (isRetard) {
      sessionStorage.setItem(RETARD_MODE_KEY, "1");
    } else {
      sessionStorage.removeItem(RETARD_MODE_KEY);
    }
  } catch {
    // silently fail
  }
};

export const loadRetardMode = () => {
  try {
    return sessionStorage.getItem(RETARD_MODE_KEY) === "1";
  } catch {
    return false;
  }
};