import { useState, useEffect, useMemo, useRef } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { PERIODES_VENTE, bornesPeriodeVente, libellePeriodeVente, dateCourte } from "../../utils/periodesVente";
import { useAuth } from "../../context/AuthContext";
import { peutVoirCouts } from "../../utils/droitsCouts";
import { useSearchParams, useNavigate } from "react-router-dom";
import { withBoutiqueColumn } from "../../components/common/boutiqueColumn";
import {
  FaPlus, FaSearch, FaTimes, FaTrash, FaFilter,
  FaBoxes, FaTag, FaMobileAlt, FaTrademark, FaExclamationTriangle,
  FaTimesCircle, FaPlusCircle, FaMinusCircle,
  FaCheck, FaHistory,
} from "react-icons/fa";
import {
  getStock, getStockStats, getStockReferentiels,
  incrementStock, setStockQuantite, deleteStock, getDefectueux, changerUsageMasse,
} from "../../api/stock";
import { createCommandeFournisseur } from "../../api/atelier";
import { ecrireMemoire } from "../../utils/filtresMemoire";
import { confirmer } from "../../utils/dialog";
import DataTable from "../../components/common/DataTable";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import MultiSelect from "../../components/common/MultiSelect";
import StockForm from "./StockForm";
import ProduitForm from "./ProduitForm";
import EntreeStockModal from "./EntreeStockModal";
import EtiquettesModal from "../../components/stock/EtiquettesModal";
import CataloguePicker from "../../components/stock/CataloguePicker";
import { useCatalogue } from "../../hooks/useCatalogue";
import { classerArticles } from "../../api/catalogue";
import { FormModal } from "../../components/atelier/ui";
import FicheArticle from "./FicheArticle";
import { blockInGlobalView } from "../../utils/boutiqueStorage";
import { informer } from "../../utils/dialog";
import StatCard from "../../components/common/StatCard";
import { ScanButton } from "../../components/common/ScanCode";
import AchatAppareilModal from "../../components/venteOccasion/AchatAppareilModal";
import FicheAppareilOccasion from "../../components/venteOccasion/FicheAppareilOccasion";
// ============================================================
// ✅ Filtres par défaut (tous des tableaux)
// ============================================================
const DEFAULT_FILTERS = {
  search: "",
  categorie: [],
  objet: [],
  typeArticle: [],
  marque: [],
  modele: [],
  qualite: [], // ✅ qualité de la pièce (OLED, Original…)
  etat: [],
  catalogue: "", // ✅ §2.3 nœud (et tout ce qui est en dessous) ou « aucun »
};

