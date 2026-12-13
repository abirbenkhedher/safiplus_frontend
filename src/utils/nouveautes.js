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
  // (les anciennes nouveautés ont été retirées le 2026-12-11 ; l'assistant les connaît toujours)
  {
    id: "commissions-atelier-commerce",
    date: "2026-12-13",
    titre: "Primes et commissions : un seul système pour l'Atelier et le Commerce",
    aQuoiCa: "Une règle de commission choisit son activité (Atelier, Commerce ou les deux), son périmètre (familles, catégories, rayons, articles…), qui la touche (chacun sur ses ventes ou ses réparations, les caissiers, des personnes choisies ou une équipe qui partage) et son calcul : % du CA réalisé ou clôturé (HT / TTC), de la marge brute ou du bénéfice net, montant fixe par article, par vente ou par intervention, prime fixe par mois. « Cumulable » permet le cumul voulu ; sinon une double commission est refusée. Un retour après validation crée une régularisation. Les primes ont une nature et une activité ; le Résultat les compte une seule fois, à part des dépenses.",
    exemple: "Commercial : 1 % du CA HT des Téléphones → 20 000 DT vendus = 200 DT. Équipe : 1 % du CA clôturé partagé 60 / 40.",
    ou: "Rémunérations → « Règles » → « Nouvelle règle » ; « Commissions » → « Calculer » ; « Historique » (filtre Activité).",
    lien: { nom: "Rémunérations", path: "/remuneration" },
  },
  {
    id: "commercial-vente",
    date: "2026-12-13",
    module: "commerce",
    titre: "Commercial d'une vente : qui a vendu, qui a encaissé",
    aQuoiCa: "Chaque facture, ticket, devis ou BL indique maintenant son « Commercial » (celui qui a réalisé la vente), distinct du caissier qui l'a enregistrée. Par défaut c'est la personne qui saisit ; au comptoir, choisissez le vendeur dans « Commercial (vendeur) » : il reste choisi pour les ventes suivantes. Un responsable peut le corriger sur la fiche, même après validation. La date de règlement complet de chaque facture est aussi notée : elle servira aux commissions « clôturées ».",
    exemple: "Ahmed conseille le client, Sonia encaisse au comptoir : choisissez « Ahmed » comme commercial ; le ticket affiche Commercial Ahmed, Caissier Sonia.",
    ou: "Vente comptoir → « Commercial (vendeur) » ; fiche d'un document → « Commercial » ; listes des ventes → colonne « Commercial ».",
    lien: { nom: "Vente comptoir", path: "/comptoir" },
  },
  {
    id: "analyses-des-ventes",
    date: "2026-12-13",
    module: "commerce",
    titre: "Analyses des ventes : palmarès, santé des articles, comparaison de périodes",
    aQuoiCa: "Nouvel onglet Statistiques → « Analyses ». Palmarès par article, rayon, famille, client, vendeur ou boutique, trié par quantité, chiffre d'affaires ou marge ; un clic sur un rayon ouvre ses familles puis ses articles. « Santé des articles » repère les articles qui dorment en stock, qui tournent peu, vendus à perte ou à recommander. « Comparer deux périodes » montre les écarts et le % d'évolution. Graphiques, export Excel et impression / PDF.",
    exemple: "Les articles les moins vendus des 3 derniers mois, sauf les rayons Silicone et Glass : Palmarès → Articles → « Les moins vendus » → Sauf : Silicone, Glass.",
    ou: "Statistiques → onglet « Analyses ».",
    lien: { nom: "Analyses", path: "/statistiques?onglet=analyses" },
  },
  {
    id: "rayons-familles-articles",
    date: "2026-12-13",
    titre: "Rayons : regroupez plusieurs familles d'articles d'un coup",
    aQuoiCa: "Le classement des articles s'appelle maintenant « Rayons & familles d'articles » (Rayon › Famille › Catégorie › Sous-catégorie). Créez un rayon, cochez plusieurs familles et cliquez « Rattacher la sélection » : aucune fiche article à modifier, rien n'est perdu, et les statistiques comptent aussi les anciennes ventes. Un rayon peut être archivé sans perdre ses ventes.",
    exemple: "Créer le rayon SILICONE, cocher Silicone Samsung, Silicone iPhone, Silicone Huawei → « Rattacher la sélection » → les ventes de tout le silicone en une seule ligne.",
    ou: "Catalogue → onglet « Rayons & familles d'articles ».",
    lien: { nom: "Rayons", path: "/catalogue?onglet=articles" },
  },
  {
    id: "resultat-par-activite",
    date: "2026-12-13",
    module: "commerce",
    titre: "Résultat par activité : le vrai bénéfice de l'Atelier, du Commerce et de l'entreprise",
    aQuoiCa: "Nouvel onglet Statistiques → « Résultat » : pour chaque activité, chiffre d'affaires HT, coût des ventes, marge brute, dépenses, charges communes, bénéfice net, primes, bénéfice final et taux de rentabilité. Le Commerce compte ses ventes au coût moyen (CMUP) figé à la vente, moins les retours ; ses achats de marchandises ne sont pas des dépenses. Cliquez sur un montant du Commerce pour voir les opérations. Les charges communes (loyer, électricité…) se règlent : sans répartition (déduites seulement du résultat global), pourcentage fixe, au prorata du CA ou de la marge ; chaque règle garde son mois de départ.",
    exemple: "Loyer 1 000 DT en charge commune, règle « 60 % Atelier » : 600 DT pèsent sur l'Atelier, 400 DT sur le Commerce, et le bénéfice global ne change pas.",
    ou: "Statistiques → onglet « Résultat » ; bouton « Charges communes » (réglage par l'administrateur). Prime sur bénéfice → « Commerce ».",
    lien: { nom: "Résultat", path: "/statistiques?onglet=resultat" },
  },
  {
    id: "affectation-depenses-activite",
    date: "2026-12-13",
    titre: "Dépenses : indiquez l'activité concernée (Atelier, Commerce ou Charges communes)",
    aQuoiCa: "Chaque dépense diverse dit maintenant quelle activité la supporte : l'Atelier (réparation), le Commerce (vente d'articles) ou les deux (charges communes : loyer, électricité…). Elle n'est saisie qu'une fois. Les dépenses du Commerce ne sont plus déduites du bénéfice de l'atelier. Vos anciennes dépenses restent « Atelier » : vos statistiques ne changent pas, vous pouvez les reclasser. Chaque changement est gardé dans l'historique de la dépense.",
    exemple: "Publicité Facebook pour les accessoires, 120 DT : Nouvelle dépense → Diverse → « Commerce ». Loyer 1 000 DT : « Charges communes ».",
    ou: "Dépenses → Nouvelle dépense (type Diverse) ; liste : filtre « Activité » et cadre « Dépenses par activité » ; fiche d'une dépense → Activité → « Changer ».",
    lien: { nom: "Dépenses", path: "/depenses" },
  },
  {
    id: "repartition-depenses-generales",
    date: "2026-12-13",
    module: "atelier",
    titre: "Dépenses générales : choisissez comment les répartir entre les familles",
    aQuoiCa: "Les dépenses sans famille ni dossier (loyer, électricité…) se répartissent au choix : au prorata du CA (comme avant), à parts égales entre les familles qui ont des réparations, ou selon des pourcentages fixes (total 100 %). Le bénéfice total ne change pas : seule la part de chaque famille change.",
    exemple: "Loyer 1 000 DT, Téléphonie 70 % / Informatique 30 % → 700 DT et 300 DT, même si l'informatique a fait peu de CA ce mois-ci.",
    ou: "Statistiques → « Bénéfice détaillé » → note sous le tableau → « modifier la répartition » (administrateur).",
    lien: { nom: "Statistiques", path: "/statistiques" },
  },
  {
    id: "perte-reparation-abandonnee",
    date: "2026-12-13",
    module: "atelier",
    titre: "Réparation abandonnée : constater la perte des dépenses engagées",
    aQuoiCa: "Si un client ne récupère jamais son appareil, ses dépenses directes restent engagées. Un responsable (droit « annuler une opération ») clique « Constater la perte » sur la fiche du dossier, avec un motif : ces dépenses comptent alors dans le bénéfice net ET net clôturé du mois du constat, et dans les commissions de ce mois. Erreur ou client revenu : « Annuler la perte ». Les deux sont tracés au journal.",
    exemple: "Téléphone abandonné, 30 DT de pièce commandée → Constater la perte (« client injoignable ») → 30 DT déduits ce mois-ci, plus dans « Réparés non livrés ».",
    ou: "Fiche réparation → bloc « Dépenses directes du dossier » → « Constater la perte ».",
  },
  {
    id: "depenses-directes-imputation",
    date: "2026-12-13",
    module: "atelier",
    titre: "Dépenses directes : elles comptent avec leur dossier, pas à leur date de paiement",
    aQuoiCa: "Une dépense rattachée à un dossier sort de la caisse à sa date, mais compte dans le bénéfice net à la livraison (« Sortie réparée », payée ou non) et dans le net clôturé quand le dossier est entièrement payé — comme son CA et ses pièces. Tant que l'appareil n'est pas livré, elle apparaît dans « Réparés non livrés » (dépenses engagées). Les commissions « % du bénéfice net / net clôturé » et la rentabilité du dossier la déduisent aussi. Jamais deux fois.",
    exemple: "Imprimante : 40 DT de main-d'œuvre payés en novembre, livrée en décembre à crédit, soldée en janvier → novembre 0 ; décembre net 60 DT (120 − 20 − 40), clôturé 0 ; janvier net clôturé 60 DT, commission 25 % = 15 DT.",
    ou: "Statistiques → « Bénéfices », « Bénéfice détaillé » (dépenses directes, net clôturé) et bloc « Réparés non livrés » ; fiche réparation → « Coûts, marge et commissions ».",
    lien: { nom: "Statistiques", path: "/statistiques" },
  },
  {
    id: "depenses-directes-dossier",
    date: "2026-12-12",
    module: "atelier",
    titre: "Dépenses directes : rattacher une dépense à un dossier de réparation",
    aQuoiCa: "Une dépense « Réparation » peut maintenant être directe : elle vise un dossier précis (main-d'œuvre d'un technicien externe, pièce achetée pour ce dossier…). Écrivez ou scannez le n° de dossier : la famille et la catégorie sont reprises du dossier. Plusieurs dépenses peuvent viser le même dossier ; la fiche réparation les liste avec leur total. La dépense sort de la caisse à sa date de paiement.",
    exemple: "Imprimante R20260012 confiée à un technicien externe : Dépenses → Nouvelle dépense → Réparation → « Directe — un dossier » → R20260012 → 40 DT. Ou directement depuis la fiche du dossier → « Dépense directe ».",
    ou: "Dépenses → Nouvelle dépense (type Réparation) ; fiche réparation → bloc « Dépenses directes du dossier » ; filtre « Directes / Générales » de la liste.",
    lien: { nom: "Dépenses", path: "/depenses" },
  },
  {
    id: "historique-commissions-complements",
    date: "2026-12-12",
    module: "atelier",
    titre: "Commissions et primes : familles concernées, changement de mois, alerte d'annulation",
    aQuoiCa: "L'onglet « Historique » des rémunérations affiche les familles et catégories concernées par chaque commission ou prime. Une commission sur bénéfice calculée sur le mauvais mois (pas encore validée) se déplace avec le bouton 📅 : le mauvais calcul est retiré et le bon mois est calculé. Quand une vente occasion est annulée alors qu'une prime sur bénéfice l'avait déjà comptée, un message indique les primes à régulariser.",
    exemple: "Vous avez calculé décembre au lieu de novembre → Historique → 📅 sur la commission → novembre 2026. Vente PC annulée après la prime « 10 % bénéfice Vente occasion » → le message nomme la prime : annulez-la puis recalculez-la.",
    ou: "Rémunérations → onglet « Historique » ; Réparations → Vente occasion → Annuler.",
    lien: { nom: "Rémunérations", path: "/remuneration" },
  },
  {
    id: "depenses-imputables-cloture",
    date: "2026-12-12",
    module: "atelier",
    titre: "Bénéfice clôturé : seules les dépenses imputables sont déduites",
    aQuoiCa: "Le bénéfice net clôturé ne déduit plus toutes les dépenses du mois : chaque famille porte la part de ses charges qui correspond à ses réparations clôturées (CA clôturé ÷ CA réalisé). Le reste attend que les réparations livrées à crédit soient payées. Les commissions « % du bénéfice net clôturé » utilisent la même règle.",
    exemple: "Téléphonie : 2 000 DT de charges, 10 000 DT réalisés dont 8 000 DT clôturés → 1 600 DT déduits du net clôturé (et 2 000 DT du net).",
    ou: "Statistiques → « Bénéfice détaillé » (colonnes Net clôturé) et « Bénéfices » (bloc Réparations clôturées).",
    lien: { nom: "Statistiques", path: "/statistiques" },
  },
  {
    id: "repares-non-livres",
    date: "2026-12-12",
    module: "atelier",
    titre: "Statistiques : réparés non livrés (CA potentiel)",
    aQuoiCa: "Un nouveau bloc montre les appareils réparés qui sont encore à l'atelier : combien il y en a, le CA potentiel, le coût des pièces déjà engagées et la marge directe potentielle, par famille et catégorie. Ces montants ne sont pas dans le CA réalisé : ils y entrent le jour de la livraison (« Sortie réparée »). Le bloc signale aussi les appareils réparés depuis plus de 30 jours.",
    exemple: "3 téléphones réparés pas encore récupérés : CA potentiel 450 DT, pièces 180 DT, marge potentielle 270 DT ; dont 1 depuis plus de 30 jours → à relancer.",
    ou: "Statistiques → onglets « Bénéfices » et « Bénéfice détaillé » → bloc « Réparés non livrés ».",
    lien: { nom: "Statistiques", path: "/statistiques" },
  },
  {
    id: "ca-realise-sortie-reparee",
    date: "2026-12-12",
    module: "atelier",
    titre: "Bénéfice : le CA compte les réparations livrées (« Sortie réparée »)",
    aQuoiCa: "Le chiffre d'affaires des statistiques de bénéfice est maintenant le CA réalisé : les réparations passées en « Sortie réparée » pendant la période, payées ou non (crédit et paiement partiel compris), à la date de livraison. Une réparation terminée mais encore à l'atelier n'y entre plus, une réparation non réparée non plus. Le CA clôturé ne change pas : livrées ET entièrement payées. Les commissions et primes « Bénéfice net » suivent la même règle.",
    exemple: "Réparation reçue le 28 octobre, livrée le 3 novembre à crédit (300 DT) → elle compte dans le CA réalisé de novembre (avant : octobre) ; elle entrera dans le CA clôturé le jour où le reste à payer sera 0.",
    ou: "Statistiques → onglets « Bénéfices » et « Bénéfice détaillé » (CA réalisé HT).",
    lien: { nom: "Statistiques", path: "/statistiques" },
  },
  {
    id: "primes-commissions-mois-reference",
    date: "2026-12-11",
    module: "atelier",
    titre: "Primes et commissions : mois de référence, historique et corrections",
    aQuoiCa: "Une commission ou une prime compte dans le mois qu'elle concerne, pas le jour où vous la calculez : vous pouvez calculer novembre le 5 décembre, c'est le bénéfice de novembre qui baisse ; le paiement en décembre ne change pas le bénéfice. Le nouvel onglet « Historique » montre chaque commission et prime (mois, date du calcul, base, taux, montant, validation, paiement, statut). Une commission calculée se modifie ou se supprime ; une commission validée ou payée s'annule (montant à retenir si elle était payée).",
    exemple: "Le 5/12 : Mois de référence = novembre 2026 → « Calculer novembre 2026 ». Bénéfice net clôturé de novembre 4 000 DT, commission 25 % = 1 000 DT → novembre : bénéfice final clôturé 3 000 DT ; décembre inchangé.",
    ou: "Rémunérations → onglet « Commissions » (Mois de référence) et onglet « Historique ». Prime sur bénéfice : elle compte dans le mois de la date « Au ».",
    lien: { nom: "Rémunérations", path: "/remuneration" },
  },
  {
    id: "occasion-rattacher-appareil",
    date: "2026-12-11",
    module: "atelier",
    titre: "Vente occasion : rattacher l'appareil du stock depuis « Modifier »",
    aQuoiCa: "Une vente occasion enregistrée sans appareil du stock (vente saisie avant l'achat, prix d'achat tapé à la main) peut maintenant recevoir son appareil depuis « Modifier ». L'appareil sort du stock et son coût exact (achat + frais) remplace le prix d'achat saisi : la marge devient juste. Le paiement et les tranches ne changent pas.",
    exemple: "Vente à 400 DT avec un prix d'achat tapé à 120 DT ➜ Modifier ➜ « Appareil en stock » : l'iPhone acheté 250 DT ➜ coût 250 DT, marge 150 DT, l'appareil n'est plus en stock.",
    ou: "Réparations → Vente occasion → bouton ✏️ Modifier d'une vente → « Appareil en stock » (visible tant qu'aucun appareil n'est rattaché).",
    lien: { nom: "Vente occasion", path: "/ventes-occasion" },
  },
];

/** Nouveautés à montrer : non lues, et du module actif s'il est précisé. */
export const nouveautesAMontrer = (vues = [], aModule = () => true, liste = NOUVEAUTES) =>
  liste.filter((n) => !vues.includes(n.id) && (!n.module || aModule(n.module)));
