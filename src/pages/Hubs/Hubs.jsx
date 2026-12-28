import { lazy, useEffect, useState } from "react";
import { FaCashRegister, FaLock, FaCheckCircle } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { getCaisseCourante } from "../../api/caisse";
import PageOnglets from "./PageOnglets";

// ============================================================
// ✅ Regroupements de pages (une entrée de menu, des onglets)
// Les pages d'origine sont inchangées ; leurs anciennes adresses
// redirigent ici (cf. App.jsx).
// ============================================================
const StockList = lazy(() => import("../Stock/StockList"));
const StockOperations = lazy(() => import("../Atelier/StockOperations"));
const StockBoutiques = lazy(() => import("../Stock/StockBoutiques"));
const Defectueux = lazy(() => import("../Stock/Defectueux"));
const Promotions = lazy(() => import("../Stock/Promotions"));
const Achats = lazy(() => import("../Atelier/Achats"));
const Fournisseurs = lazy(() => import("../Atelier/Fournisseurs"));
const AchatsOccasion = lazy(() => import("../Atelier/AchatsOccasion")); // ✅ 2026-12-28
const Statistiques = lazy(() => import("../Statistiques/Statistiques"));
const RapportCommercial = lazy(() => import("../Commercial/RapportCommercial"));
const VueGlobale = lazy(() => import("../Commercial/VueGlobale"));
const ResultatFinancier = lazy(() => import("../Commercial/ResultatFinancier"));
const EtatTva = lazy(() => import("../Commercial/EtatTva"));
const Analyses = lazy(() => import("../Commercial/Analyses"));
const Caisse = lazy(() => import("../Commercial/Caisse"));
const Clotures = lazy(() => import("../Atelier/Clotures"));
const FacturationTickets = lazy(() => import("../Commercial/FacturationTickets"));
const FamillesCRUD = lazy(() => import("../Familles/FamillesCRUD"));
const CategoriesCRUD = lazy(() => import("../Categories/CategoriesCRUD"));
const ObjetsCRUD = lazy(() => import("../Objets/ObjetsCRUD"));
const MarquesCRUD = lazy(() => import("../marques/MarquesCRUD"));
const ModelesCRUD = lazy(() => import("../modeles/ModelesCRUD"));
const TypesArticle = lazy(() => import("../Stock/TypesArticle"));
const CatalogueArticles = lazy(() => import("../Stock/CatalogueArticles"));
const StatsCatalogue = lazy(() => import("../Stock/StatsCatalogue"));

/** Stock : articles + transferts / inventaire */
export const StockHub = () => {
  const { hasPermission, hasAnyPermission, espaceActif } = useAuth();
  return (
    <PageOnglets onglets={[
      { key: "articles", label: espaceActif === "commerce" ? "Produits" : "Pièces & stock", visible: hasAnyPermission(["stock", "stock:read"]), element: <StockList /> },
      { key: "operations", label: "Transferts / inventaire", visible: hasPermission("stock"), element: <StockOperations /> },
      // ✅ Articles défectueux : retours clients / échanges, garantie fournisseur, pertes
      { key: "defectueux", label: "Défectueux", visible: hasAnyPermission(["stock", "stock:read"]), element: <Defectueux /> },
      // ✅ Prix promotionnels programmés (retour automatique au prix normal)
      { key: "promotions", label: "Promotions", visible: hasAnyPermission(["stock", "stock:read"]), element: <Promotions /> },
      // ✅ Stock des autres boutiques (consultation : quantités et prix, jamais de coût)
      { key: "boutiques", label: "Stock des boutiques", visible: hasPermission("voir_stock_boutiques"), element: <StockBoutiques /> },
    ]} />
  );
};

/** Achats : commandes + factures d'achat, fournisseurs */
export const AchatsHub = () => {
  const { hasAnyPermission, hasModule } = useAuth();
  const actif = hasModule("achats");
  return (
    <PageOnglets onglets={[
      { key: "factures", label: "Commandes & factures d'achat", visible: actif && hasAnyPermission(["achats", "depenses"]), element: <Achats /> },
      { key: "fournisseurs", label: "Fournisseurs", visible: actif && hasAnyPermission(["fournisseurs", "achats"]), element: <Fournisseurs /> },
      // ✅ 2026-12-28 : appareils d'occasion achetés un par un (module atelier), avec les autres achats
      { key: "occasion", label: "Appareils d'occasion", visible: hasModule("atelier") && hasAnyPermission(["stock", "stock:read"]), element: <AchatsOccasion /> },
    ]} />
  );
};