const StockList = () => {
  const { user, hasPermission, hasModule, isAllBoutiques, boutiqueOf, espaceActif, isAdmin, orgBoutiques = [] } = useAuth();
  // ✅ Appareils d'occasion (module atelier) : achetés ici, vendus par « Vente occasion »
  const avecOccasion = hasModule("atelier");
  // ✅ Usage affiché : pièces (Atelier) ou produits (Commerce) ; "" = tous
  //    L'onglet choisi reste en mémoire (par espace), comme la recherche
  const [usage, setUsage] = useFiltreMemoire(`stock:usage:${espaceActif || ""}`, espaceActif === "commerce" ? "vente" : "reparation");
  // Fiche à ouvrir : produit de vente (commerce) ou pièce de réparation (atelier)
  const ficheProduitPour = (row) => {
    if (row) return row.usage === "vente" || (row.usage === "mixte" && (usage === "vente" || (!usage && espaceActif === "commerce")));
    return usage === "vente" || (!usage && espaceActif === "commerce");
  };
  const canDelete = ['ADMIN', 'SUPER_ADMIN'].includes(user?.role);
  // ✅ "stock:read" = consultation seule (pas d'ajout / modification)
  const canWrite = hasPermission('stock');
  const peutCommander = hasModule('achats') && (hasPermission('achats') || hasPermission('depenses')); // ✅ 2026-12-28
  const voitCouts = peutVoirCouts(hasPermission); // ✅ §3.1

  const [filtresOuverts, setFiltresOuverts] = useState(false); // téléphone : critères repliés
  const [stocks, setStocks] = useState([]);
  const [correction, setCorrection] = useState(null); // ✅ 2026-12-23 : recherche qui tolère les fautes
  const [stats, setStats] = useState(null);
  const navigate = useNavigate();
  const [usageMasse, setUsageMasse] = useState(null); // ✅ 2026-12-28 : « Changer l'usage… » de la sélection
  const [commandeEnCours, setCommandeEnCours] = useState(false);
  const [referentiels, setReferentiels] = useState({
    typesArticle: [],
    categories: [],
    objets: [],
    marques: [],
    modeles: [],
    qualites: [],
  });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useFiltreMemoire("stock:filters", DEFAULT_FILTERS);
  // ✅ Cahier V1.9 §1 : « Quantité vendue » — année en cours (1er janvier → aujourd'hui) par défaut,
  //    période et boutique gardées pendant la recherche, la pagination et le retour à la liste
  const [choixVendus, setChoixVendus] = useFiltreMemoire("stock:vendus", () => ({ mode: "annee", libre: {}, boutique: "" }));
  const periodeVendus = bornesPeriodeVente(choixVendus.mode, choixVendus.libre);
  const boutiquesVendus = user?.boutiquesAccessibles || [];
  const porteeVendus = choixVendus.boutique === "toutes" ? "Toutes mes boutiques"
    : (boutiquesVendus.find((b) => String(b._id) === String(choixVendus.boutique))?.nom || (isAllBoutiques ? "Boutique de chaque article" : "Boutique connectée"));

  const [showForm, setShowForm] = useState(false);
  const [achatOccasion, setAchatOccasion] = useState(false);
  const [ficheOccasion, setFicheOccasion] = useState(null); // id de l'appareil d'occasion ouvert
  const [editing, setEditing] = useState(null);
  const [entreePour, setEntreePour] = useState(null); // ✅ produit pour la modale d'entrée en stock
  const [formulaireProduit, setFormulaireProduit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [showDeleteMany, setShowDeleteMany] = useState(false);
  const [deletingMany, setDeletingMany] = useState(false);
  const [historyFor, setHistoryFor] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [editQte, setEditQte] = useState({});

  const [selectedRows, setSelectedRows] = useState([]);
  const [etiquettesPour, setEtiquettesPour] = useState(null); // ✅ §2.2 articles à étiqueter
  const catalogue = useCatalogue(); // ✅ §2.3
  const [classement, setClassement] = useState(null); // { noeud } : « Classer dans… » la sélection
  const [toggleCleared, setToggleCleared] = useState(false);

  // ============================================================
  // Chargement
  // ============================================================
  // ✅ Changement d'onglet pendant un chargement : seule la dernière demande remplit le tableau
  //    (sinon la réponse de l'onglet précédent, plus lente, remplaçait la liste)
  const derniereDemande = useRef(0);
  const load = async () => {
    const demande = ++derniereDemande.current;
    try {
      setLoading(true);
      const params = {};

      Object.keys(filters).forEach((k) => {
        const v = filters[k];
        if (Array.isArray(v)) {
          if (v.length > 0) params[k] = v.join(",");
        } else if (v && String(v).trim() !== "") {
          params[k] = v;
        }
      });

      if (usage) params.usage = usage;
      if (periodeVendus.from) params.vendusDu = periodeVendus.from;
      if (periodeVendus.to) params.vendusAu = periodeVendus.to;
      if (choixVendus.boutique) params.vendusBoutique = choixVendus.boutique;
      const [res, statsRes, defRes] = await Promise.all([
        getStock(params),
        getStockStats(["reparation", "vente", "occasion"].includes(usage) ? { usage } : {}),
        getDefectueux({ statut: "en_cours" }).catch(() => null), // ✅ articles défectueux (hors stock vendable)
      ]);
      if (demande !== derniereDemande.current) return;
      const defs = new Map();
      (defRes?.data?.data || []).forEach((d) => {
        const id = String(d.stock?._id || d.stock);
        defs.set(id, (defs.get(id) || 0) + Number(d.quantite || 0));
      });
      setStocks((res.data.data || []).map((x) => (defs.has(String(x._id)) ? { ...x, defectueux: defs.get(String(x._id)) } : x)));
      setCorrection(res.data.correction || null);
      setStats(statsRes.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      if (demande === derniereDemande.current) setLoading(false);
    }
  };

  // ✅ Marque / modèle créé ou modifié depuis le formulaire : filtres de la liste à jour
  const majReferentiel = (cle, item) => setReferentiels((r) => ({
    ...r,
    [cle]: [...(r[cle] || []).filter((x) => String(x._id) !== String(item._id)), item]
      .sort((a, b) => String(a.nom).localeCompare(String(b.nom), "fr")),
  }));

  useEffect(() => {
    (async () => {
      try {
        const res = await getStockReferentiels();
        setReferentiels(res.data.data);
      } catch (err) {
        console.error("Erreur chargement référentiels:", err);
      }
    })();
  }, []);

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [filters, usage, periodeVendus.from, periodeVendus.to, choixVendus.boutique]);

  // ✅ Bouton « + Nouveau → Produit » de l'en-tête : /stock?nouveau=1
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (!sp.get("nouveau")) return;
    const n = new URLSearchParams(sp); n.delete("nouveau"); setSp(n, { replace: true });
    if (!canWrite || blockInGlobalView()) return;
    if (sp.get("nouveau") === "occasion" && avecOccasion) { setUsage("occasion"); setAchatOccasion(true); return; }
    setEditing(null);
    setFormulaireProduit(ficheProduitPour(null));
    setShowForm(true);
  }, [sp]); // eslint-disable-line react-hooks/exhaustive-deps

  // ============================================================
  // Handlers
  // ============================================================
  const handleIncrement = async (id, delta) => {
    try {
      setBusyId(id);
      await incrementStock(id, delta);
      load();
    } catch (err) {
      informer({ title: "Erreur", message: err?.response?.data?.message || "Erreur", variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const handleSetQuantite = async (id) => {
    const val = editQte[id];
    if (val === undefined || val === "") return;
    try {
      setBusyId(id);
      await setStockQuantite(id, Number(val));
      setEditQte((prev) => {
        const c = { ...prev };
        delete c[id];
        return c;
      });
      load();
    } catch (err) {
      informer({ title: "Erreur", message: err?.response?.data?.message || "Erreur", variant: "danger" });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!canDelete || !toDelete) return;
    try {
      await deleteStock(toDelete._id);
      setShowDelete(false);
      setToDelete(null);
      load();
    } catch (err) {
      informer({ title: "Erreur", message: err?.response?.data?.message || "Erreur", variant: "danger" });
    }
  };

  const handleDeleteMany = async () => {
    if (!canDelete || selectedRows.length === 0) return;
    try {
      setDeletingMany(true);
      for (const row of selectedRows) {
        await deleteStock(row._id);
      }
      setShowDeleteMany(false);
      clearSelection();
      load();
    } catch (err) {
      informer({ title: "Erreur", message: err?.response?.data?.message || "Erreur", variant: "danger" });
    } finally {
      setDeletingMany(false);
    }
  };

  const clearSelection = () => {
    setSelectedRows([]);
    setToggleCleared((prev) => !prev);
  };

  // ✅ 2026-12-28 : bon de commande fournisseur en brouillon avec la sélection.
  //    Quantité proposée : de quoi revenir à 2 × le seuil d'alerte (moins ce qui est déjà commandé), sinon 1.
  const commanderSelection = async () => {
    if (blockInGlobalView()) return;
    const lignes = selectedRows
      .filter((r) => (r.usage || "reparation") !== "occasion")
      .map((r) => {
        const seuil = Number(r.seuilAlerte) || 0;
        const manque = seuil > 0 ? seuil * 2 - (Number(r.quantite) || 0) - (Number(r.enCommande?.quantite) || 0) : 1;
        return { stock: r._id, quantite: Math.max(1, manque) };
      });
    if (!lignes.length) return;
    const destination = usage === "vente" ? "vente" : usage === "reparation" ? "reparation" : "";
    try {
      setCommandeEnCours(true);
      const r = await createCommandeFournisseur({ lignes, destination });
      const numero = r.data?.data?.numero || "";
      clearSelection();
      const ouvrir = await confirmer({
        title: "Bon de commande",
        message: `Brouillon ${numero} créé avec ${lignes.length} article(s). Choisissez le fournisseur, vérifiez les quantités puis validez-le dans Achats → Bons de commande.`,
        confirmText: "Ouvrir les achats",
        cancelText: "Rester ici",
        variant: "success",
      });
      if (ouvrir) { ecrireMemoire("achats:onglet", "commandes"); navigate("/achats"); }
    } catch (e) {
      informer({ title: "Bon de commande", message: e?.response?.data?.message || "Erreur", variant: "danger" });
    } finally {
      setCommandeEnCours(false);
    }
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    clearSelection();
  };

  const activeCount = useMemo(() => {
    let count = 0;
    Object.values(filters).forEach((v) => {
      if (Array.isArray(v)) count += v.length;
      else if (v && String(v).trim() !== "") count += 1;
    });
    return count;
  }, [filters]);

  const hasActiveFilters = activeCount > 0;

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleMultiChange = (name, values) => {
    setFilters((prev) => {
      const next = { ...prev, [name]: values };
      if (name === "objet") {
        next.marque = [];
        next.modele = [];
      }
      if (name === "marque") {
        next.modele = [];
      }
      if (name === "typeArticle") next.qualite = [];
      return next;
    });
  };

  // ============================================================
  // Filtres cascade
  // ============================================================
  const marquesFiltrees = useMemo(() => {
    if (filters.objet.length === 0) return referentiels.marques;
    return referentiels.marques.filter((m) => {
      const objetId = typeof m.objet === "object" && m.objet !== null ? m.objet._id : m.objet;
      return !objetId || filters.objet.includes(String(objetId));
    });
  }, [referentiels.marques, filters.objet]);

  const modelesFiltres = useMemo(() => {
    if (filters.marque.length === 0) return referentiels.modeles;
    return referentiels.modeles.filter((m) => {
      const marqueId = typeof m.marque === "object" && m.marque !== null ? m.marque._id : m.marque;
      return !marqueId || filters.marque.includes(String(marqueId));
    });
  }, [referentiels.modeles, filters.marque]);

  // ============================================================
  // Options MultiSelect
  // ============================================================
  const categorieOptions = useMemo(
    () =>
      [...referentiels.categories]
        .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
        .map((c) => ({ value: c._id, label: c.nom })),
    [referentiels.categories]
  );

  const objetOptions = useMemo(
    () =>
      [...referentiels.objets]
        .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
        .map((o) => ({ value: o._id, label: o.nom })),
    [referentiels.objets]
  );

  const typeArticleOptions = useMemo(
    () =>
      [...referentiels.typesArticle]
        .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
        .map((t) => ({ value: t._id, label: t.nom })),
    [referentiels.typesArticle]
  );

  const marqueOptions = useMemo(
    () =>
      [...marquesFiltrees]
        .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
        .map((m) => ({ value: m._id, label: m.nom })),
    [marquesFiltrees]
  );

  const modeleOptions = useMemo(
    () =>
      [...modelesFiltres]
        .sort((a, b) => (a.nom || "").localeCompare(b.nom || ""))
        .map((m) => ({ value: m._id, label: m.nom })),
    [modelesFiltres]
  );

  // ✅ Qualités : celles des types filtrés (sinon toutes, préfixées par leur type)
  const qualiteOptions = useMemo(() => {
    const types = new Map((referentiels.typesArticle || []).map((t) => [String(t._id), t.nom]));
    return (referentiels.qualites || [])
      .filter((q) => filters.typeArticle.length === 0 || filters.typeArticle.includes(String(q.typeArticle)))
      .map((q) => ({
        value: q._id,
        label: filters.typeArticle.length === 1 ? q.nom : `${types.get(String(q.typeArticle)) || "?"} — ${q.nom}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [referentiels.qualites, referentiels.typesArticle, filters.typeArticle]);

  const etatOptions = useMemo(
    () => [
      { value: "rupture", label: "🔴 Rupture" },
      { value: "faible", label: "🟡 Faible" },
    ],
    []
  );

  // ============================================================
  // Badge état
  // ============================================================
  const etatBadge = (etat, qte, seuil) => {
    const map = {
      rupture: { bg: "#fee2e2", color: "#991b1b", label: `🔴 Rupture` },
      faible: { bg: "#fef3c7", color: "#92400e", label: `🟡 Faible (${qte}/${seuil})` },
      ok: { bg: "#d1fae5", color: "#065f46", label: `🟢 ${qte}` },
    };
    const m = map[etat] || map.ok;
    return (
      <span
        style={{
          padding: "3px 10px",
          borderRadius: "12px",
          fontSize: "11px",
          fontWeight: "700",
          background: m.bg,
          color: m.color,
          display: "inline-block",
          whiteSpace: "nowrap",
        }}
      >
        {m.label}
      </span>
    );
  };

  // ============================================================
  // ✅ Colonnes DataTable — Sans colonne Historique
  // ============================================================
  const columns = useMemo(
    () => [
      {
        name: "Catégorie",
        selector: (row) => row.categorie?.nom || "",
        sortable: true,
        minWidth: "120px",
        cell: (row) => (
          <span style={{ fontWeight: "600", color: "var(--gray-800)", fontSize: "13px" }}>
            {row.categorie?.nom || "—"}
          </span>
        ),
      },
      {
        name: "Objet",
        selector: (row) => row.objet?.nom || "",
        sortable: true,
        minWidth: "110px",
        cell: (row) => (
          <span style={{ fontSize: "12.5px", color: "var(--gray-600)" }}>
            {row.objet?.nom || "—"}
          </span>
        ),
      },
      {
        name: "Type d'article",
        selector: (row) => row.designation || row.typeArticle?.nom || "",
        sortable: true,
        minWidth: "160px",
        cell: (row) => (
          <div>
          {row.designation && <div style={{ fontWeight: 700, fontSize: "12.5px", color: "var(--gray-800)", marginBottom: 3 }}>{row.designation}</div>}
          {row.reference && <div style={{ fontFamily: "monospace", fontSize: "11.5px", color: "var(--gray-600)", marginBottom: 3 }} title="Référence interne">{row.reference}</div>}
          {catalogue.actif && row.catalogue?.chemin && <div style={{ fontSize: "11px", color: "var(--gray-500)", marginBottom: 3 }} title="Catalogue">📂 {row.catalogue.chemin}</div>}
          <span
            style={{
              display: "inline-block",
              padding: "3px 10px",
              background: "var(--primary-light)",
              color: "var(--primary)",
              borderRadius: "6px",
              fontSize: "11px",
              fontWeight: "700",
              whiteSpace: "nowrap",
            }}
          >
            {row.typeArticle?.nom || "—"}
          </span>
          </div>
        ),
      },
      {
        name: "Usage",
        selector: (row) => row.usage || "reparation",
        sortable: true,
        width: "120px",
        cell: (row) => {
          const u = row.usage || "reparation";
          const [label, color, bg] = u === "occasion"
            ? ["📱 Occasion", "#7c3aed", "rgba(139,92,246,0.12)"]
            : u === "vente"
            ? ["🛒 Vente", "#b45309", "rgba(245,158,11,0.12)"]
            : u === "mixte" ? ["🔁 Les deux", "#047857", "rgba(16,185,129,0.12)"]
            : ["🔧 Réparation", "var(--primary)", "rgba(var(--primary-rgb), 0.1)"];
          return <span style={{ padding: "3px 8px", borderRadius: 6, fontSize: 11, fontWeight: 700, color, background: bg, whiteSpace: "nowrap" }}>{label}</span>;
        },
      },
      {
        name: "Marque",
        selector: (row) => row.marque?.nom || "",
        sortable: true,
        minWidth: "100px",
        cell: (row) => (
          <span style={{ fontSize: "12.5px", color: "var(--gray-600)" }}>
            {row.marque?.nom || "—"}
          </span>
        ),
      },
      {
        name: "Modèle",
        selector: (row) => row.modele?.nom || "",
        sortable: true,
        minWidth: "110px",
        cell: (row) => (
          <span style={{ fontSize: "12.5px", color: "var(--gray-600)" }}>
            {row.modele?.nom || "—"}
          </span>
        ),
      },
      {
        name: "Qualité",
        selector: (row) => row.qualite?.nom || "",
        sortable: true,
        minWidth: "100px",
        cell: (row) => (row.qualite?.nom
          ? <span className="badge" style={{ background: "var(--info-light, #e0f2fe)", color: "var(--info, #0369a1)", fontWeight: 600 }}>{row.qualite.nom}</span>
          : <span style={{ color: "var(--gray-400)" }}>—</span>),
      },
      {
        // ✅ Prix TTC : vente (comptoir / factures) et réparation (indicatif), séparés
        name: "Prix TTC",
        selector: (row) => (row.usage === "reparation" ? Number(row.prixIndicatif) || 0 : Number(row.prixVente ?? row.prixIndicatif) || 0),
        sortable: true,
        right: true,
        width: "150px",
        cell: (row) => {
          const fmt = (v) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(v) || 0);
          const u = row.usage || "reparation";
          const vente = u !== "reparation" ? Number(row.prixVente ?? row.prixIndicatif) || 0 : null;
          const rep = u !== "vente" ? Number(row.prixIndicatif) || 0 : null;
          const ligne = (lib, v, color) => (
            <div style={{ whiteSpace: "nowrap", lineHeight: 1.35 }} title={lib === "Rép." ? "Prix de réparation indicatif" : "Prix de vente"}>
              <span style={{ fontSize: "10.5px", color: "var(--gray-500)", marginRight: 4 }}>{lib}</span>
              {v > 0
                ? <span style={{ fontSize: "13px", fontWeight: 700, color }}>{fmt(v)} <span style={{ fontSize: "10.5px", fontWeight: 600, color: "var(--gray-500)" }}>DT</span></span>
                : <span style={{ fontSize: "12px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>}
            </div>
          );
          return (
            <div style={{ textAlign: "right" }}>
              {vente !== null && ligne("Vente", vente, "#10b981")}
              {/* ✅ Prix promotionnel en cours (le prix de vente normal ne change pas) */}
              {vente !== null && row.promo && (
                <div style={{ whiteSpace: "nowrap", lineHeight: 1.35 }} title={`Promotion jusqu'au ${String(row.promo.dateFin).split("-").reverse().join("/")} : prix normal ensuite`}>
                  <span style={{ fontSize: "10px", fontWeight: 800, color: "#fff", background: "#dc2626", borderRadius: 8, padding: "0 5px", marginRight: 4 }}>PROMO</span>
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#dc2626" }}>{fmt(row.promo.prix)}</span>
                </div>
              )}
              {vente !== null && row.prixGros !== null && row.prixGros !== undefined && ligne("Gros", Number(row.prixGros), "#2563eb")}
              {rep !== null && ligne("Rép.", rep, "var(--gray-700)")}
            </div>
          );
        },
      },
      {
        name: "TVA",
        selector: (row) => row.tauxTVA ?? -1,
        sortable: true,
        center: true,
        width: "80px",
        cell: (row) => (row.tauxTVA === null || row.tauxTVA === undefined
          ? <span style={{ fontSize: "12px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>
          : <span title={row.tvaVerrouillee ? "TVA figée (mouvements de stock)" : "TVA du produit"}
              style={{ display: "inline-block", padding: "3px 8px", borderRadius: 20, fontSize: 11, fontWeight: 700,
                background: Number(row.tauxTVA) === 7 ? "rgba(var(--primary-rgb), 0.12)" : "rgba(16, 185, 129, 0.12)",
                color: Number(row.tauxTVA) === 7 ? "var(--primary-dark)" : "#047857" }}>
              {Number(row.tauxTVA).toLocaleString("fr-FR")} %{row.tvaVerrouillee ? " 🔒" : ""}
            </span>),
      },
      {
        name: "__ancien_prix__",
        omit: true,
        selector: (row) => row.prixIndicatif || 0,
        cell: (row) => {
          const prix = Number(row.prixIndicatif) || 0;
          if (prix <= 0) {
            return (
              <span
                style={{
                  fontSize: "12px",
                  color: "var(--gray-400)",
                  fontStyle: "italic",
                }}
              >
                —
              </span>
            );
          }
          return (
            <span
              style={{
                fontSize: "13px",
                fontWeight: "700",
                color: "#10b981",
              }}
            >
              {new Intl.NumberFormat("fr-FR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }).format(prix)}{" "}
              <span style={{ fontSize: "10.5px", fontWeight: "600", color: "var(--gray-500)" }}>
                DT
              </span>
            </span>
          );
        },
      },
      {
        // ✅ Coût moyen d'achat : HT (TVA récupérable) et TTC
        name: "Achat moyen TTC / HT",
        omit: !voitCouts,
        selector: (row) => row.cmp ?? -1,
        sortable: true,
        right: true,
        width: "130px",
        cell: (row) => {
          if (row.cmp === null || row.cmp === undefined) return <span style={{ fontSize: "12px", color: "var(--gray-400)", fontStyle: "italic" }}>—</span>;
          const f3 = (v) => Number(v).toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
          const ttc = Number(row.cmp) * (1 + (Number(row.tauxTVA) || 0) / 100);
          return (
            <div style={{ textAlign: "right", lineHeight: 1.35 }}>
              <div style={{ fontSize: "12.5px", color: "var(--gray-800)", fontWeight: 700 }}>{f3(ttc)} <span style={{ fontSize: 10, color: "var(--gray-500)" }}>TTC</span></div>
              <div style={{ fontSize: "11.5px", color: "var(--gray-500)" }}>{f3(row.cmp)} HT</div>
            </div>
          );
        },
      },
      {
        name: "Stock",
        selector: (row) => row.quantite,
        sortable: true,
        center: true,
        width: "130px",
        cell: (row) => (
          <div style={{ textAlign: "center", lineHeight: 1.3 }}>
            {etatBadge(row.etat, row.quantite, row.seuilAlerte)}
            {row.defectueux > 0 && (
              <div style={{ fontSize: 11, color: "#b45309", fontWeight: 700, marginTop: 2 }} title="Rendus défectueux / retirés : hors stock vendable (Stock → Défectueux)">
                + {row.defectueux} défectueux
              </div>
            )}
          </div>
        ),
      },
      {
        // ✅ 2026-12-28 : quantité commandée au fournisseur (bons validés, pas encore reçus ni facturés)
        name: "En commande",
        selector: (row) => row.enCommande?.quantite || 0,
        sortable: true,
        center: true,
        width: "120px",
        omit: usage === "occasion",
        cell: (row) => {
          const q = row.enCommande?.quantite || 0;
          if (!q) return <span style={{ color: "var(--gray-400)", fontSize: 13 }}>—</span>;
          return (
            <span style={{ fontWeight: 800, fontSize: 13, color: "#2563eb" }} title={`Bons de commande : ${(row.enCommande.numeros || []).join(", ")}`}>
              + {q}
            </span>
          );
        },
      },
      {
        // ✅ Cahier V1.9 §1 : quantité vendue sur la période (ventes validées, retours déduits ;
        //    hors consommations atelier, transferts, inventaires). 0 sans vente ; tri sur tous les résultats
        name: "Qté vendue",
        selector: (row) => row.vendus?.vendu || 0,
        sortable: true,
        center: true,
        width: "120px",
        cell: (row) => {
          const v = row.vendus?.vendu || 0;
          return (
            <span style={{ fontWeight: v ? 800 : 400, fontSize: v ? 14 : 13, color: v ? "var(--gray-900)" : "var(--gray-400)" }}
              title={`Vendu du ${dateCourte(periodeVendus.from)} au ${dateCourte(periodeVendus.to)} (${porteeVendus}), retours déduits`}>
              {v}
            </span>
          );
        },
      },
      {
        name: "Ajuster",
        center: true,
        minWidth: "200px",
        cell: (row) => {
          const isBusy = busyId === row._id;
          const editVal = editQte[row._id];
          const hasEdit = editVal !== undefined && editVal !== "";
          return (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "4px",
              }}
            >
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleIncrement(row._id, -1);
                }}
                disabled={!canWrite || isBusy || row.quantite === 0}
                title="Retirer 1"
                style={btnIncrSmall}
              >
                <FaMinusCircle />
              </button>

              <input
                type="number"
                min="0"
                value={hasEdit ? editVal : row.quantite}
                onChange={(e) =>
                  setEditQte({ ...editQte, [row._id]: e.target.value })
                }
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSetQuantite(row._id);
                  if (e.key === "Escape") {
                    setEditQte((prev) => {
                      const c = { ...prev };
                      delete c[row._id];
                      return c;
                    });
                  }
                }}
                disabled={!canWrite || isBusy}
                style={{
                  width: "60px",
                  padding: "5px 6px",
                  textAlign: "center",
                  fontSize: "13px",
                  fontWeight: "700",
                  border: hasEdit
                    ? "2px solid var(--primary)"
                    : "1px solid var(--gray-300)",
                  borderRadius: "6px",
                  outline: "none",
                  background: hasEdit ? "var(--primary-light)" : "var(--surface)",
                }}
              />

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEntreePour(row); // ✅ « + » = entrée en stock (prix d'achat, CMUP)
                }}
                disabled={!canWrite || isBusy || row.usage === "occasion"}
                title={row.usage === "occasion" ? "Appareil d'occasion : 1 ligne = 1 appareil (ouvrez sa fiche)" : "Entrée en stock (quantité + prix d'achat)"}
                style={{ ...btnIncrSmall, color: "var(--success)" }}
              >
                <FaPlusCircle />
              </button>

              {hasEdit && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSetQuantite(row._id);
                  }}
                  disabled={isBusy}
                  title="Valider la quantité"
                  style={{
                    width: "26px",
                    height: "26px",
                    background: "var(--primary)",
                    color: "white",
                    border: "none",
                    borderRadius: "6px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "11px",
                  }}
                >
                  <FaCheck />
                </button>
              )}
            </div>
          );
        },
      },
    ],
    // eslint-disable-next-line
    [busyId, editQte, canDelete, periodeVendus.from, periodeVendus.to, porteeVendus]
  );

  const handleSelectedRowsChange = ({ selectedRows: rows }) => {
    setSelectedRows(rows);
  };

  // ============================================================
  // Rendu
  // ============================================================
  return (
    <div className="fade-in-up">
      {/* EN-TÊTE */}
      <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "700", color: "var(--gray-900)", marginBottom: "4px" }}>
            Stock
          </h1>
          <p style={{ fontSize: "13px", color: "var(--gray-500)", margin: 0 }}>
            {stocks.length} ligne{stocks.length > 1 ? "s" : ""} affichée{stocks.length > 1 ? "s" : ""}
            {selectedRows.length > 0 && (
              <span style={{ color: "var(--primary)", fontWeight: "600", marginLeft: "8px" }}>
                • {selectedRows.length} sélectionné(s)
              </span>
            )}
          </p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {selectedRows.length > 0 && (
            <button
              className="btn-modern btn-modern-outline"
              onClick={clearSelection}
            >
              <FaTimes /> Désélectionner
            </button>
          )}

          {/* ✅ §2.3 Classement groupé dans le catalogue */}
          {selectedRows.length > 0 && catalogue.actif && canWrite && (
            <button className="btn-modern btn-modern-outline" onClick={() => setClassement({ noeud: "" })} title="Classer les articles sélectionnés dans le catalogue">
              📂 Classer dans… ({selectedRows.length})
            </button>
          )}

          {/* ✅ 2026-12-28 : changer l'usage de plusieurs articles d'un coup */}
          {selectedRows.length > 0 && canWrite && usage !== "occasion" && (
            <button className="btn-modern btn-modern-outline" onClick={() => setUsageMasse({ usage: "" })} title="Pièce d'atelier, produit de vente ou les deux">
              🔁 Changer l'usage… ({selectedRows.length})
            </button>
          )}

          {/* ✅ 2026-12-28 : bon de commande fournisseur (brouillon) avec les articles sélectionnés */}
          {selectedRows.length > 0 && peutCommander && usage !== "occasion" && (
            <button className="btn-modern btn-modern-outline" disabled={commandeEnCours} onClick={commanderSelection} title="Préparer un bon de commande fournisseur (brouillon) avec ces articles">
              🚚 Commander ({selectedRows.length})
            </button>
          )}

          {/* ✅ §2.2 Étiquettes code-barres des articles sélectionnés */}
          {selectedRows.length > 0 && (
            <button className="btn-modern btn-modern-outline" onClick={() => setEtiquettesPour(selectedRows)} title="Imprimer les étiquettes (code-barres, référence, prix)">
              <FaTag /> Étiquettes ({selectedRows.length})
            </button>
          )}

          {selectedRows.length > 0 && canDelete && (
            <button
              className="btn-modern btn-modern-danger"
              onClick={() => setShowDeleteMany(true)}
              title={`Supprimer les ${selectedRows.length} lignes sélectionnées`}
            >
              <FaTrash /> Supprimer ({selectedRows.length})
            </button>
          )}

          {canWrite && (
            <button
              className="btn-modern btn-modern-primary"
              onClick={() => {
                if (blockInGlobalView()) return;
                if (usage === "occasion") { setAchatOccasion(true); return; }
                setEditing(null);
                setFormulaireProduit(ficheProduitPour(null));
                setShowForm(true);
              }}
            >
              <FaPlus /> {usage === "occasion" ? "Acheter un appareil d'occasion" : ficheProduitPour(null) ? "Nouveau produit" : "Nouvelle ligne"}
            </button>
          )}
        </div>
      </div>

      {/* KPI — 3 cartes (+ valeur du stock pour qui voit les coûts) — ✅ 2026-12-28 : chiffres de l'onglet affiché */}
      {stats && (
        <div className="row g-3 mb-4">
          <div className={stats.valeurStock != null ? "col-6 col-lg-3" : "col-6 col-lg-4"}>
            <KpiCard
              icon={<FaBoxes />}
              label="Lignes"
              value={stats.total}
              color="var(--primary)"
              bg="rgba(var(--primary-rgb), 0.1)"
            />
          </div>
          <div className={stats.valeurStock != null ? "col-6 col-lg-3" : "col-6 col-lg-4"}>
            <KpiCard
              icon={<FaExclamationTriangle />}
              label="En alerte"
              value={stats.enAlerte}
              color="#f59e0b"
              bg="rgba(245,158,11,0.1)"
            />
          </div>
          <div className={stats.valeurStock != null ? "col-6 col-lg-3" : "col-12 col-lg-4"}>
            <KpiCard
              icon={<FaTimesCircle />}
              label="Rupture"
              value={stats.rupture}
              color="#ef4444"
              bg="rgba(239,68,68,0.1)"
            />
          </div>
          {stats.valeurStock != null && (
            <div className="col-6 col-lg-3">
              <KpiCard
                icon={<FaTag />}
                label="Valeur du stock (coût)"
                value={`${new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(stats.valeurStock) || 0)} DT`}
                color="#047857"
                bg="rgba(16,185,129,0.1)"
              />
            </div>
          )}
        </div>
      )}

      {/* ✅ USAGE : pièces de réparation / produits de vente */}
      <div className="d-flex flex-wrap gap-2 mb-2" role="tablist" aria-label="Usage des articles">
        {[
          ["reparation", "🔧 Pièces de réparation"],
          ["vente", "🛒 Produits de vente"],
          avecOccasion && ["occasion", "📱 Appareils d'occasion"],
          ["", "Tous les articles"],
        ].filter(Boolean).map(([v, l]) => (
          <button key={v || "tous"} type="button" role="tab" aria-selected={usage === v}
            className={`btn-modern btn-sm ${usage === v ? "btn-modern-primary" : "btn-modern-outline"}`}
            onClick={() => { if (v !== usage) { setStocks([]); setUsage(v); } }}>
            {l}
          </button>
        ))}
        <span className="text-muted" style={{ fontSize: 12, alignSelf: "center" }}>
          Les articles « les deux » apparaissent dans les deux listes.
        </span>
      </div>

      {/* FILTRES */}
      <div className="card-modern mb-3" style={{ padding: "18px 20px" }}>
        <div className="filters-line filters-line-1">
          <div className="filter-item filter-item-search">
            <div className="scan-group">
              <div className="filter-search-wrapper scan-grow">
                <FaSearch className="filter-search-icon" />
                <input
                  type="text"
                  name="search"
                  className="form-control-modern"
                  placeholder="Rechercher : référence, code-barres (écrit ou scanné), nom, marque…"
                  value={filters.search}
                  onChange={handleFilterChange}
                />
              </div>
              <ScanButton onScan={(code) => setFilters((prev) => ({ ...prev, search: code }))} />
            </div>
          </div>

          {/* ✅ Cahier V1.9 §1 : période et boutique de la colonne « Qté vendue » */}
          <div className="filter-item filter-item-periode">
            <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Qté vendue</label>
            <select className="form-control-modern" value={choixVendus.mode}
              onChange={(e) => setChoixVendus({ ...choixVendus, mode: e.target.value, libre: e.target.value === "libre" ? periodeVendus : choixVendus.libre })}>
              {PERIODES_VENTE.map((p) => <option key={p.v} value={p.v}>{libellePeriodeVente(p.v)}</option>)}
            </select>
          </div>
          {choixVendus.mode === "libre" && (
            <>
              <div className="filter-item filter-item-periode">
                <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Du</label>
                <input type="date" className="form-control-modern" value={periodeVendus.from}
                  onChange={(e) => e.target.value && setChoixVendus({ ...choixVendus, libre: { ...periodeVendus, from: e.target.value } })} />
              </div>
              <div className="filter-item filter-item-periode">
                <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>au</label>
                <input type="date" className="form-control-modern" value={periodeVendus.to}
                  onChange={(e) => e.target.value && setChoixVendus({ ...choixVendus, libre: { ...periodeVendus, to: e.target.value } })} />
              </div>
            </>
          )}
          {boutiquesVendus.length > 1 && (
            <div className="filter-item filter-item-periode">
              <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Ventes de</label>
              <select className="form-control-modern" value={choixVendus.boutique}
                onChange={(e) => setChoixVendus({ ...choixVendus, boutique: e.target.value })}>
                <option value="">{isAllBoutiques ? "Boutique de chaque article" : "Boutique connectée"}</option>
                {boutiquesVendus.map((b) => <option key={b._id} value={b._id}>{b.nom}</option>)}
                <option value="toutes">Toutes mes boutiques et dépôts</option>
              </select>
            </div>
          )}
          <div className="filter-item" style={{ alignSelf: "flex-end", fontSize: 12, color: "var(--gray-600)", paddingBottom: 8 }}>
            Ventes du <b>{dateCourte(periodeVendus.from)}</b> au <b>{dateCourte(periodeVendus.to)}</b> · {porteeVendus}
          </div>

          {hasActiveFilters && (
            <div className="filter-item filter-item-clear">
              <button
                className="btn-modern btn-modern-outline filter-clear-btn"
                onClick={resetFilters}
              >
                <FaTimes size={12} /> Effacer{activeCount > 0 && ` (${activeCount})`}
              </button>
            </div>
          )}
        </div>

        <button type="button" className="mobile-filter-toggle" style={{ marginTop: 12, marginBottom: 0 }} onClick={() => setFiltresOuverts((o) => !o)} aria-expanded={filtresOuverts}>
          <FaFilter /> {filtresOuverts ? "Masquer les critères" : "Plus de critères"}
          {activeCount > 0 && <span className="count">{activeCount}</span>}
        </button>
        <div className={`filters-line filters-line-2 mobile-collapsible ${filtresOuverts ? "" : "collapsed"}`}>
          <div className="filter-item">
            <MultiSelect
              label="Catégorie"
              icon={<FaTag size={10} />}
              options={categorieOptions}
              value={filters.categorie}
              onChange={(v) => handleMultiChange("categorie", v)}
              placeholder="Toutes"
            />
          </div>

          {catalogue.actif && (
            <div className="filter-item">
              <label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>📂 Classement</label>
              <select className="form-control-modern" value={filters.catalogue} onChange={(e) => setFilters((prev) => ({ ...prev, catalogue: e.target.value }))}>
                <option value="">Tout</option>
                <option value="aucun">Non classés</option>
                {catalogue.noeuds.map((n) => <option key={n._id} value={n._id}>{"  ".repeat(n.niveau - 1)}{n.nom}</option>)}
              </select>
            </div>
          )}

          <div className="filter-item">
            <MultiSelect
              label="Objet"
              icon={<FaMobileAlt size={10} />}
              options={objetOptions}
              value={filters.objet}
              onChange={(v) => handleMultiChange("objet", v)}
              placeholder="Tous"
            />
          </div>

          <div className="filter-item">
            <MultiSelect
              label="Type d'article"
              icon={<FaFilter size={10} />}
              options={typeArticleOptions}
              value={filters.typeArticle}
              onChange={(v) => handleMultiChange("typeArticle", v)}
              placeholder="Tous"
            />
          </div>

          <div className="filter-item">
            <MultiSelect
              label="Marque"
              icon={<FaTrademark size={10} />}
              options={marqueOptions}
              value={filters.marque}
              onChange={(v) => handleMultiChange("marque", v)}
              placeholder="Toutes"
            />
          </div>

          <div className="filter-item">
            <MultiSelect
              label="Modèle"
              icon={<FaMobileAlt size={10} />}
              options={modeleOptions}
              value={filters.modele}
              onChange={(v) => handleMultiChange("modele", v)}
              placeholder="Tous"
            />
          </div>

          {qualiteOptions.length > 0 && (
            <div className="filter-item">
              <MultiSelect
                label="Qualité"
                icon={<FaTag size={10} />}
                options={qualiteOptions}
                value={filters.qualite}
                onChange={(v) => handleMultiChange("qualite", v)}
                placeholder="Toutes"
              />
            </div>
          )}

          <div className="filter-item">
            <MultiSelect
              label="État"
              icon={<FaExclamationTriangle size={10} />}
              options={etatOptions}
              value={filters.etat}
              onChange={(v) => handleMultiChange("etat", v)}
              placeholder="Tous"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div
            style={{
              marginTop: "12px",
              fontSize: "11.5px",
              color: "var(--gray-500)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span>🔎</span>
            <span>{stocks.length} résultat(s) avec filtres actifs</span>
          </div>
        )}
      </div>

      {correction && stocks.length > 0 && (
        <div className="at-alert at-alert-info mb-2" role="status">
          <span>Aucun article ne correspond exactement à « {filters.search} » — résultats pour « <b>{correction}</b> ».</span>
        </div>
      )}

      {/* ✅ DATATABLE — avec icône FaHistory pour "Voir" */}
      <div style={{ width: "100%", overflow: "hidden" }}>
        <DataTable tableId={`stock-${usage || "tous"}`}
          columns={withBoutiqueColumn(columns, isAllBoutiques, boutiqueOf)}
          data={stocks}
          loading={loading}
          searchable={false}
          emptyMessage="Aucune ligne de stock"
          emptyGuide={{
            texte: usage === "occasion"
              ? "Achetez ici un appareil d'occasion (téléphone, PC…) : il entre en stock à son prix d'achat exact. Vous le vendez ensuite depuis « Vente occasion »."
              : "Ajoutez ici ce que vous vendez ou utilisez en réparation : nom, prix, quantité. Le stock se met ensuite à jour tout seul à chaque vente.",
            action: canWrite ? (usage === "occasion"
              ? { label: "Acheter un appareil d'occasion", onClick: () => { if (!blockInGlobalView()) setAchatOccasion(true); } }
              : { label: ficheProduitPour(null) ? "Ajouter un produit" : "Ajouter une pièce", onClick: () => { setEditing(null); setFormulaireProduit(ficheProduitPour(null)); if (!blockInGlobalView()) setShowForm(true); } }) : null,
            video: "ajout-produit",
          }}
          selectableRows={true}
          onSelectedRowsChange={handleSelectedRowsChange}
          clearSelectedRows={toggleCleared}
          viewIcon={<FaHistory size={12} />}
          viewTitle="Fiche et historique (ou double-clic sur la ligne)"
          onView={(row) => setHistoryFor(row)}
          onRowDoubleClicked={(row) => setHistoryFor(row)}
          onEdit={
            canWrite
              ? (row) => {
                  if (row.usage === "occasion") { setFicheOccasion(row._id); return; }
                  setEditing(row);
                  setFormulaireProduit(ficheProduitPour(row));
                  if (!blockInGlobalView()) setShowForm(true);
                }
              : undefined
          }
          onDelete={
            canDelete
              ? (row) => {
                  setToDelete(row);
                  setShowDelete(true);
                }
              : undefined
          }
        />
      </div>

      {/* MODALES */}
      {usageMasse && (
        <FormModal show title={`Changer l'usage de ${selectedRows.length} article(s)`} submitLabel="Changer" busy={false} onClose={() => setUsageMasse(null)}
          onSubmit={async () => {
            if (!usageMasse.usage) { informer({ title: "Usage", message: "Choisissez le nouvel usage", variant: "warning" }); return; }
            try {
              const r = await changerUsageMasse(selectedRows.map((x) => x._id), usageMasse.usage);
              setUsageMasse(null);
              clearSelection();
              load();
              informer({ title: "Usage", message: r.data.message, variant: "success" });
            } catch (e) { informer({ title: "Usage", message: e?.response?.data?.message || "Erreur", variant: "danger" }); }
          }}>
          <div className="d-flex flex-column gap-2">
            {[["reparation", "🔧 Pièce de réparation (atelier)"], ["vente", "🛒 Produit de vente (comptoir)"], ["mixte", "🔁 Les deux"]].map(([v, l]) => (
              <label key={v} className="d-flex align-items-center gap-2" style={{ fontSize: 14, cursor: "pointer" }}>
                <input type="radio" name="usageMasse" checked={usageMasse.usage === v} onChange={() => setUsageMasse({ usage: v })} />
                {l}
              </label>
            ))}
          </div>
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Le stock, les prix et l'historique ne changent pas. Les appareils d'occasion ne sont pas concernés. Chaque changement est noté dans l'historique de l'article.</div>
        </FormModal>
      )}
      {classement && (
        <FormModal show title={`Classer ${selectedRows.length} article(s) dans le catalogue`} submitLabel="Classer" busy={false} onClose={() => setClassement(null)}
          onSubmit={async () => {
            try {
              const r = await classerArticles(selectedRows.map((x) => x._id), classement.noeud || null, !!classement.toutes);
              setClassement(null);
              clearSelection();
              load();
              informer({ title: "Catalogue", message: r.data.message, variant: "success" });
            } catch (e) { informer({ title: "Catalogue", message: e?.response?.data?.message || "Erreur", variant: "danger" }); }
          }}>
          <CataloguePicker noeuds={catalogue.noeuds} niveaux={catalogue.niveaux} value={classement.noeud} onChange={(v) => setClassement((c) => ({ ...c, noeud: v }))} />
          {isAdmin() && orgBoutiques.length > 1 && (
            <label className="d-flex align-items-center gap-2 mt-2" style={{ fontSize: 13, cursor: "pointer" }}>
              <input type="checkbox" checked={!!classement.toutes} onChange={(e) => setClassement((c) => ({ ...c, toutes: e.target.checked }))} />
              Aussi dans les autres boutiques (articles de même référence)
            </label>
          )}
          <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>Le stock, les prix et l'historique des articles ne changent pas. Leurs ventes passées comptent dans ce niveau du catalogue.</div>
        </FormModal>
      )}
      {etiquettesPour && (
        <EtiquettesModal articles={etiquettesPour} onClose={() => setEtiquettesPour(null)} onCodesGeneres={() => load()} />
      )}
      {entreePour && (
        <EntreeStockModal
          stock={entreePour}
          onClose={() => setEntreePour(null)}
          onSaved={() => { setEntreePour(null); load(); }}
        />
      )}
      {/* ✅ Produit de vente → fiche commerciale (prix achat / vente HT-TTC, TVA, marge) */}
      {showForm && formulaireProduit && (
        <ProduitForm
          stock={editing}
          referentiels={referentiels}
          onReferentielsChange={majReferentiel}
          onClose={() => { setShowForm(false); setEditing(null); }}
          onSaved={() => { setShowForm(false); setEditing(null); load(); }}
        />
      )}
      {showForm && !formulaireProduit && (
        <StockForm
          stock={editing}
          referentiels={referentiels}
          onReferentielsChange={majReferentiel}
          onCreated={load}
          onClose={() => {
            setShowForm(false);
            setEditing(null);
          }}
          onSaved={() => {
            setShowForm(false);
            setEditing(null);
            load();
          }}
        />
      )}

      {/* ✅ Appareils d'occasion : achat et fiche (frais, modification, annulation) */}
      {achatOccasion && (
        <AchatAppareilModal
          onClose={() => setAchatOccasion(false)}
          onSaved={(a) => {
            setAchatOccasion(false);
            load();
            informer({ title: "Appareil d'occasion", message: `${a?.appareil || "Appareil"} entré en stock (réf. ${a?.reference || "—"}). Vendez-le depuis « Vente occasion ».`, variant: "success" });
          }}
        />
      )}
      {ficheOccasion && (
        <FicheAppareilOccasion
          id={ficheOccasion}
          isAdmin={isAdmin()}
          onClose={() => setFicheOccasion(null)}
          onChange={() => load()}
        />
      )}

      {historyFor && (
        <FicheArticle stock={historyFor} periode={periodeVendus} onClose={() => setHistoryFor(null)} onChanged={load} />
      )}

      {canDelete && showDelete && toDelete && (
        <ConfirmDialog
          show={showDelete}
          onClose={() => {
            setShowDelete(false);
            setToDelete(null);
          }}
          onConfirm={handleDelete}
          title="Supprimer la ligne de stock ?"
          message={`Voulez-vous supprimer "${toDelete.designation ? toDelete.designation + " " : ""}${toDelete.typeArticle?.nom || ""} ${toDelete.marque?.nom || ""} ${toDelete.modele?.nom || ""}" (qté: ${toDelete.quantite}) ? Cette action est irréversible.`}
          confirmText="Supprimer"
        />
      )}

      {canDelete && showDeleteMany && (
        <ConfirmDialog
          show={showDeleteMany}
          onClose={() => setShowDeleteMany(false)}
          onConfirm={handleDeleteMany}
          title={`Supprimer ${selectedRows.length} ligne(s)`}
          message={`Êtes-vous sûr de vouloir supprimer les ${selectedRows.length} lignes sélectionnées ?\n\nCette action est irréversible.`}
          confirmText={deletingMany ? "Suppression..." : "Supprimer tout"}
        />
      )}

      {/* STYLES */}
      <style>{`
        .filters-line {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: flex-end;
          width: 100%;
        }
        .filters-line-1 {
          margin-bottom: 16px;
          padding-bottom: 16px;
          border-bottom: 1px dashed var(--gray-200);
        }

        .filter-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }
        .filter-item-search {
          flex: 1 1 320px;
          min-width: min(220px, 100%);
        }
        .filter-item-clear {
          flex: 0 0 auto;
        }
        .filter-item-periode {
          flex: 0 1 160px;
        }
        .filter-item-periode .form-control-modern { height: 44px; }
        .filters-line-2 > .filter-item {
          flex: 1 1 180px;
          min-width: 150px;
        }

        .filter-search-wrapper {
          position: relative;
          width: 100%;
        }
        .filter-search-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--gray-400);
          font-size: 13px;
          pointer-events: none;
          z-index: 1;
        }
        .filter-search-wrapper .form-control-modern {
          padding-left: 40px !important;
          width: 100%;
          height: 44px;
        }

        .filter-clear-btn {
          height: 44px;
          padding: 0 18px;
          white-space: nowrap;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        @media (max-width: 1200px) and (min-width: 993px) {
          .filters-line-2 > .filter-item {
            flex: 1 1 calc(33.333% - 8px);
            min-width: 140px;
          }
        }
        @media (max-width: 992px) {
          .filter-item-search {
            flex: 1 1 100%;
          }
          .filter-item-clear {
            flex: 1 1 100%;
          }
          .filter-clear-btn {
            width: 100%;
            justify-content: center;
          }
          .filters-line-2 > .filter-item {
            flex: 1 1 calc(50% - 6px);
          }
        }
        @media (max-width: 576px) {
          .filters-line {
            gap: 10px;
          }
          .filter-item-periode { flex: 1 1 calc(50% - 5px); }
          .filter-item-search,
          .filter-item-clear,
          .filters-line-2 > .filter-item {
            flex: 1 1 100%;
            min-width: 0;
          }
        }

        .rdt_TableHeadRow { min-height: 42px !important; }
        .rdt_TableRow { min-height: 52px !important; }
        .rdt_TableCell { padding: 8px 10px !important; font-size: 12.5px !important; }
        .rdt_TableCol { padding: 8px 10px !important; }
        .rdt_TableWrapper { width: 100% !important; overflow-x: auto !important; }
        .rdt_Table { width: 100% !important; }
      `}</style>
    </div>
  );
};

// ============================================================
// Sous-composants & styles
// ============================================================
// eslint-disable-next-line no-unused-vars
const KpiCard = ({ isText, ...rest }) => (
  <StatCard {...rest} />
);

const btnIncrSmall = {
  background: "none",
  border: "none",
  cursor: "pointer",
  fontSize: "16px",
  color: "var(--danger)",
  padding: "2px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  transition: "transform 100ms ease",
};

export default StockList;