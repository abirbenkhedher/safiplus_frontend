import apiClient from "./client";

// ============================================================
// ✅ Gestion commerciale : documents de vente + règlements clients
// Les validations / règlements envoient une clé d'idempotence
// (pas de double facture ni de double encaissement sur double clic).
// ============================================================
const newKey = () =>
  (window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const idem = (key = newKey()) => ({ headers: { "Idempotency-Key": key } });

// Documents
export const getParametresVente = () => apiClient.get("/ventes/parametres");
export const getDocuments = (params) => apiClient.get("/ventes", { params });
export const getDocument = (id) => apiClient.get(`/ventes/${id}`);
export const createDocument = (data) => apiClient.post("/ventes", data);
export const updateDocument = (id, data) => apiClient.put(`/ventes/${id}`, data);
export const deleteDocument = (id) => apiClient.delete(`/ventes/${id}`);
export const changerCommercial = (id, commercial) => apiClient.put(`/ventes/${id}/commercial`, { commercial });
// body (avoir / bon de retour) : { remboursement: { mode } } → l'argent sort tout de suite
export const validerDocument = (id, body = {}) => apiClient.post(`/ventes/${id}/valider`, body, idem());
export const statutDevis = (id, statut) => apiClient.post(`/ventes/${id}/statut`, { statut });
export const annulerDocument = (id, motif) => apiClient.post(`/ventes/${id}/annuler`, { motif }, idem());
export const transformerDocument = (id, type) => apiClient.post(`/ventes/${id}/transformer`, { type });
// ✅ Commande partiellement livrée / facturée : le reste est abandonné
export const solderDocument = (id, motif) => apiClient.post(`/ventes/${id}/solder`, { motif }, idem());
// nature : "avoir" (argent seul) | "retour" (bon de retour : stock + argent)
export const creerAvoir = (id, nature = "avoir") => apiClient.post(`/ventes/${id}/avoir`, { nature });
// ✅ Créés ET validés en une fois
export const avoirRapide = (id, body) => apiClient.post(`/ventes/${id}/avoir-rapide`, body, idem());
export const retourRapide = (body, key) => apiClient.post("/ventes/retour", body, idem(key));
// ✅ Échange au comptoir (retour + nouveau ticket) ; apercu : montants sans rien enregistrer
export const echangeComptoir = (body, key) => apiClient.post("/ventes/echange", body, idem(key));
export const apercuEchange = (body) => apiClient.post("/ventes/echange", { ...body, apercu: true });
export const getNombreAValider = () => apiClient.get("/ventes/a-valider/nombre");
export const creerDepuis = (data) => apiClient.post("/ventes/depuis", data);
export const getAFacturer = (client) => apiClient.get("/ventes/a-facturer", { params: { client } });
export const getDocumentsReparation = (id) => apiClient.get(`/ventes/reparation/${id}`);

// Vente comptoir (la clé d'idempotence est fixée par vente : un double clic ne crée pas deux tickets)
export const getArticlesComptoir = (search) => apiClient.get("/ventes/comptoir/articles", { params: { search } });
// ✅ Grille de la caisse : articles les plus vendus (complétée par les autres articles en stock)
export const getFavorisComptoir = () => apiClient.get("/ventes/comptoir/favoris");
// ✅ Grille choisie par la boutique (ordre conservé, vide permis) ; automatique = plus vendus
export const setGrilleComptoir = (articles, automatique = false) => apiClient.put("/ventes/comptoir/grille", { articles, automatique });
export const venteComptoir = (data, key) => apiClient.post("/ventes/comptoir", data, idem(key));
export const getComptoirJour = (params) => apiClient.get("/ventes/comptoir/jour", { params });
export const nouvelleCleVente = () => newKey();

// Règlements
export const getReglements = (params) => apiClient.get("/reglements", { params });
export const createReglement = (data) => apiClient.post("/reglements", data, idem());
export const affecterReglement = (id, data) => apiClient.post(`/reglements/${id}/affecter`, data, idem());
export const annulerReglement = (id, motif) => apiClient.post(`/reglements/${id}/annuler`, { motif }, idem());
export const etatCheque = (id, etat, extra = {}) => apiClient.post(`/reglements/${id}/cheque`, { etat, ...extra }, idem());
// ✅ Cahier V1.9 §6 : portefeuille des traites / chèques et remplacement d'un titre
export const getTitres = (params) => apiClient.get("/reglements/titres", { params });
export const remplacerTitre = (id, body) => apiClient.post(`/reglements/${id}/remplacer`, body, idem());
// ✅ Cahier V1.9 §8–10 : compte client (portée boutique), relevé Excel, échéances clients
const telechargerExcel = async (url, params, nom) => {
  const r = await apiClient.get(url, { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = nom;
  a.click();
  URL.revokeObjectURL(a.href);
};
export const getCompteClient = (id, params) => apiClient.get(`/clients/${id}/compte`, { params });
export const exporterReleveClient = (id, params, nom = "releve-client") => telechargerExcel(`/clients/${id}/compte`, params, `${nom}.xlsx`);
export const getEcheancesClients = (params) => apiClient.get("/reglements/echeances-clients", { params });
export const exporterEcheancesClients = (params) => telechargerExcel("/reglements/echeances-clients", params, "echeances-clients.xlsx");
export const getFacturesImpayees = (client) => apiClient.get("/reglements/impayees", { params: { client } });
export const getReleve = (clientId) => apiClient.get(`/reglements/releve/${clientId}`);
export const getSolde = (clientId) => apiClient.get(`/reglements/solde/${clientId}`);
export const getCreances = () => apiClient.get("/reglements/creances");
export const getJournal = (params) => apiClient.get("/reglements/journal", { params });
export const getSynthese = (params) => apiClient.get("/reglements/synthese", { params });

export const TYPES_DOC = {
  DEVIS: { label: "Devis", pluriel: "Devis", titre: "DEVIS" },
  BC: { label: "Bon de commande", pluriel: "Bons de commande", titre: "BON DE COMMANDE" },
  BL: { label: "Bon de livraison", pluriel: "Bons de livraison", titre: "BON DE LIVRAISON" },
  FACTURE: { label: "Facture", pluriel: "Factures", titre: "FACTURE" },
  // ✅ Écran : mots du commerçant ; impression (titre) : mots légaux inchangés
  AVOIR: { label: "Remboursement", pluriel: "Remboursements", titre: "AVOIR" },
  TICKET: { label: "Ticket", pluriel: "Tickets comptoir", titre: "TICKET DE CAISSE" },
  RETOUR: { label: "Retour produit", pluriel: "Retours produits", titre: "BON DE RETOUR" },
  // ✅ §2.5 Facture établie à partir de tickets déjà payés (même série FA-…)
  FACTURE_TICKETS: { label: "Facture (tickets)", pluriel: "Factures de tickets", titre: "FACTURE" },
};

// ============================================================
// ✅ §2.5 Transformation des tickets en factures
// ============================================================
export const getTicketsAFacturer = (params) => apiClient.get("/ventes/facturation-tickets", { params });
export const apercuFacturationTickets = (body) => apiClient.post("/ventes/facturation-tickets/apercu", body);
export const genererFacturationTickets = (body) => apiClient.post("/ventes/facturation-tickets", body, idem());
export const getLotsFacturation = () => apiClient.get("/ventes/facturation-tickets/lots");
export const getRapprochementTickets = (params) => apiClient.get("/ventes/facturation-tickets/rapprochement", { params });
export const telechargerRapprochementTickets = async (params) => {
  const r = await apiClient.get("/ventes/facturation-tickets/rapprochement", { params: { ...params, format: "xlsx" }, responseType: "blob" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.data);
  a.download = `rapprochement-ventes-${params.from || ""}-${params.to || ""}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
};
/** Libellés d'un document (un avoir de nature « retour » = bon de retour). */
export const typeDocDe = (doc) => (doc?.type === "AVOIR" && doc?.nature === "retour" ? TYPES_DOC.RETOUR : TYPES_DOC[doc?.type]) || { label: doc?.type || "", titre: doc?.type || "" };

export const MODES_REGLEMENT = [
  ["ESPECES", "Espèces"], ["CHEQUE", "Chèque"], ["TRAITE", "Traite"], ["VIREMENT", "Virement"], ["CARTE", "Carte / TPE"], ["AUTRE", "Autre"],
];
// ✅ AVOIR = paiement par le crédit du client (avoirs, avances) : pas d'argent qui entre
export const MODE_CREDIT = ["AVOIR", "Crédit client"];
export const modeLabel = (m) => ([...MODES_REGLEMENT, MODE_CREDIT].find(([v]) => v === m) || [m, m])[1];
// ✅ Cahier V1.9 §14 : anciennes créances sans document
export const createAncienSoldeClient = (clientId, data) => apiClient.post(`/clients/${clientId}/anciens-soldes`, data, idem());
export const annulerAncienSoldeClient = (clientId, id, motif) => apiClient.post(`/clients/${clientId}/anciens-soldes/${id}/annuler`, { motif }, idem());