/** Statistiques : atelier, ventes, vue globale (toutes boutiques) */
export const StatistiquesHub = () => {
  const { hasAnyPermission, hasPermission, hasModule, isAllBoutiques, espaceActif } = useAuth();
  return (
    <PageOnglets defaut={espaceActif === "commerce" ? "ventes" : "atelier"} onglets={[
      { key: "atelier", label: "Atelier", visible: hasModule("atelier") && hasAnyPermission(["statistiques", "rapports"]), element: <Statistiques /> },
      { key: "ventes", label: "Ventes", visible: hasModule("commercial") && hasAnyPermission(["rapport_commercial", "rapports"]), element: <RapportCommercial /> },
      // ✅ Bénéfice par activité : Atelier / Commerce / Global (charges communes, primes)
      // ✅ §2.7 Fiscalité séparée des statistiques : droit « etat_tva »
      { key: "tva", label: "État TVA", visible: hasModule("commercial") && hasPermission("etat_tva"), element: <EtatTva /> },
      { key: "resultat", label: "Résultat", visible: hasPermission("statistiques"), element: <ResultatFinancier /> },
      // ✅ Palmarès, santé des articles, comparaison de périodes (cahier déc. 2026, Parties IV-V)
      { key: "analyses", label: "Analyses", visible: hasAnyPermission(["rapport_commercial", "rapports", "statistiques", "stock"]), element: <Analyses /> },
      { key: "catalogue", label: "Par collection / famille", visible: hasAnyPermission(["rapport_commercial", "rapports", "statistiques", "stock"]), element: <StatsCatalogue /> },
      { key: "global", label: "Vue globale", visible: hasModule("commercial") && isAllBoutiques && hasAnyPermission(["statistiques", "rapports", "rapport_commercial"]), element: <VueGlobale /> },
    ]} />
  );
};

/** Catalogue : famille → catégorie → objet → marque → modèle */
export const CatalogueHub = () => {
  const { hasPermission } = useAuth();
  return (
    <PageOnglets onglets={[
      { key: "familles", label: "1. Familles (atelier)", visible: hasPermission("familles"), element: <FamillesCRUD /> },
      { key: "categories", label: "2. Catégories (atelier)", visible: hasPermission("categories"), element: <CategoriesCRUD /> },
      { key: "objets", label: "3. Objets", visible: hasPermission("objets"), element: <ObjetsCRUD /> },
      { key: "marques", label: "4. Marques", visible: hasPermission("marques"), element: <MarquesCRUD /> },
      { key: "modeles", label: "5. Modèles", visible: hasPermission("modeles"), element: <ModelesCRUD /> },
      { key: "types", label: "Types d'article", visible: hasPermission("stock"), element: <TypesArticle /> },
      { key: "articles", label: "Classement des articles", visible: hasPermission("stock"), element: <CatalogueArticles /> },
    ]} />
  );
};

/** ✅ Fin de journée : 1. compter et fermer la caisse, 2. clôturer la journée */
const EtapesFinDeJournee = ({ avecCaisse }) => {
  const [caisse, setCaisse] = useState(undefined); // undefined = inconnu, null = fermée
  useEffect(() => {
    if (!avecCaisse) return;
    getCaisseCourante().then((r) => setCaisse(r.data.data || null)).catch(() => setCaisse(undefined));
  }, [avecCaisse]);
  const ouverte = !!caisse;
  const etape = (n, actif, fait, icone, titre, texte) => (
    <div className={`fdj-etape ${actif ? "actif" : ""} ${fait ? "fait" : ""}`}>
      <div className="fdj-num">{fait ? <FaCheckCircle /> : n}</div>
      <div>
        <div className="fdj-titre">{icone} {titre}</div>
        <div className="fdj-texte">{texte}</div>
      </div>
    </div>
  );
  return (
    <div className="fdj-etapes">
      {avecCaisse && etape(1, ouverte, caisse === null, <FaCashRegister />, "Fermer la caisse",
        ouverte ? `Caisse ${caisse.numero} ouverte : comptez les espèces puis fermez-la (onglet Caisse).` : caisse === null ? "Caisse fermée." : "Comptez les espèces puis fermez la caisse.")}
      {etape(avecCaisse ? 2 : 1, !ouverte, false, <FaLock />, "Clôturer la journée",
        ouverte ? "Possible une fois la caisse fermée." : "Fige les chiffres du jour (onglet Clôtures). Une journée clôturée ne se modifie plus sans réouverture.")}
    </div>
  );
};

export const FinDeJourneeHub = () => {
  const { hasAnyPermission, hasModule, hasPermission } = useAuth();
  const avecCaisse = hasModule("commercial") && hasAnyPermission(["caisse", "clotures_rouvrir"]);
  return (
    <PageOnglets
      entete={<EtapesFinDeJournee avecCaisse={avecCaisse} />}
      onglets={[
        { key: "caisse", label: "1. Caisse", visible: avecCaisse, element: <Caisse /> },
        { key: "clotures", label: avecCaisse ? "2. Clôtures" : "Clôtures", visible: hasAnyPermission(["clotures", "clotures_rouvrir"]), element: <Clotures /> },
        // ✅ §2.5 Clôture de facturation (indépendante de la caisse)
        { key: "facturation", label: "Facturation des tickets", visible: hasModule("commercial") && hasPermission("ventes"), element: <FacturationTickets /> },
      ]}
    />
  );
};
