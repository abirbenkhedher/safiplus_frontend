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
    id: "accord-client-lien",
    date: "2026-12-30",
    titre: "Le client accepte ou refuse un supplément depuis son téléphone",
    aQuoiCa: "Quand le réparateur découvre une autre panne, vous envoyez le lien de suivi au client par WhatsApp ou SMS. Il voit le supplément et son prix, puis appuie sur « J'accepte » ou « Je refuse ». La réponse est gardée avec la date et l'heure, et personne ne peut la modifier. S'il accepte, le prix total se met à jour tout seul. Si vous changez le texte ou le prix, le client doit répondre de nouveau.",
    exemple: "Batterie gonflée, + 40 DT → « WhatsApp » → le client appuie sur « J'accepte » → la fiche affiche « Accepté » avec la date et l'heure.",
    ou: "Réparations → ouvrir une réparation avec un imprévu « En attente » et un prix → « Demander l'accord du client ».",
    lien: { nom: "Réparations", path: "/reparations" },
    module: "atelier",
  },
  {
    id: "suivi-ecouter-description",
    date: "2026-12-30",
    titre: "Suivi : le client peut écouter la description du problème",
    aQuoiCa: "Sur la page de suivi ouverte avec le QR code du ticket, un bouton « Écouter la description » lit le texte à voix haute, avec la voix du téléphone du client, en français ou en arabe selon le texte écrit. Dans la fiche de réparation, le champ s'appelle maintenant « Description du problème du client ». Gratuit et sans limite.",
    exemple: "Description « L'écran est cassé, pièce commandée » → le client scanne le QR code, touche « Écouter la description » et entend la phrase.",
    ou: "Page de suivi du client, quand la description est affichée : réparation en cours depuis plus de 48 h ou non réparée.",
    module: "atelier",
  },
  {
    id: "en-tete-simplifie",
    date: "2026-12-30",
    titre: "Haut de l'écran plus simple, surtout sur téléphone",
    aQuoiCa: "Le haut de l'écran ne garde que l'essentiel : la boutique, « Nouveau », les alertes, les messages et votre nom. Le briefing du matin, les vidéos d'aide, les raccourcis clavier et l'apparence (clair, sombre) sont maintenant dans le menu de votre nom, avec la langue. Sur téléphone, tout tient sur une seule ligne : une seule cloche réunit les retards, le stock et les messages, avec le nombre total.",
    exemple: "Sur téléphone, la cloche affiche 12 → touchez-la : 3 réparations en retard, 8 alertes de stock, 1 message d'équipe.",
    ou: "En haut de l'écran, sur toutes les pages.",
  },
  {
    id: "copies-internes-manuelle",
    date: "2026-12-29",
    titre: "Copies internes : créer une copie sans vente",
    aQuoiCa: "Dans « Copies internes », le bouton « Nouvelle copie sans vente » crée une copie saisie à la main : client, date, articles ou lignes libres, prix, TVA. Elle prend le prochain numéro de la série des copies. Aucune vente n'est créée : le CA, la TVA, le stock, la caisse et les soldes ne changent pas. Vous la reconnaissez au badge « Sans vente », et son PDF porte toujours la mention « Copie interne — document sans valeur de facture ».",
    exemple: "« Nouvelle copie sans vente » → client Ali, 1 écran à 120 DT → copie FA-2026-0012, badge « Sans vente ».",
    ou: "Ventes → « Copies internes » → « Nouvelle copie sans vente ».",
    lien: { nom: "Copies internes", path: "/registre-factures" },
    module: "copiesInternes",
  },
  {
    id: "copies-internes-modifier",
    date: "2026-12-29",
    titre: "Copies internes : PDF de plusieurs copies en un clic, ajouter ou retirer des ventes, changer le client",
    aQuoiCa: "Dans « Copies internes », chaque vente (facture, facture de tickets, ticket, BL) s'ouvre avec l'œil ou un double clic, en lecture seule : rien ne touche les vraies ventes depuis les copies internes. Dans le détail d'une copie, « Ventes dans cette copie » liste les vraies ventes : « Ouvrir », « Retirer », « Ajouter des ventes » (ventes pas encore copiées) et « Changer le client ». Le numéro de la copie ne change pas, les totaux de la copie sont recalculés ; les vraies ventes, le CA, la TVA, le stock et les soldes ne changent jamais. Une copie se supprime aussi directement depuis la liste (corbeille). Onglet « Copies » : cochez plusieurs copies (ou « Tout cocher ») puis « Enregistrer en PDF » : un seul fichier, une copie par page, avec la mention en bas de chaque page.",
    exemple: "Copie FA-2026-0004 (2 tickets comptoir) → « Ajouter des ventes » → cochez TK-2026-0010 → la copie a 3 tickets, toujours FA-2026-0004.",
    ou: "Ventes → « Copies internes » → onglet « Copies » → ouvrir une copie.",
    lien: { nom: "Copies internes", path: "/registre-factures" },
    module: "copiesInternes",
  },
  {
    id: "comptoir-prix-qte-reference",
    date: "2026-12-29",
    titre: "Vente comptoir : prix avant la quantité, chaque champ nommé, référence des produits",
    aQuoiCa: "Dans le panier du comptoir, le prix vient maintenant avant la quantité, et chaque champ porte son nom au-dessus : « Prix », « Qté », « Remise % ». La référence du produit s'affiche avec sa désignation : dans le panier, dans la liste de recherche et sur les tuiles de produits. Le ticket imprimé ne change pas.",
    exemple: "Panier : « Réf. 1024 · Chargeur 20W » — Prix 25,000 · Qté − 1 + · Remise % — Total 25,000.",
    ou: "Ventes → Vente comptoir.",
    lien: { nom: "Vente comptoir", path: "/comptoir" },
    module: "commerce",
  },
  {
    id: "clients-filtres-multiples",
    date: "2026-12-29",
    titre: "Liste des clients : plusieurs choix dans les filtres Paiement et Compte",
    aQuoiCa: "Les filtres « Paiement » et « Compte » de la liste des clients acceptent maintenant plusieurs choix à la fois : la liste montre les clients de l'un OU de l'autre. Une case de recherche dans le filtre retrouve un choix en tapant quelques lettres. Le total « Reste à payer des clients filtrés » suit vos choix.",
    exemple: "Paiement : cochez « Partiellement payés » et « Aucun paiement » → tous les clients qui vous doivent encore de l'argent, en une seule liste.",
    ou: "Clients → filtres en haut de la liste.",
    lien: { nom: "Clients", path: "/clients" },
  },
  // (les anciennes nouveautés ont été retirées le 2026-12-29 ; l'assistant les connaît toujours)
  {
    id: "achats-destination",
    date: "2026-12-28",
    titre: "Achats organisés : produits de vente, pièces atelier, appareils d'occasion",
    aQuoiCa: "Dans une commande, un bon de livraison ou une facture d'achat, chaque article montre s'il est un produit de vente, une pièce atelier ou les deux, et un filtre limite la liste. Les appareils d'occasion n'y sont plus proposés. Un nouvel article créé pendant la saisie demande sa destination. Chaque document d'achat peut avoir une « Destination » qui filtre les articles proposés. La liste des factures d'achat sépare ce qui est acheté pour la vente et pour l'atelier, avec un filtre par destination. Nouvel onglet Achats → « Appareils d'occasion » : tous les appareils achetés aux particuliers, par période. Enfin, une ligne de bon de commande peut porter « Pour la réparation n° … » : la fiche de la réparation montre la pièce commandée, puis arrivée.",
    exemple: "Bon de commande : « Écran iPhone 11 » pour la réparation R20260137 → sur la fiche de la réparation : « Commandée », puis « Arrivée le 30/12 (BRF-2026-0012) » à la réception.",
    ou: "Menu → Achats (onglets « Commandes & factures d'achat » et « Appareils d'occasion ») ; fiche d'une réparation.",
    lien: { nom: "Achats", path: "/achats" },
  },
  {
    id: "recherche-tolere-fautes",
    date: "2026-12-23",
    titre: "Recherche qui tolère les fautes (et la derja)",
    aQuoiCa: "Quand une recherche ne trouve rien, SAFITECK corrige les mots tapés à partir de VOS articles et de VOS clients : fautes de frappe (« samsong », « chrgeur »), écriture phonétique ou derja (« ayfoun » = iPhone, « chacha » = écran, « batri » = batterie, « kitman » = écouteurs, « koke » = coque) et synonymes (écran = afficheur = LCD). Un bandeau indique « Résultats pour … » pour que vous voyiez la correction. Les nombres ne sont jamais corrigés (un iPhone 12 n'est pas un iPhone 11) et un code-barres inconnu ne donne jamais un article « proche ». Au comptoir, un article trouvé ainsi n'est jamais ajouté au ticket sans que vous le choisissiez. Fonctionne dans le stock, la caisse comptoir, le stock des boutiques, les listes de choix (articles, pannes, marques…) et la liste des clients (« mouhamed » = Mohamed). Calculé par SAFITECK, sans IA externe, sans limite.",
    exemple: "Caisse comptoir : tapez « ecran ayfoun 11 » → « Aucun résultat exact — résultats pour « ecran iPhone 11 » » et l'article Écran iPhone 11 OLED est proposé.",
    ou: "Partout où l'on recherche un article ou un client : rien à régler.",
    lien: { nom: "Stock", path: "/stock" },
  },
  {
    id: "relance-clients-perdus",
    date: "2026-12-23",
    titre: "Relance clients : faites revenir les clients qui ne viennent plus",
    aQuoiCa: "L'onglet « Relance clients » de la page Clients repère vos clients habitués (au moins 3 visites en 2 ans) qui ne viennent plus : absents depuis plus de 2,5 fois leur rythme habituel. Elle propose aussi deux bonnes occasions : un contrôle pour une batterie changée il y a 12 à 24 mois, et un verre trempé pour un écran réparé il y a 15 jours à 6 mois, s'ils n'en ont pas acheté depuis. Pour chaque client : la raison, ce qu'il a dépensé, et un message déjà écrit (modifiable). Envoyez-le par SMS (si l'option est active), par WhatsApp ou appelez, ou écartez le client. Rien ne part tout seul. Un client relancé n'est plus proposé pendant 60 jours, un client écarté pendant 6 mois. La page compte combien de clients relancés sont revenus dans les 30 jours. Calculé par SAFITECK, sans IA externe.",
    exemple: "« Ahmed — venait en moyenne tous les 60 jours (4 visites), plus venu depuis 220 jours — dépensé 400 DT » → WhatsApp : « Bonjour Ahmed, cela fait longtemps ! L'équipe Phone Center est toujours là pour vos réparations et accessoires. À bientôt ! »",
    ou: "Page Clients → onglet « Relance clients » (administrateurs).",
    lien: { nom: "Relance clients", path: "/clients?onglet=relances" },
  },
  {
    id: "briefing-du-matin",
    date: "2026-12-23",
    titre: "Briefing du matin : votre journée résumée en quelques phrases",
    aQuoiCa: "À votre première connexion de la journée, une fenêtre ☀ résume l'essentiel : les ventes et les réparations de la veille (ou du dernier jour d'activité), comparées au même jour de la semaine précédente, l'article le plus vendu, les alertes graves du gardien, les réparations en retard, les appareils réparés qui attendent leur client, les articles qui seront bientôt en rupture au rythme actuel, et les échéances clients du jour. Chaque phrase est cliquable et ouvre la bonne page. Elle ne s'ouvre qu'une fois par jour ; « Briefing du matin » dans le menu de votre nom, en haut de l'écran, la rouvre quand vous voulez. Calculé par SAFITECK à partir de vos chiffres, sans IA externe : gratuit et illimité.",
    exemple: "« Hier (mardi 22/12) : 1 240 DT HT de ventes (12 ventes), −18 % par rapport à mardi dernier » · « Bientôt en rupture : Verre trempé iPhone 13 (≈ 4 jours) » · « 1 appareil réparé attend son client (depuis 9 jours) ».",
    ou: "S'ouvre tout seul le matin ; sinon menu de votre nom, en haut de l'écran → « Briefing du matin ».",
  },
  {
    id: "gardien-anti-fraude",
    date: "2026-12-23",
    titre: "Gardien anti-fraude : SAFITECK surveille ce qui sort de l'habitude",
    aQuoiCa: "Une nouvelle page « Gardien », réservée aux administrateurs, signale chaque jour ce qui sort de l'habitude : ventes sous le prix d'achat, ventes très remisées, employé qui remise beaucoup plus que le reste de l'équipe ou que d'habitude, annulations et avoirs en série, manquants de caisse (surtout répétés), excédents, caisses rouvertes, grosses sorties d'espèces, sorties de stock sans vente ni réparation, manquants d'inventaire, prix de réparation baissés après coup. Chaque alerte dit pourquoi, avec le lien vers la vente, le dossier ou la caisse. Vérifiez, puis cliquez « Vérifié » (avec une note si vous voulez) : l'alerte passe en fin de liste. Une pastille sur le menu montre le nombre d'alertes à regarder (rouge s'il y en a une grave). Vos propres opérations ne sont jamais signalées et les employés ne voient pas cette page. Tout est calculé par SAFITECK, sans IA externe : gratuit et illimité.",
    exemple: "« Remises élevées : 23,6 % de ses ventes (250 DT) — reste de l'équipe : 1,9 % » pour Ali ; « Manquant de caisse : 10 DT — 2 manquants sur la période pour la même personne » pour Sami.",
    ou: "Menu Analyses → « Gardien » (espace Commerce : menu « Plus »).",
    lien: { nom: "Gardien", path: "/gardien" },
  },
  {
    id: "diagnostic-prix-proposes",
    date: "2026-12-23",
    titre: "Diagnostic et prix proposés à la réception : SAFITECK apprend de vos réparations",
    aQuoiCa: "Dès que l'appareil et la panne sont choisis dans une nouvelle réparation, une carte « Diagnostic proposé » apparaît sous la panne : le prix habituel (avec la fourchette), le délai habituel, le pourcentage d'appareils réparés et la pièce utilisée le plus souvent, avec la quantité en stock dans votre boutique. Tout est calculé à partir de vos propres réparations terminées des 2 dernières années (même modèle, sinon même marque, sinon même objet), sans IA externe : gratuit, illimité, aucune donnée ne sort. Si la boutique n'a pas encore de cas, les cas de vos autres boutiques sont utilisés. Le bouton « Utiliser ce prix » remplit le prix (ou l'estimation si « Prix à définir » est coché) ; le prix reste modifiable. Plus vous travaillez, plus les propositions sont justes, et un nouvel employé donne le même prix que vous.",
    exemple: "iPhone 11 + « Écran cassé » → « D'après 23 réparations semblables : prix habituel 175 DT (165 – 185 DT), délai habituel 1 jour, réparés 96 %, pièce habituelle LCD OLED dans 91 % des cas, 3 en stock ».",
    ou: "Réparations → Nouvelle réparation → section Panne (sous le choix de la panne).",
    module: "atelier",
  },
  {
    id: "copies-internes-factures",
    date: "2026-12-22",
    titre: "Copies internes de factures : votre propre série FA, à l'écran seulement",
    aQuoiCa: "Cochez des ventes déjà faites (factures, factures de tickets, tickets, BL) : chacune devient une copie identique avec son propre numéro FA (FA-2026-0001, 0002…), dans une série à part qui ne touche jamais la vraie série. Une vente n'est copiée qu'une fois, et un ticket déjà repris dans une facture de tickets copiée (ou un BL et sa facture) ne l'est pas une deuxième fois. Les copies ne comptent dans aucun chiffre (CA, TVA, stock, primes, soldes). Les ventes « Client comptoir » peuvent être regroupées en une seule copie, au nom d'un client si vous le choisissez. Dans le détail : « Aperçu » (la facture en A4) et, pour vous seul, « Enregistrer en PDF » (fichier « Copie interne FA-….pdf », avec la mention « Copie interne — document sans valeur de facture » en bas de page). Vos employés qui ont le droit « copies internes » les voient dans un menu « Factures », sans jamais voir la vraie vente ; vous, vous voyez le badge COPIE et le vrai numéro.",
    exemple: "Facture FA-2026-0005 cochée → copie FA-2026-0001, mêmes lignes, même client, même total. Votre employé ouvre « Factures » : il voit FA-2026-0001.",
    ou: "Ventes → « Copies internes » (onglets « À copier » et « Copies ») ; Utilisateurs → droit « copies internes » pour vos employés.",
    lien: { nom: "Copies internes", path: "/registre-factures" },
    module: "copiesInternes", // option cochée au backoffice
  },
];

/** Nouveautés à montrer : non lues, et du module actif s'il est précisé. */
export const nouveautesAMontrer = (vues = [], aModule = () => true, liste = NOUVEAUTES) =>
  liste.filter((n) => !vues.includes(n.id) && (!n.module || aModule(n.module)));
