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
