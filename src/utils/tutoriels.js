// ============================================================
// ✅ Vidéos d'aide (tutoriels)
// Fichiers servis par nginx hors du build : /var/www/safiteck-videos → https://…/videos/
// (préparés par videos/outils/publication.mjs ; mêmes chemins que `fichier`).
// En local : VITE_VIDEOS_URL=https://safiteck.com/videos (ou un autre serveur).
// pages : écrans où la vidéo est proposée par le bouton « Vidéos d'aide » de l'en-tête.
// espace : 'atelier' | 'commerce' → n'apparaît qu'avec le module souscrit.
// admin : true → réservée à l'administrateur (ex. rémunération des réparateurs).
// ============================================================
export const VIDEOS_URL = String(import.meta.env.VITE_VIDEOS_URL || "/videos").replace(/\/+$/, "");

export const videoSrc = (t) => `${VIDEOS_URL}/${t.fichier}`;
export const posterSrc = (t) => `${VIDEOS_URL}/${t.fichier.replace(/\.mp4$/, ".jpg")}`;

export const THEMES = [
  { id: "decouvrir", titre: "Découvrir l'application" },
  { id: "vendre", titre: "Vendre" },
  { id: "stock", titre: "Produits, stock & achats" },
  { id: "remuneration", titre: "Rémunération : réparateurs et vendeurs" },
  { id: "pages", titre: "Les pages, une par une" },
];

