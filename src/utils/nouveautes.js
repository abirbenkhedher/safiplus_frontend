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
