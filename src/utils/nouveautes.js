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
  {
    id: "reparation-pris-en-charge-par",
    date: "2026-12-26",
    titre: "Réparations : « Pris en charge par », réparateur obligatoire, pas de sortie depuis « En cours »",
    aQuoiCa: "Nouveau champ facultatif « Pris en charge par » : le technicien à qui le téléphone est confié. Le champ « Réparateur » est grisé tant que le statut est « En cours » ; au passage en « Réparé » ou « Non réparé », il devient obligatoire et se remplit avec le technicien « Pris en charge par » (modifiable). Le technicien met le statut à jour ; s'il oublie, le commercial le fait au retour du téléphone : la sortie (livraison au client) est refusée tant que le téléphone est « En cours ». Même règle pour le SAV avec le réparateur SAV. L'historique garde qui a changé le statut, la date et l'heure, à côté du nom du réparateur.",
    exemple: "Téléphone confié à Ali (« Pris en charge par ») → Ali le passe en « Réparé » : il est noté réparateur tout seul. Ali a oublié ? Le commercial ne peut pas faire « Sortie réparé » directement : il passe d'abord en « Réparé » (réparateur Ali), puis fait la sortie.",
    ou: "Réparations → nouvelle réparation ou ✏️ Modifier → bloc « Gestion » ; colonne « Pris en charge » dans la liste.",
    module: "atelier",
  },
  // (les anciennes nouveautés ont été retirées le 2026-12-21 ; l'assistant les connaît toujours)
  {
    id: "occasion-encaisser-nouvelle-tranche",
    date: "2026-12-24",
    titre: "Vente occasion : encaisser une tranche ajoutée sans enregistrer avant",
    aQuoiCa: "Dans « Modifier » une vente occasion, le bouton « Encaisser » marche aussi sur une tranche que vous venez d’ajouter ou de modifier : écrivez le montant, cliquez « Encaisser » puis ✓ — la vente est enregistrée et la tranche encaissée en une fois. Les tranches doivent toujours être égales au reste à payer.",
    exemple: "Reste 300 DT : « Ajouter une tranche » de 100 DT (les autres s’ajustent) → « Encaisser » → ✓ : enregistré et 100 DT encaissés.",
    ou: "Vente occasion → ✏️ Modifier → échéancier.",
    module: "atelier",
  },
  {
    id: "occasion-annuler-encaissement",
    date: "2026-12-24",
    titre: "Vente occasion : annuler un encaissement fait par erreur",
    aQuoiCa: "Une tranche ou un acompte encaissé par erreur s'annule sans annuler la vente : bouton ⊘ sur la ligne du paiement, motif obligatoire. Le paiement reste visible (barré, avec le motif) et une ligne « Annulation » le compense aujourd'hui : le payé baisse, la tranche redevient due (un acompte devient une tranche due aujourd'hui), et en espèces la caisse du jour baisse du même montant. Réservé à l'administrateur ; un employé peut annuler son propre encaissement le jour même.",
    exemple: "Tranche de 200 DT encaissée sur le mauvais client → ⊘, motif « mauvais client » → la tranche de 200 DT redevient due, puis encaissez sur la bonne vente.",
    ou: "Vente occasion → 👁 Voir la vente → tableau « Paiements ».",
    module: "atelier",
  },
  {
    id: "occasion-encaisser-nouvelle-tranche",
    date: "2026-12-24",
    titre: "Vente occasion : encaisser une tranche ajoutée sans enregistrer avant, supprimer une tranche sans perdre son montant",
    aQuoiCa: "Dans « Modifier » une vente occasion, le bouton « Encaisser » marche aussi sur une tranche que vous venez d’ajouter ou de modifier : écrivez le montant, cliquez « Encaisser » puis ✓ — la vente est enregistrée et la tranche encaissée en une fois. Les tranches doivent toujours être égales au reste à payer. Et supprimer une tranche non encaissée (🗑) ajoute son montant à la tranche précédente non encaissée (ou à la suivante s'il n'y en a pas) : le total reste juste.",
    exemple: "Reste 300 DT : « Ajouter une tranche » de 100 DT (les autres s’ajustent) → « Encaisser » → ✓ : enregistré et 100 DT encaissés.",
    ou: "Vente occasion → ✏️ Modifier → échéancier.",
    module: "atelier",
  },
  {
    id: "occasion-annuler-encaissement",
    date: "2026-12-24",
    titre: "Vente occasion : annuler un encaissement fait par erreur",
    aQuoiCa: "Une tranche ou un acompte encaissé par erreur s'annule sans annuler la vente : bouton ⊘ sur la ligne du paiement, motif obligatoire. Le paiement reste visible (barré, avec le motif) et une ligne « Annulation » le compense aujourd'hui : le payé baisse, la tranche redevient due (un acompte devient une tranche due aujourd'hui), et en espèces la caisse du jour baisse du même montant. Réservé à l'administrateur ; un employé peut annuler son propre encaissement le jour même.",
    exemple: "Tranche de 200 DT encaissée sur le mauvais client → ⊘, motif « mauvais client » → la tranche de 200 DT redevient due, puis encaissez sur la bonne vente.",
    ou: "Vente occasion → 👁 Voir la vente → tableau « Paiements ».",
    module: "atelier",
  },
  {
    id: "dictee-vocale-reparation",
    date: "2026-12-24",
    titre: "Dictée vocale dans la fiche de réparation",
    aQuoiCa: "Un bouton micro 🎤 à côté de la note interne, de la description du problème et de chaque observation : appuyez, parlez, le texte s'écrit tout seul ; appuyez encore pour arrêter. Le texte dicté s'ajoute après ce qui est déjà écrit et reste modifiable. Dites « virgule », « point final », « point d'interrogation » ou « à la ligne » pour la ponctuation. Le petit bouton FR / ع change la langue (français ou arabe de Tunisie, écrit en lettres arabes), retenue sur le poste. Gratuit et sans limite : c'est la dictée de Chrome / Edge (il faut internet ; le son est transcrit par Google ou Microsoft). Absent sur Firefox.",
    exemple: "Observation : 🎤 « écran cassé virgule tactile ne répond plus point final » → « Écran cassé, tactile ne répond plus. »",
    ou: "Réparations → nouvelle réparation ou modification : bouton micro à côté des champs texte.",
  },  {
    id: "prix-de-gros-revendeurs",
    date: "2026-12-22",
    titre: "Prix de gros pour les clients revendeurs",
    aQuoiCa: "Donnez à un produit un « Prix de gros » (facultatif, par boutique) et cochez « Client revendeur » sur la fiche de vos clients professionnels (réparateurs, magasins…). À la vente comptoir et sur les factures, devis et BL, un client revendeur paie automatiquement le prix de gros (badge GROS, prix normal barré) ; les autres clients paient le prix normal. Si une promotion est en cours, le prix le plus bas des deux est proposé. Le prix reste modifiable à la main.",
    exemple: "Écran iPhone 11 vendu 120 DT, prix de gros 95 DT : un particulier paie 120 DT ; « Phone Sfax » (client revendeur) paie 95 DT.",
    ou: "Stock → Produits → modifier un produit → « Prix de gros » ; Clients → modifier un client → « Client revendeur ».",
    lien: { nom: "Produits", path: "/stock" },
  },
  {
    id: "multilangue-ar-fr-en",
    date: "2026-12-23",
    titre: "SAFITECK en arabe, en français et en anglais",
    aQuoiCa: "Toute l'application s'affiche maintenant dans la langue de chacun : français, arabe (écran de droite à gauche, police arabe) ou anglais. Menus, boutons, tableaux, messages d'erreur, aide : tout est traduit. Chaque utilisateur choisit sa langue, elle est gardée sur son compte et suit sur tous ses appareils. Vos données (noms d'articles, de clients…) ne changent pas, et les documents imprimés (factures, tickets) restent en français pour le moment.",
    exemple: "Votre vendeur choisit « عربي » : il travaille en arabe, et vous restez en français sur votre compte.",
    ou: "Menu de votre nom (en haut à droite) → 🌐 Langue ; sur la page de connexion, en haut de l'écran.",
  },
  {
    id: "multilangue-ar-fr-en",
    date: "2026-12-23",
    titre: "SAFITECK en arabe, en français et en anglais",
    aQuoiCa: "Toute l'application s'affiche maintenant dans la langue de chacun : français, arabe (écran de droite à gauche, police arabe) ou anglais. Menus, boutons, tableaux, messages d'erreur, aide : tout est traduit. Chaque utilisateur choisit sa langue, elle est gardée sur son compte et suit sur tous ses appareils. Vos données (noms d'articles, de clients…) ne changent pas, et les documents imprimés (factures, tickets) restent en français pour le moment.",
    exemple: "Votre vendeur choisit « عربي » : il travaille en arabe, et vous restez en français sur votre compte.",
    ou: "Menu de votre nom (en haut à droite) → 🌐 Langue ; sur la page de connexion, en haut de l'écran.",
  },
  {
    id: "prix-promotionnel-programme",
    date: "2026-12-22",
    titre: "Prix promotionnel programmé : vendu à un autre prix du … au …, puis retour automatique",
    aQuoiCa: "Programmez une promotion sur un ou plusieurs articles : un nouveau prix ou une remise en %, avec une date de début et une date de fin, dans une ou plusieurs boutiques. Pendant la période, la vente comptoir et les factures proposent le prix promo (badge PROMO, prix normal barré). Le prix de vente normal n'est jamais modifié : le lendemain de la date de fin, il revient tout seul, sans rien faire. On peut programmer à l'avance, arrêter une promotion avant sa fin, et voir combien d'articles ont été vendus en promo.",
    exemple: "Chargeur 45 W vendu 35 DT : promotion à 25 DT du 21/11/2026 au 05/12/2026 → il passe à 25 DT à la caisse jusqu'au 05/12, et revient à 35 DT le 06/12 au matin.",
    ou: "Stock → onglet « Promotions » → « Programmer une promotion ».",
    lien: { nom: "Promotions", path: "/stock?onglet=promotions" },
  },
  {
    id: "listes-retour-meme-endroit",
    date: "2026-12-22",
    titre: "Les listes se retrouvent comme vous les avez laissées ; « Consulter » sur téléphone",
    aQuoiCa: "Quand vous ouvrez une fiche, un compte ou une autre page puis revenez sur une liste (articles, clients, fournisseurs, échéances…), vous retrouvez le même tri, la même page, le même nombre de lignes par page et le même endroit dans la page, en plus des filtres, de la recherche et des colonnes choisies. Tout s'efface avec « Effacer les filtres », en rechargeant la page ou à la déconnexion. Sur téléphone et tablette, là où il fallait un double-clic, un bouton 👁 « Consulter » ouvre la fiche, l'historique ou le document. Les totaux des listes de traites et chèques comptent toutes les lignes, même quand la liste est très longue. Annuler un paiement fournisseur ou un ancien solde demande le droit « annuler une opération », comme pour les clients.",
    exemple: "Liste des articles triée par « Qté vendue », page 3 : vous ouvrez la fiche d'un article, vous la fermez ou revenez de la vente comptoir → vous êtes toujours page 3, au même endroit, avec le même tri.",
    ou: "Toutes les listes ; sur téléphone : bouton 👁 au début de la ligne.",
  },
  {
    id: "anciens-soldes-sans-document",
    date: "2026-12-22",
    titre: "Anciennes créances et dettes : reprendre ce qu'on vous doit (ou ce que vous devez) d'avant SAFITECK",
    aQuoiCa: "Dans le compte d'un client ou d'un fournisseur, le bouton « Ancien solde » enregistre un montant dû d'avant SAFITECK, ou un crédit sans facture enregistrée : date d'origine, montant, motif, observation, boutique, et si vous les avez l'échéance et la référence (n° de l'ancienne facture, du carnet…). Le montant s'ajoute au « Reste à payer », au relevé et aux échéances, sans créer de vente, d'achat, de mouvement de stock, de dépense, de chiffre d'affaires ni de bénéfice. On le règle ensuite comme d'habitude (espèces, virement, chèque, traite), en une ou plusieurs fois, depuis l'onglet « Anciens soldes ». Un administrateur peut aussi saisir une régularisation, qui augmente ou diminue le reste à payer. Tant qu'un ancien solde n'a reçu aucun règlement, on peut l'annuler avec un motif.",
    exemple: "Ahmed vous devait 350 DT sur l'ancien carnet : Ancien solde → 350 DT, motif « Ancien carnet » → son reste à payer passe à 350 DT. Il donne un chèque de 200 DT : « Régler » → il reste 150 DT, plus 200 DT de chèque à encaisser. ABC Distribution : ancienne facture de 2 500 DT → reste à payer 2 500 DT, payée par traite le mois suivant.",
    ou: "Clients → fiche client → Compte du client → « Ancien solde » ; Achats → Fournisseurs (double-clic) → « Ancien solde » ; onglet « Anciens soldes » des deux comptes.",
  },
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
