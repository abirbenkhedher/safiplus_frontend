// ============================================================
// ✅ NOUVEAUTÉS — message de l'assistant à la connexion du compte ADMIN
// Une nouveauté = un objet ci-dessous (la plus récente EN HAUT).
//   id      : identifiant unique, jamais réutilisé (minuscules, chiffres, tirets)
//   date    : AAAA-MM-JJ
//   titre, aQuoiCa (à quoi ça sert), exemple, ou (où le trouver)
//   lien    : { nom, path } (facultatif) · video : id de tutoriels.js (facultatif)
//   module  : "atelier" | "commerce" (facultatif : affichée seulement si le module est actif)
// L'admin les voit à chaque connexion et les retrouve à tout moment (bouton 🆕 de l'assistant) ;
// badge « Nouveau » tant qu'il ne les a pas fermées une fois.
// ============================================================
export const NOUVEAUTES = [
  {
    id: "prime-benefice-selection",
    date: "2026-12-11",
    module: "atelier",
    titre: "Prime sur bénéfice : plusieurs familles, bénéfice net ou clôturé, montant par unité",
    aQuoiCa: "La prime sur bénéfice peut porter sur plusieurs familles et catégories à la fois (réparations et vente occasion), sur le bénéfice net (réparations reçues) ou le bénéfice net clôturé (réparations payées et livrées), et se calculer en pourcentage, en montant fixe ou en montant par unité (réparation ou appareil vendu). Elle est retirée du bénéfice de chaque famille choisie dans les statistiques.",
    exemple: "GSM + Tablette + PLAYSTATION, bénéfice clôturé du 01/12 au 11/12 : 5 DT par réparation × 40 réparations = 200 DT partagés entre Ali et Karim.",
    ou: "Rémunération → onglet « Primes / ajustements » → « Prime sur bénéfice » → Bénéfice de : « Plusieurs familles / catégories ».",
    lien: { nom: "Rémunération", path: "/remuneration" },
  },
  {
    id: "benefice-final-commissions",
    date: "2026-12-10",
    module: "atelier",
    titre: "Bénéfice final après commissions et règles multi-familles",
    aQuoiCa: "Le Bénéfice détaillé montre pour chaque famille et catégorie : marge directe (CA − pièces), charges hors commissions, bénéfice net et net clôturé, puis primes et commissions et le bénéfice final (et final clôturé) avec leurs taux. Les règles de commission peuvent viser plusieurs familles et catégories à la fois, en % du bénéfice net, en % du bénéfice net clôturé ou en montant fixe par pièce ou par intervention. Vous pouvez aussi ajouter vos propres catégories à la famille Vente occasion (PlayStation, Autres…).",
    exemple: "Règle « 10 % du bénéfice net clôturé » sur GSM + Tablette. Famille GSM : net 1 000 DT − commissions 150 DT = bénéfice final 850 DT.",
    ou: "Statistiques → Bénéfice détaillé. Rémunération → Règles → Cible « Familles / catégories ». Catalogue → Catégories → famille VENTE OCCASION.",
    lien: { nom: "Bénéfice détaillé", path: "/statistiques?tab=beneficeFamilles" },
  },
  {
    id: "occasion-gsm-pc-filtres",
    date: "2026-12-09",
    module: "atelier",
    titre: "Occasion GSM / PC séparés et filtres conservés",
    aQuoiCa: "Chaque dépense de la vente occasion est rattachée à « Vente GSM occasion » ou « Vente PC occasion » : le bénéfice de chaque catégorie est calculé à part et une prime sur bénéfice peut porter sur l'une, sur l'autre ou sur toute la vente occasion. Une vente sans prix d'achat compte maintenant avec un coût 0. Et partout, vos filtres restent affichés après une opération (modifier, encaisser…) : ils ne s'effacent qu'avec « Effacer », en rechargeant la page ou à la déconnexion.",
    exemple: "Publicité 40 DT pour les PC ➜ retirée du bénéfice PC occasion seulement. Prime 10 % sur le bénéfice GSM occasion du 01/12 au 09/12.",
    ou: "Dépenses → Nouvelle dépense → Vente occasion → Catégorie. Rémunération → Prime sur bénéfice → « Bénéfice de ».",
    lien: { nom: "Dépenses", path: "/depenses" },
  },
  {
    id: "prime-benefice-cloture",
    date: "2026-12-06",
    module: "atelier",
    titre: "Primes sur bénéfice clôturé",
    aQuoiCa: "Récompenser vos employés sur l'argent vraiment gagné, à n'importe quelle date : une part du bénéfice d'une famille (Informatique, GSM…), de la vente occasion ou du bénéfice total. Le bénéfice est calculé en direct (réparations sorties réparées et payées, appareils vendus) et la prime est ensuite retirée du bénéfice dans les statistiques.",
    exemple: "Bénéfice net Vente occasion du 01/12 au 06/12 : 1 000 DT ➜ 10 % pour Ali = 100 DT · il reste 900 DT. Ou bien 100 DT pour chaque employé sur le bénéfice total, ou 20 % partagés entre Ali et Karim.",
    ou: "Rémunération → onglet « Primes / ajustements » → bouton « Prime sur bénéfice ».",
    lien: { nom: "Rémunération", path: "/remuneration" },
    video: "primes-benefice-cloture",
  },
  {
    id: "achat-occasion-stock",
    date: "2026-12-05",
    module: "atelier",
    titre: "Appareils d'occasion achetés dans Pièces & stock",
    aQuoiCa: "L'achat d'un appareil d'occasion se fait maintenant dans le stock : vous connaissez son coût exact (achat + pièces ou réparations ajoutées). La Vente occasion choisit ensuite l'appareil dans le stock et calcule la vraie marge.",
    exemple: "iPhone 12 acheté 900 DT + écran changé 50 DT = coût 950 DT. Vendu 1 500 DT ➜ marge 550 DT.",
    ou: "Pièces & stock → onglet « 📱 Appareils d'occasion » → « Acheter un appareil d'occasion ».",
    lien: { nom: "Pièces & stock", path: "/stock" },
  },
  {
    id: "stats-benefice-occasion",
    date: "2026-12-05",
    module: "atelier",
    titre: "Bénéfice de la vente occasion dans les statistiques",
    aQuoiCa: "Le bénéfice de l'occasion apparaît partout : Vue d'ensemble, Bénéfices, Bénéfice détaillé (ligne VENTE OCCASION et total atelier + occasion) et la marge par catégorie, marque, modèle ou état.",
    exemple: "Réparations 620 DT + occasion 1 000 DT = bénéfice total 1 620 DT sur le mois.",
    ou: "Statistiques → « Bénéfice détaillé » ou onglet « Vente occasion ».",
    lien: { nom: "Statistiques", path: "/statistiques?tab=beneficeFamilles" },
  },
  {
    id: "marque-modele-rapide",
    date: "2026-12-05",
    titre: "Marque et modèle créés sans quitter la fiche produit",
    aQuoiCa: "Dans l'ajout d'un produit, les boutons + et ✏️ à côté de Marque et Modèle créent ou corrigent une marque ou un modèle sur place : plus besoin d'aller dans le catalogue et de revenir.",
    exemple: "Modèle « Galaxy A55 » absent ➜ + à côté de Modèle, on tape le nom, il est choisi tout de suite.",
    ou: "Pièces & stock → Nouveau produit → champs Marque / Modèle.",
    lien: { nom: "Pièces & stock", path: "/stock" },
  },
  {
    id: "filtre-objet-modeles",
    date: "2026-12-05",
    titre: "Filtre par objet dans la liste des modèles",
    aQuoiCa: "Retrouver vite un modèle : on filtre d'abord par objet (Smartphone, PC portable…), puis la liste des marques ne montre que celles de cet objet.",
    exemple: "Objet « PC-PORTABLE » ➜ marque « HP » ➜ seulement les modèles de PC HP.",
    ou: "Catalogue → onglet « 5. Modèles ».",
    lien: { nom: "Catalogue", path: "/catalogue" },
  },
];

/** Nouveautés à montrer : non lues, et du module actif s'il est précisé. */
export const nouveautesAMontrer = (vues = [], aModule = () => true) =>
  NOUVEAUTES.filter((n) => !vues.includes(n.id) && (!n.module || aModule(n.module)));
