// ✅ §3.1 Droit de voir les coûts d'achat (même règle que le serveur : utils/droitsCouts.js du backend).
// Le serveur retire déjà ces champs ; l'écran cache en plus les colonnes et champs devenus vides.
export const DROITS_COUTS = ["voir_marges", "statistiques", "rapports", "rapport_commercial", "achats", "depenses", "stock_modifier_tout"];
/** hasPermission (AuthContext) : vrai pour l'administrateur. */
export const peutVoirCouts = (hasPermission) => DROITS_COUTS.some((d) => hasPermission(d));