export const TUTORIELS = [
  // --- Présentations complètes ---
  { id: "presentation-vente", theme: "decouvrir", espace: "commerce", fichier: "presentation/vente.mp4", duree: "8:05",
    titre: "L'espace Vente", resume: "Chaque page et ses boutons, expliqués.", pages: ["/commerce"] },
  { id: "presentation-atelier", theme: "decouvrir", espace: "atelier", fichier: "presentation/atelier.mp4", duree: "5:56",
    titre: "L'espace Atelier", resume: "Chaque page et ses boutons, expliqués.", pages: ["/dashboard", "/reparations"] },

  // --- Atelier ---
  { id: "vente-occasion", theme: "vendre", espace: "atelier", fichier: "atelier/vente-occasion.mp4", duree: "1:40",
    titre: "Vente occasion", resume: "L'appareil entre en stock, puis réservé, échéance, vendu, annulé.", pages: ["/ventes-occasion", "/stock"] },

  // --- Rémunération des réparateurs (3 vidéos, dans l'ordre) ---
  { id: "remuneration-contrats", theme: "remuneration", espace: "atelier", admin: true, fichier: "atelier/remuneration-1-contrats.mp4", duree: "1:19",
    titre: "1. La page et les contrats", resume: "Qui est payé comment : fixe, commission ou les deux.", pages: ["/remuneration"] },
  { id: "remuneration-regles", theme: "remuneration", espace: "atelier", admin: true, fichier: "atelier/remuneration-2-regles.mp4", duree: "2:56",
    titre: "2. Les règles de commission", resume: "Laquelle choisir ? Exemples avec de vrais dossiers.", pages: ["/remuneration"] },
  { id: "remuneration-benefice", theme: "remuneration", espace: "atelier", admin: true, fichier: "atelier/remuneration-3-benefice.mp4", duree: "2:32",
    titre: "3. Bénéfice et paiement", resume: "Le % du bénéfice, la paie, et ce que voit le réparateur.", pages: ["/remuneration"] },
  { id: "primes-benefice-cloture", theme: "remuneration", espace: "atelier", admin: true, fichier: "atelier/primes-benefice-cloture.mp4", duree: "2:16",
    titre: "4. Primes sur bénéfice clôturé", resume: "Une prime sur le bénéfice réel d'une famille, de l'occasion ou du total.", pages: ["/remuneration", "/statistiques"] },
  { id: "commissions-vendeurs", theme: "remuneration", espace: "commerce", admin: true, fichier: "commerce/11-commissions-vendeurs.mp4", duree: "1:34",
    titre: "Commissions des vendeurs (Commerce)", resume: "Une règle sur le CA ou la marge, calculée et validée chaque mois.", pages: ["/remuneration", "/comptoir"] },

  // --- Série Commerce ---
  { id: "vente-comptant", theme: "vendre", espace: "commerce", fichier: "commerce/05-vente-comptant.mp4", duree: "0:39",
    titre: "Vente payée comptant", resume: "Le stock et la caisse se mettent à jour.", pages: ["/comptoir", "/fin-de-journee"] },
  { id: "vente-credit", theme: "vendre", espace: "commerce", fichier: "commerce/06-vente-a-credit.mp4", duree: "0:39",
    titre: "Vente à crédit", resume: "Le client paiera plus tard : rien ne se perd.", pages: ["/comptoir", "/clients", "/reglements"] },
  { id: "vente-acompte", theme: "vendre", espace: "commerce", fichier: "commerce/07-vente-avec-acompte.mp4", duree: "0:42",
    titre: "Vente avec acompte", resume: "Le client paie une partie maintenant.", pages: ["/comptoir", "/clients", "/reglements"] },
  { id: "retour-produit", theme: "vendre", espace: "commerce", fichier: "commerce/08-retour-produit.mp4", duree: "0:54",
    titre: "Retour / Échange", resume: "Article bon ou défectueux, remboursé ou échangé contre un autre.", pages: ["/comptoir", "/ventes", "/stock"] },
  { id: "ajout-produit", theme: "stock", espace: "commerce", fichier: "commerce/04-ajout-produit.mp4", duree: "0:44",
    titre: "Ajouter un produit de vente", resume: "Nom, prix, stock de départ : 30 secondes.", pages: ["/stock"] },
  { id: "entree-stock", theme: "stock", fichier: "commerce/09-entree-stock.mp4", duree: "0:39",
    titre: "Entrée en stock", resume: "Réception de marchandise, coût moyen recalculé.", pages: ["/stock", "/achats"] },
  { id: "facture-achat", theme: "stock", fichier: "commerce/10-facture-achat-pdf.mp4", duree: "0:53",
    titre: "Facture d'achat", resume: "Du fournisseur jusqu'au PDF.", pages: ["/achats"] },

  // --- Visites des pages (espace Vente, administrateur) ---
  { id: "page-comptoir", theme: "pages", espace: "commerce", fichier: "pages/01-vente-comptoir.mp4", duree: "0:44",
    titre: "La page Vente comptoir", resume: "Encaisser vite, au comptoir.", pages: ["/comptoir"] },
  { id: "page-ventes", theme: "pages", espace: "commerce", fichier: "pages/02-factures-devis.mp4", duree: "0:56",
    titre: "La page Ventes (factures & devis)", resume: "Suivre, modifier et imprimer vos documents.", pages: ["/ventes"] },
  { id: "page-clients", theme: "pages", fichier: "pages/03-clients.mp4", duree: "0:35",
    titre: "La page Clients", resume: "Fiches, historique et ce que chacun vous doit.", pages: ["/clients"] },
  { id: "page-produits", theme: "pages", espace: "commerce", fichier: "pages/04-produits.mp4", duree: "0:37",
    titre: "La page Produits", resume: "Catalogue, prix et quantités.", pages: ["/stock"] },
  { id: "page-tableau-de-bord", theme: "pages", espace: "commerce", fichier: "pages/05-tableau-de-bord.mp4", duree: "0:26",
    titre: "Le tableau de bord Vente", resume: "Votre journée en un coup d'œil.", pages: ["/commerce"] },
];

// Tutoriels autorisés : module souscrit (atelier / commercial) et, pour les vidéos « admin », administrateur seulement
export const tutorielsVisibles = (hasModule, estAdmin = false) =>
  TUTORIELS.filter((t) => (!t.espace || hasModule(t.espace === "commerce" ? "commercial" : "atelier")) && (!t.admin || estAdmin));

// Tutoriels de la page affichée (/clients/123 → /clients)
export const tutorielsDeLaPage = (liste, pathname) =>
  liste.filter((t) => (t.pages || []).some((p) => pathname === p || pathname.startsWith(`${p}/`)));
