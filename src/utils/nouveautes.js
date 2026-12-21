// ============================================================
// ✅ NOUVEAUTÉS — message de l'assistant à la connexion du compte ADMIN
// Une nouveauté = un objet ci-dessous (la plus récente EN HAUT).
//   id      : identifiant unique, jamais réutilisé (minuscules, chiffres, tirets)
//   date    : AAAA-MM-JJ
//   titre, aQuoiCa (à quoi ça sert), exemple, ou (où le trouver)
//   lien    : { nom, path } (facultatif) · video : id de tutoriels.js (facultatif)
//   module  : "atelier" | "commerce" (facultatif : affichée seulement si le module est actif)
// L'admin voit celles qu'il n'a pas encore lues, à la connexion et avec le bouton 🆕 de l'assistant ;
// après « Compris », elles disparaissent (le contenu reste dans les fiches de l'assistant).
// ============================================================
export const NOUVEAUTES = [
  // (les anciennes nouveautés ont été retirées le 2026-12-21 ; l'assistant les connaît toujours)
  {
    id: "facture-achat-acompte-traite",
    date: "2026-12-21",
    titre: "Facture d'achat : acompte payé tout de suite, ou traite / chèque suivi",
    aQuoiCa: "Une facture « À crédit » a maintenant un cadre « Acompte payé maintenant ». Mettez le montant et le mode : à la validation, l'acompte est enregistré sur la facture et le reste reste à payer. Si vous payez toute la facture par traite ou par chèque à un fournisseur de la liste, le titre est enregistré et suivi jusqu'au débit (remis, à débiter, débité, rejeté…), au lieu d'être compté payé tout de suite.",
    exemple: "Facture de 1 000 DT, acompte de 300 DT en espèces → reste à payer 700 DT. Facture de 600 DT payée par traite au 11/02 → 600 DT « à débiter » dans « Traites & chèques émis ».",
    ou: "Achats → Nouvelle facture d'achat → Mode de paiement.",
    lien: { nom: "Achats", path: "/achats" },
  },
  {
    id: "comptes-fournisseurs-traites-cheques",
    date: "2026-12-21",
    titre: "Fournisseurs : « Reste à payer », compte détaillé, traites et chèques suivis jusqu'au débit",
    aQuoiCa: "La liste des fournisseurs affiche « Reste à payer » : ce que vous devez encore et qui n'est couvert par rien. Une traite ou un chèque remis au fournisseur est déduit tout de suite. Il reste signalé (« + X en titres ») jusqu'au débit. Filtres par état du compte, montant, échéance et boutique, tri par montant, et colonnes facultatives (achats, réglé, traites, chèques, engagement, dates, état). Double-clic : le compte du fournisseur, avec ses factures (lignes, n° fournisseur, échéances), les articles achetés, les règlements, les traites, les chèques, les avances, les retours, les échéances et un relevé par période (PDF ou Excel). Chaque traite ou chèque se suit : émis, remis, à échéance, échu, débité, rejeté (le montant revient dans le reste à payer) ou remplacé. On peut payer plusieurs factures à la fois ou verser une avance sans facture. Deux nouveaux onglets dans Achats : « Échéances fournisseurs » (sorties prévues aujourd'hui, sur 7 et 30 jours et par mois) et « Traites & chèques émis ».",
    exemple: "ABC Distribution : 15 000 DT d'achats, 3 000 payés en espèces, 2 traites de 4 000 remises → la liste affiche 4 000 DT ; le compte montre 12 000 DT d'engagements. Au débit de la 1re traite, il reste 8 000 DT d'engagements.",
    ou: "Achats → Fournisseurs (double-clic) ; Achats → Factures d'achat → onglets « Échéances fournisseurs » et « Traites & chèques émis ».",
    lien: { nom: "Fournisseurs", path: "/achats?onglet=fournisseurs" },
  },
  {
    id: "echeances-clients-par-boutique",
    date: "2026-12-21",
    titre: "Créances clients : par boutique, relevé PDF / Excel et prévisions d'encaissement",
    aQuoiCa: "Sur la fiche client, le compte se lit boutique par boutique : crédit libre, traites, chèques et créance totale de chaque boutique (celle de la vente), avec le total. Un clic sur une boutique affiche son compte. Les boutons rapides servent à encaisser ou enregistrer une avance, à ouvrir les traites et les chèques, et à sortir le relevé en PDF (impression) ou en Excel sur la période choisie, avec le solde antérieur, le solde final et le solde actuel. Le relevé ne contient que les opérations de ce client. Dans Règlements, le nouvel onglet « Échéances clients » montre ce qui doit rentrer : crédit libre, titres à encaisser, échu, sans échéance, avances, puis les encaissements prévus aujourd'hui, sur 7 et 30 jours et mois par mois. On peut filtrer par client, boutique, vendeur, caissier, banque, type, statut et période d'échéance, et exporter en Excel.",
    exemple: "Ahmed doit 20 DT au Centre-ville et 80 DT au Lycée : la fiche affiche les deux lignes et un total de 100 DT. L'onglet « Échéances clients » annonce 1 500 DT de traites qui arrivent en janvier.",
    ou: "Fiche client → Compte du client ; Règlements → onglet « Échéances clients ».",
    lien: { nom: "Échéances clients", path: "/reglements?tab=echeances" },
    module: "commerce",
  },
  {
    id: "traites-cheques-clients-cycle",
    date: "2026-12-21",
    titre: "Traites et chèques clients : suivi de la réception jusqu'à l'encaissement",
    aQuoiCa: "Chaque traite ou chèque client affiche maintenant son état : reçu, remis à la banque, à échéance, échu, encaissé, rejeté ou remplacé. Les boutons de la ligne permettent de le remettre à la banque, de confirmer l'encaissement avec la date réelle, de le rejeter ou de le remplacer par un nouveau titre ou un paiement lié à l'ancien. En cas de rejet, le montant revient tout seul dans le « Reste à payer » du client. La fiche client a de nouveaux onglets : articles achetés, règlements, crédits libres, traites, chèques, avances, retours et avoirs, échéances, et un relevé chronologique filtrable par période qui donne le solde antérieur, le solde final et le solde actuel. Un réglage permet aussi de compter les titres en attente dans la limite de crédit des employés.",
    exemple: "La traite de 50 DT d'Ahmed revient impayée : bouton « Rejeté », motif « provision insuffisante » → son reste à payer passe de 20 à 70 DT. Il apporte un chèque : bouton « Remplacer » → le chèque est lié à l'ancienne traite.",
    ou: "Règlements → onglet « Chèques & traites » ; fiche client → Compte du client ; Paramètres → « Documents de vente » pour le réglage de la limite de crédit.",
    lien: { nom: "Règlements", path: "/reglements" },
    module: "commerce",
  },
  {
    id: "clients-reste-a-payer-credit-libre",
    date: "2026-12-21",
    titre: "Clients : « Reste à payer » = ce qu'il reste vraiment à réclamer",
    aQuoiCa: "La liste des clients affiche « Reste à payer » : ventes, réparations non facturées et ventes occasion, moins tout ce qui est réglé. Les traites et chèques reçus sont déduits dès leur réception. Ils restent signalés (« + X en titres ») jusqu'à leur encaissement. Le total en haut compte tous les clients filtrés. Nouveaux filtres : crédit libre positif ou nul, compte soldé, avec traite, avec chèque, en retard, avec avance, montant minimum, et un tri par reste à payer. Le bouton « Colonnes » ajoute achats cumulés, créance totale, dernier achat, dernier règlement, documents à crédit et état du compte. Sur la fiche client, le « Compte du client » détaille chaque document : encaissé, traites, chèques, avoirs, crédit libre, échéance. La flèche affiche les articles.",
    exemple: "Ahmed achète 160 DT, paie 90 DT en espèces et remet une traite de 50 DT : la liste affiche 20 DT ; la fiche montre 70 DT de créance totale, dont 50 DT en traite.",
    ou: "Clients → colonne « Reste à payer » ; fiche client → « Compte du client ».",
    lien: { nom: "Clients", path: "/clients" },
  },
  {
    id: "fiche-article-multi-boutiques",
    date: "2026-12-21",
    titre: "Fiche article : stock de toutes les boutiques et historique complet",
    aQuoiCa: "Double-cliquez sur un article : une seule fenêtre s'ouvre. En haut, on voit le classement, les cumuls achetés et vendus, les dates du dernier achat et de la dernière vente, et les prix selon vos droits. Dessous, le stock réel, le disponible et les ventes de chaque boutique ou dépôt, puis le total global. Cliquez une boutique (ou le total) pour voir ses mouvements : onglets Ventes, Achats (avec frais, coût final et CMUP), Transferts, Modifications (prix, référence, classement, TVA) et Journal de stock (avant, entrée, sortie, après). Le bouton « Transférer le stock » est déjà rempli avec l'article. Double-cliquez sur une ligne pour ouvrir le justificatif.",
    exemple: "Silicone A12 : Centre-ville 5, Lycée 20, Dépôt 50 → « Transférer le stock » de Dépôt vers Centre-ville, 15 pièces.",
    ou: "Produits → double-clic sur un article (ou bouton Historique).",
    lien: { nom: "Produits", path: "/stock" },
    module: "commerce",
  },
  {
    id: "quantite-vendue-liste-articles",
    date: "2026-12-21",
    titre: "Quantité vendue à côté du stock dans la liste des articles",
    aQuoiCa: "La colonne « Qté vendue » est affichée à côté du stock. Par défaut, elle compte les ventes du 1er janvier à aujourd'hui (comptant et crédit, retours déduits). Les réparations atelier, les transferts et les inventaires ne sont pas comptés. Choisissez l'année précédente, un semestre, un trimestre, un mois ou des dates libres, et les ventes de votre boutique, d'une autre ou de toutes vos boutiques. Cliquez sur le titre de la colonne pour trier.",
    exemple: "Silicone A12 : 5 en stock, 20 vendus au 1er trimestre → environ 15 à commander pour 3 mois comparables (vérifiez d'abord le stock des autres boutiques).",
    ou: "Produits → liste des articles → filtres « Qté vendue » et « Ventes de ».",
    lien: { nom: "Produits", path: "/stock" },
    module: "commerce",
  },
];

/** Nouveautés à montrer : non lues, et du module actif s'il est précisé. */
export const nouveautesAMontrer = (vues = [], aModule = () => true, liste = NOUVEAUTES) =>
  liste.filter((n) => !vues.includes(n.id) && (!n.module || aModule(n.module)));
