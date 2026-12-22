import apiClient from "./client";

// ============================================================
// ✅ Module atelier (cahier des charges V1.1)
// Les validations envoient une clé d'idempotence (évite les doubles
// validations en cas de réseau instable / double clic).
// ============================================================
const newKey = () =>
  (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const idem = (key = newKey()) => ({ headers: { "Idempotency-Key": key } });

// Paramètres de la boutique
export const getParametresAtelier = () => apiClient.get("/atelier/parametres");
export const updateParametresAtelier = (data) => apiClient.put("/atelier/parametres", data);

// Fournisseurs
export const getFournisseurs = (params) => apiClient.get("/atelier/fournisseurs", { params });
export const getProchaineReferenceFournisseur = () => apiClient.get("/atelier/fournisseurs/prochaine-reference");
export const createFournisseur = (data) => apiClient.post("/atelier/fournisseurs", data);
export const updateFournisseur = (id, data) => apiClient.put(`/atelier/fournisseurs/${id}`, data);
export const deleteFournisseur = (id) => apiClient.delete(`/atelier/fournisseurs/${id}`);

// Factures d'achat (dépenses de type ACHAT)
export const getDepense = (id) => apiClient.get(`/depenses/${id}`);
export const validerDepense = async (id, key) => {
  try {
    return await apiClient.post(`/depenses/${id}/validate`, {}, idem(key));
  } catch (e) {
    // ✅ §3.4 Facture d'achat qui ressemble à une facture déjà validée : confirmation explicite
    if (e?.response?.data?.code !== "FACTURE_DOUBLON") throw e;
    const { confirmer } = await import("../utils/dialog");
    if (!(await confirmer({ title: "Facture déjà saisie ?", message: e.response.data.message, confirmText: "Oui, c'est une autre facture", variant: "danger" }))) throw e;
    return apiClient.post(`/depenses/${id}/validate`, { confirmerDoublon: true }, idem());
  }
};
export const annulerDepense = (id, motif) => apiClient.post(`/depenses/${id}/annuler`, { motif }, idem());
export const uploadPieceJointe = (id, file) => {
  const fd = new FormData();
  fd.append("fichier", file);
  return apiClient.post(`/depenses/${id}/pieces-jointes`, fd, { headers: { "Content-Type": "multipart/form-data" } });
};
export const openPieceJointe = async (id, pjId) => {
  const r = await apiClient.get(`/depenses/${id}/pieces-jointes/${pjId}`, { responseType: "blob" });
  window.open(URL.createObjectURL(r.data), "_blank");
};

// Stock : coût, transferts, inventaire
export const getCoutArticle = (id) => apiClient.get(`/stock/${id}/cout`);
export const transfertStock = (data) => apiClient.post("/stock/transfert", data, idem());
// ✅ Articles de la boutique « De » d'un transfert (autre boutique accessible)
export const getArticlesTransfert = (boutique) => apiClient.get("/stock/transfert/articles", { params: { boutique } });
export const inventaireStock = (data) => apiClient.post("/stock/inventaire", data, idem());

// Rémunération
export const getMaRemuneration = (params) => apiClient.get("/remuneration/me", { params });
export const getReparateurs = () => apiClient.get("/remuneration/reparateurs");
export const getSoldes = (params) => apiClient.get("/remuneration/summary", { params });
export const getRegles = (params) => apiClient.get("/remuneration/regles", { params });
export const getChevauchementsRegles = () => apiClient.get("/remuneration/regles/chevauchements");
export const createRegle = (data) => apiClient.post("/remuneration/regles", data);
export const updateRegle = (id, data) => apiClient.put(`/remuneration/regles/${id}`, data);
export const deleteRegle = (id) => apiClient.delete(`/remuneration/regles/${id}`);
export const getContrats = (params) => apiClient.get("/remuneration/contrats", { params });
export const createContrat = (data) => apiClient.post("/remuneration/contrats", data);
export const terminerContrat = (id, validTo) => apiClient.post(`/remuneration/contrats/${id}/terminer`, { validTo });
export const getCommissions = (params) => apiClient.get("/remuneration/commissions", { params });
export const calculerCommissions = (data) => apiClient.post("/remuneration/commissions/calculate", data, idem());
export const validerCommissions = (data) => apiClient.post("/remuneration/commissions/valider", data, idem());
// ✅ Historique des primes et commissions + corrections (complément cahier des charges §1.3 / §1.4)
export const getHistoriqueRemuneration = (params) => apiClient.get("/remuneration/historique", { params });
export const modifierCommission = (id, data) => apiClient.put(`/remuneration/commissions/${id}`, data);
export const changerMoisCommission = (id, data) => apiClient.post(`/remuneration/commissions/${id}/changer-mois`, data);
export const supprimerCommission = (id, motif) => apiClient.delete(`/remuneration/commissions/${id}`, { data: { motif } });
export const annulerCommission = (id, motif) => apiClient.post(`/remuneration/commissions/${id}/annuler`, { motif }, idem());
export const getEcritures = (params) => apiClient.get("/remuneration/ecritures", { params });
export const createEcriture = (data) => apiClient.post("/remuneration/ecritures", data, idem());
export const supprimerEcriture = (id, motif) => apiClient.delete(`/remuneration/ecritures/${id}`, { data: { motif } }); // ✅ supprimer une prime
export const annulerEcriture = (id, motif) => apiClient.post(`/remuneration/ecritures/${id}/annuler`, { motif }, idem());
// ✅ Primes sur bénéfice (famille, vente occasion ou total)
export const getApercuPrimeBenefice = (params) => apiClient.get("/remuneration/primes-benefice/apercu", { params });
export const createPrimesBenefice = (data, key) => apiClient.post("/remuneration/primes-benefice", data, idem(key));
export const getPaiementsReparateurs = (params) => apiClient.get("/remuneration/paiements", { params });
export const createPaiementReparateur = (data) => apiClient.post("/remuneration/paiements", data, idem());
export const annulerPaiementReparateur = (id, motif) => apiClient.post(`/remuneration/paiements/${id}/annuler`, { motif }, idem());

// Clôtures
export const getClotures = (params) => apiClient.get("/remuneration/clotures", { params });
export const getCloture = (id) => apiClient.get(`/remuneration/clotures/${id}`);
export const cloturerJour = (jour) => apiClient.post("/remuneration/clotures/jour", { jour }, idem());
export const cloturerMois = (periode) => apiClient.post("/remuneration/clotures/mois", { periode }, idem());
export const rouvrirCloture = (id, motif) => apiClient.post(`/remuneration/clotures/${id}/rouvrir`, { motif }, idem());

// Rapports
export const getDashboardAtelier = (params) => apiClient.get("/rapports/dashboard", { params });
export const getRentabiliteBoutique = (params) => apiClient.get("/rapports/rentabilite", { params });
export const getRentabiliteReparation = (id) => apiClient.get(`/rapports/reparation/${id}/rentabilite`);
export const getRapport = (nom, params) => apiClient.get(`/rapports/${nom}`, { params });
export const downloadRapport = async (nom, params) => {
  const r = await apiClient.get(`/rapports/${nom}`, { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = `rapport-${nom}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
};

// ✅ Bons de commande fournisseur (ni stock ni argent → facture d'achat brouillon)
export const getCommandesFournisseur = (params) => apiClient.get("/commandes-fournisseurs", { params });
export const createCommandeFournisseur = (data) => apiClient.post("/commandes-fournisseurs", data);
export const updateCommandeFournisseur = (id, data) => apiClient.put(`/commandes-fournisseurs/${id}`, data);
export const deleteCommandeFournisseur = (id) => apiClient.delete(`/commandes-fournisseurs/${id}`);
export const validerCommandeFournisseur = (id) => apiClient.post(`/commandes-fournisseurs/${id}/valider`);
export const annulerCommandeFournisseur = (id, motif) => apiClient.post(`/commandes-fournisseurs/${id}/annuler`, { motif });
export const facturerCommandeFournisseur = (id) => apiClient.post(`/commandes-fournisseurs/${id}/facturer`);
// ✅ Achats lot B : réceptions, dette et règlements fournisseur, retours / avoirs
export const getCommandeFournisseur = (id) => apiClient.get(`/commandes-fournisseurs/${id}`);
export const receptionnerCommande = (id, data) => apiClient.post(`/commandes-fournisseurs/${id}/receptionner`, data, idem());
export const annulerReception = (id, motif) => apiClient.post(`/achats/receptions/${id}/annuler`, { motif }, idem());
// ✅ Livraisons du mois : réception directe (sans bon de commande) et facture regroupée par fournisseur
export const getReceptionsFournisseur = (params) => apiClient.get("/achats/receptions", { params });
export const createReceptionDirecte = (data) => apiClient.post("/achats/receptions", data, idem());
export const ajouterLignesReception = (id, lignes) => apiClient.post(`/achats/receptions/${id}/lignes`, { lignes }, idem());
export const facturerReceptionsFournisseur = (receptions) => apiClient.post("/achats/receptions/facturer", { receptions }, idem());
export const getDettesFournisseurs = () => apiClient.get("/achats/dettes");
export const getDetteFournisseur = (id) => apiClient.get(`/achats/dettes/${id}`);
export const createReglementFournisseur = (data) => apiClient.post("/achats/reglements", data, idem());
export const annulerReglementFournisseur = (id, motif) => apiClient.post(`/achats/reglements/${id}/annuler`, { motif }, idem());
// ✅ Cahier V1.9 §11–17 : comptes fournisseurs, traites / chèques émis, échéances
const telechargerXlsx = async (url, params, nom) => {
  const r = await apiClient.get(url, { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = nom;
  a.click();
  URL.revokeObjectURL(a.href);
};
export const getComptesFournisseurs = (params) => apiClient.get("/achats/fournisseurs/comptes", { params });
export const getCompteFournisseur = (id, params) => apiClient.get(`/achats/fournisseurs/${id}/compte`, { params });
export const exporterReleveFournisseur = (id, params, nom = "releve-fournisseur") => telechargerXlsx(`/achats/fournisseurs/${id}/compte`, params, `${nom}.xlsx`);
export const getEcheancesFournisseurs = (params) => apiClient.get("/achats/echeances-fournisseurs", { params });
export const exporterEcheancesFournisseurs = (params) => telechargerXlsx("/achats/echeances-fournisseurs", params, "echeances-fournisseurs.xlsx");
export const getTitresFournisseurs = (params) => apiClient.get("/achats/titres", { params });
export const actionTitreFournisseur = (id, action, body = {}) => apiClient.post(`/achats/reglements/${id}/titre/${action}`, body, idem());
export const remplacerTitreFournisseur = (id, body) => apiClient.post(`/achats/reglements/${id}/remplacer`, body, idem());
export const getSuiviFactureAchat = (id) => apiClient.get(`/achats/factures/${id}/suivi`);
export const retourFournisseur = (id, data) => apiClient.post(`/achats/factures/${id}/retour`, data, idem());
// ✅ §2.3 lot 3 : proposition d'achat → bons de commande par fournisseur
export const getPropositionsAchat = (params) => apiClient.get("/achats/propositions", { params });
export const creerCommandesProposition = (lignes) => apiClient.post("/achats/propositions/commandes", { lignes }, idem());
// ✅ Achats : retours & avoirs fournisseur (onglet), pastilles des onglets
export const getAvoirsFournisseur = (params) => apiClient.get("/achats/avoirs", { params });
export const getCompteursAchats = () => apiClient.get("/achats/compteurs");
// ✅ Avance au fournisseur sur un bon de livraison pas encore facturé
export const payerAvanceReception = (id, data) => apiClient.post(`/achats/receptions/${id}/avance`, data, idem());
// ✅ Cahier V1.9 §14 : anciennes dettes fournisseur sans document
export const createAncienSoldeFournisseur = (fournisseurId, data) => apiClient.post(`/achats/fournisseurs/${fournisseurId}/anciens-soldes`, data, idem());
export const annulerAncienSoldeFournisseur = (id, motif) => apiClient.post(`/achats/anciens-soldes/${id}/annuler`, { motif }, idem());
