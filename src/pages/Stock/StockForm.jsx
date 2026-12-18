import { useState, useEffect, useMemo, useRef } from "react";
import {
  FaTimes, FaPlus, FaTag, FaBox, FaCheck, FaBan, FaSave,
} from "react-icons/fa";
import { informer } from "../../utils/dialog";
import { createStock, updateStock, genererCodeBarre } from "../../api/stock";
import apiClient from "../../api/client";
import { createTypeArticle } from "../../api/typeArticles";
import { createQualite } from "../../api/qualites";
import SearchSelect from "../../components/reparations/SearchSelect";
import { useAuth } from "../../context/AuthContext";
import { peutVoirCouts } from "../../utils/droitsCouts";
import { getParametresAtelier } from "../../api/atelier";
import TvaInput from "../../components/common/TvaInput";
import { CodeInput } from "../../components/common/ScanCode";
import ReferenceInput from "../../components/stock/ReferenceInput";
import BoutiquesVente from "../../components/stock/BoutiquesVente";
import { enregistrerBoutiquesVente } from "../../components/stock/boutiquesVenteApi";
import CataloguePicker from "../../components/stock/CataloguePicker";
import { useCatalogue } from "../../hooks/useCatalogue";
import { versTTC, versHT } from "../../utils/tva";
import { raccourcisDe, useRaccourcis, libelleTouche } from "../../utils/raccourcis";
import { useReferentielsLocaux } from "../../hooks/useReferentielsLocaux";
import QuickCreateMarqueModal from "../../components/reparations/QuickCreateMarqueModal";
import QuickCreateModeleModal from "../../components/reparations/QuickCreateModeleModal";

const getDraftKey = (stockId) =>
  stockId ? `stock_draft_edit_${stockId}` : "stock_draft_new";

// onCreated : pièce créée par « Enregistrer et ajouter une autre » (liste à recharger, formulaire gardé ouvert)
// onReferentielsChange(cle, item) : marque / modèle créé ou modifié sur place (liste du parent à mettre à jour)
const StockForm = ({ stock, referentiels: referentielsRecus, onClose, onSaved, onCreated, onReferentielsChange }) => {
  const { espaceActif, isAdmin, hasPermission, hasAnyPermission, orgBoutiques = [] } = useAuth();
  // ✅ Marque / modèle : créer ou modifier sans quitter le formulaire
  const [referentiels, majReferentiel] = useReferentielsLocaux(referentielsRecus, onReferentielsChange);
  const peutCreerCatalogue = hasAnyPermission(["marques", "modeles", "reparations", "stock"]);
  const [quickMarque, setQuickMarque] = useState(null); // null = fermé, {} = création, {marque} = modification
  const [quickModele, setQuickModele] = useState(null);
  const [toutesBoutiques, setToutesBoutiques] = useState(false); // ✅ §2.4
  const [boutiquesVente, setBoutiquesVente] = useState(null); // ✅ boutiques où l'article est vendu (null = inchangé)
  const appliquerBoutiques = (id) => enregistrerBoutiquesVente(id, boutiquesVente);
  const isEdit = !!stock;
  const catalogue = useCatalogue(); // ✅ §2.3
  // ✅ ADMIN ou permission « Modifier tous les champs d'un produit » : classement, TVA figée, CMP modifiables
  const peutTout = isAdmin() || hasPermission("stock_modifier_tout");
  const voitCouts = peutVoirCouts(hasPermission); // ✅ §3.1
  const verrou = isEdit && !peutTout;
  const draftKey = getDraftKey(stock?._id);

  const [form, setForm] = useState({
    categorie: stock?.categorie?._id || stock?.categorie || "",
    objet: stock?.objet?._id || stock?.objet || "",
    typeArticle: stock?.typeArticle?._id || stock?.typeArticle || "",
    marque: stock?.marque?._id || stock?.marque || "",
    modele: stock?.modele?._id || stock?.modele || "",
    qualite: stock?.qualite?._id || stock?.qualite || "",
    quantite: stock?.quantite ?? 0,
    seuilAlerte: stock?.seuilAlerte ?? 2,
    prixIndicatif: stock?.prixIndicatif ?? 0,
    // ✅ Prix de vente distinct du prix de réparation (anciens articles de vente : prix unique)
    prixVente: stock?.prixVente ?? (stock && stock.usage !== "reparation" ? stock.prixIndicatif ?? "" : ""),
    tauxTVA: stock?.tvaSource === "categorie" ? "" : (stock?.tauxTVA ?? ""), // ✅ §2.8 vide = suit sa catégorie
    coutUnitaireTTC: "",
    observation: stock?.observation || "",
    // ✅ Fiche article (module atelier)
    code: stock?.code || "",
    reference: stock?.reference || "",
    catalogue: stock?.catalogue?._id || stock?.catalogue || "", // ✅ §2.3
    cmp: stock?.cmp ?? "",
    unite: stock?.unite || "pièce",
    coutManuel: stock?.coutManuel ?? "",
    coutUnitaire: "",
    commissionActive: stock?.commissionActive !== false,
    // ✅ Usage : nouvel article = selon l'espace (Commerce → produit de vente)
    usage: stock?.usage || (espaceActif === "commerce" ? "vente" : "reparation"),
  });

  const [typesArticle, setTypesArticle] = useState(referentiels.typesArticle || []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hasDraft, setHasDraft] = useState(false);

  const [showAddType, setShowAddType] = useState(false);
  const [newTypeNom, setNewTypeNom] = useState("");
  const [creatingType, setCreatingType] = useState(false);

  const formRef = useRef(form);
  useEffect(() => { formRef.current = form; }, [form]);

  const firstLoadRef = useRef(true);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // ✅ TVA : taux autorisés de la boutique, défaut pour un nouvel article, figée après mouvements
  const [paramsAt, setParamsAt] = useState(null);
  useEffect(() => {
    getParametresAtelier().then((r) => {
      const p = r.data.data;
      setParamsAt(p);
    }).catch(() => {});
  }, []);
  const tvaFigee = !!stock?.tvaVerrouillee && !peutTout;
  // ✅ §2.8 Champ vide = taux de la catégorie (catalogue, sinon type d'article ; 0 % si non renseigné)
  const [tauxCat, setTauxCat] = useState(null);
  useEffect(() => {
    let actif = true;
    apiClient.get("/stock/tva/categorie", { params: { catalogue: form.catalogue || undefined, typeArticle: form.typeArticle || undefined } })
      .then((r) => { if (actif) setTauxCat(r.data?.data || null); }).catch(() => {});
    return () => { actif = false; };
  }, [form.catalogue, form.typeArticle]);
  const tvaNum = form.tauxTVA === "" ? Number(tauxCat?.taux ?? 0) : Number(form.tauxTVA);
  // ✅ CMP saisi en TTC (le HT, enregistré, se calcule)
  const [cmpTTC, setCmpTTC] = useState(() => (stock?.cmp !== null && stock?.cmp !== undefined ? String(versTTC(stock.cmp, tvaNum)) : ""));
  const changerCmpTTC = (v) => { setCmpTTC(v); set("cmp", v === "" ? "" : versHT(v, tvaNum)); };
  const setTva = (v) => setForm((f) => ({ ...f, tauxTVA: v, coutUnitaireTTC: versTTC(f.coutUnitaire, v === "" ? tvaNum : v) }));
  const setCoutHT = (v) => setForm((f) => ({ ...f, coutUnitaire: v, coutUnitaireTTC: versTTC(v, tvaNum) }));
  const setCoutTTC = (v) => setForm((f) => ({ ...f, coutUnitaireTTC: v, coutUnitaire: versHT(v, tvaNum) }));

  // ✅ Saisie au clavier : Entrée = champ suivant ; choix dans une liste = champ suivant
  const formElRef = useRef(null);
  const champsFocusables = () => [...(formElRef.current?.querySelectorAll("input, select, textarea") || [])]
    .filter((el) => !el.disabled && el.tabIndex !== -1 && el.type !== "hidden" && el.offsetParent !== null);
  const focusSuivant = (el) => {
    const l = champsFocusables();
    const i = l.indexOf(el);
    if (i >= 0 && l[i + 1]) { l[i + 1].focus(); l[i + 1].select?.(); }
  };
  /** Après un choix dans une liste (Entrée ou clic) : champ suivant. */
  const avancer = (v) => {
    if (!v) return;
    const el = document.activeElement;
    setTimeout(() => focusSuivant(el), 0);
  };
  const onKeyDownForm = (e) => {
    if (e.key !== "Enter" || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t.tagName !== "INPUT" && t.tagName !== "SELECT") return;
    e.preventDefault(); // jamais d'enregistrement par Entrée (F1 / bouton)
    focusSuivant(t);
  };
  const [ajoutees, setAjoutees] = useState(0); // « Enregistrer et ajouter une autre »
  // Ouverture : curseur dans le premier champ
  useEffect(() => {
    if (isEdit) return undefined;
    const t = setTimeout(() => { const l = champsFocusables(); l[0]?.focus(); }, 300);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setTypesArticle(referentiels.typesArticle || []);
  }, [referentiels.typesArticle]);

  // ============================================================
  // ✅ Helpers brouillon
  // ============================================================
  const saveDraft = () => {
    if (isEdit) return;
    const f = formRef.current;
    const hasContent =
      !!f.categorie || !!f.typeArticle || !!f.objet || !!f.marque ||
      !!f.modele || Number(f.quantite) > 0 || !!f.observation ||
      Number(f.seuilAlerte) !== 2 || Number(f.prixIndicatif) > 0;
    if (!hasContent) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(f));
    } catch { /* ignore */ }
  };

  const clearDraft = () => {
    localStorage.removeItem(draftKey);
    setHasDraft(false);
  };

  // ============================================================
  // ✅ Restauration brouillon au premier chargement
  // ============================================================
  useEffect(() => {
    if (!firstLoadRef.current) return;
    firstLoadRef.current = false;
    if (isEdit) return;

    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft) return;

      const hasSomething =
        !!draft.categorie || !!draft.typeArticle || !!draft.objet ||
        !!draft.marque || !!draft.modele || Number(draft.quantite) > 0 ||
        !!draft.observation;

      if (hasSomething) {
        setForm((prev) => ({ ...prev, ...draft }));
        setHasDraft(true);
      }
    } catch { /* ignore */ }
    // eslint-disable-next-line
  }, []);

  // ============================================================
  // ✅ Auto-save brouillon
  // ============================================================
  useEffect(() => {
    if (isEdit) return;
    const t = setTimeout(() => saveDraft(), 800);
    return () => clearTimeout(t);
  }, [form, isEdit]);

  const handleClose = () => {
    if (!isEdit && !saving) saveDraft();
    onClose();
  };

  // ============================================================
  // Filtrage en cascade
  // ============================================================
  const marquesFiltrees = useMemo(() => {
    if (!form.objet) return referentiels.marques;
    return referentiels.marques.filter(
      (m) => String(m.objet) === String(form.objet) || !m.objet
    );
  }, [referentiels.marques, form.objet]);

  const modelesFiltres = useMemo(() => {
    if (!form.marque) return referentiels.modeles;
    return referentiels.modeles.filter(
      (m) => String(m.marque) === String(form.marque) || !m.marque
    );
  }, [referentiels.modeles, form.marque]);

  useEffect(() => {
    if (form.marque && !marquesFiltrees.some((m) => String(m._id) === String(form.marque))) {
      set("marque", "");
      set("modele", "");
    }
    // eslint-disable-next-line
  }, [form.objet]);

  useEffect(() => {
    if (form.modele && !modelesFiltres.some((m) => String(m._id) === String(form.modele))) {
      set("modele", "");
    }
    // eslint-disable-next-line
  }, [form.marque]);

  // ✅ Qualités du type d'article choisi (LCD : Original / OLED / TFT…)
  const [qualites, setQualites] = useState(referentiels.qualites || []);
  useEffect(() => { setQualites(referentiels.qualites || []); }, [referentiels.qualites]);
  const qualitesFiltrees = useMemo(
    () => qualites.filter((q) => String(q.typeArticle?._id || q.typeArticle) === String(form.typeArticle)),
    [qualites, form.typeArticle]
  );
  useEffect(() => {
    if (form.qualite && qualites.length && !qualitesFiltrees.some((q) => String(q._id) === String(form.qualite))) set("qualite", "");
    // eslint-disable-next-line
  }, [form.typeArticle, qualitesFiltrees.length]);
  // Qualité déjà donnée : seul « Modifier tous les champs » peut la changer
  const qualiteVerrou = isEdit && !peutTout && !!(stock?.qualite?._id || stock?.qualite);
  const [nouvelleQualite, setNouvelleQualite] = useState(null); // null = fermé, sinon texte saisi
  const creerQualite = async () => {
    const nom = (nouvelleQualite || "").trim();
    if (!nom || !form.typeArticle) return;
    try {
      const r = await createQualite({ nom, typeArticle: form.typeArticle });
      const q = r.data.data;
      setQualites((l) => (l.some((x) => String(x._id) === String(q._id)) ? l : [...l, q]));
      set("qualite", q._id);
      setNouvelleQualite(null);
    } catch (err) {
      setError(err?.response?.data?.message || "Erreur création qualité");
    }
  };

  // ============================================================
  // Création type à la volée
  // ============================================================
  const handleCreateType = async () => {
    const nom = newTypeNom.trim();
    if (!nom) return;

    try {
      setCreatingType(true);
      const res = await createTypeArticle(nom);
      const newType = res.data.data;

      setTypesArticle((prev) => {
        if (prev.some((t) => String(t._id) === String(newType._id))) return prev;
        return [...prev, newType];
      });

      set("typeArticle", newType._id);
      setNewTypeNom("");
      setShowAddType(false);
    } catch (err) {
      setError(err?.response?.data?.message || "Erreur création type");
    } finally {
      setCreatingType(false);
    }
  };

  const cancelAddType = () => {
    setShowAddType(false);
    setNewTypeNom("");
  };

  // ============================================================
  // Submit
  // ============================================================
  const handleSubmit = async (e, nouveau = false) => {
    e?.preventDefault?.();
    if (saving) return;
    setError("");

    if (!form.categorie) return setError("La catégorie est obligatoire");
    if (!form.typeArticle) return setError("Le type d'article est obligatoire");
    if (Number(form.quantite) < 0) return setError("La quantité ne peut pas être négative");

    try {
      setSaving(true);
      const payload = {
        categorie: form.categorie,
        objet: form.objet || null,
        typeArticle: form.typeArticle,
        marque: form.marque || null,
        modele: form.modele || null,
        ...(qualiteVerrou ? {} : { qualite: form.qualite || null }),
        quantite: Number(form.quantite),
        seuilAlerte: Number(form.seuilAlerte),
        prixIndicatif: Number(form.prixIndicatif) || 0,
        ...(form.usage !== "reparation" ? { prixVente: form.prixVente === "" ? null : Number(form.prixVente) } : {}),
        ...(tvaFigee ? {} : { tauxTVA: form.tauxTVA === "" ? null : Number(form.tauxTVA) }),
        observation: form.observation,
        code: form.code || null,
        reference: (form.reference || "").trim(),
        ...(catalogue.actif ? { catalogue: form.catalogue || null } : {}),
        ...(isEdit && toutesBoutiques ? { toutesBoutiques: true } : {}),
        ...(isEdit && peutTout && String(form.cmp) !== String(stock?.cmp ?? "") ? { cmp: form.cmp === "" ? null : Number(form.cmp) } : {}),
        unite: form.unite || "pièce",
        coutManuel: form.coutManuel === "" ? null : Number(form.coutManuel),
        commissionActive: !!form.commissionActive,
        usage: form.usage || "reparation",
        ...(!isEdit && form.coutUnitaire !== "" ? { coutUnitaire: Number(form.coutUnitaire) } : {}),
      };

      if (isEdit) {
        const r = await updateStock(stock._id, payload);
        // ✅ §2.4 Résultat de « Appliquer aussi dans les autres boutiques »
        if (r?.data?.propagation) informer({ title: "Autres boutiques", message: r.data.message, variant: r.data.propagation.modifies ? "success" : "info" });
        await appliquerBoutiques(stock._id);
      } else {
        const rc = await createStock(payload);
        await appliquerBoutiques(rc?.data?.data?._id);
        clearDraft();
        if (nouveau) {
          // ✅ Pièce suivante : on garde catégorie / type / objet / marque (même série)
          onCreated?.();
          setAjoutees((n) => n + 1);
          setForm((f) => ({ ...f, modele: "", quantite: 0, code: "", reference: "", prixIndicatif: 0, prixVente: "", coutUnitaire: "", coutUnitaireTTC: "", coutManuel: "", observation: "" }));
          setTimeout(() => formElRef.current?.querySelector("[data-c=\"modele\"] input:not([disabled])")?.focus()
            || champsFocusables()[0]?.focus(), 50);
          return;
        }
      }
      onSaved();
    } catch (err) {
      setError(err?.response?.data?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  // ✅ Raccourcis : Paramètres > Raccourcis clavier > Nouvelle pièce
  const touches = raccourcisDe(paramsAt, "piece");
  useRaccourcis(touches, {
    enregistrer: () => handleSubmit(),
    enregistrerNouveau: () => handleSubmit(null, !isEdit),
  }, !quickMarque && !quickModele); // pas d'enregistrement de la pièce pendant une création rapide

  // ✅ Marque / modèle créé ou modifié sur place : sélectionné dans le formulaire
  const marqueEnregistree = (m) => {
    if (!m?._id) return;
    majReferentiel("marques", m);
    const objet = (m.objet && typeof m.objet === "object" ? m.objet._id : m.objet) || "";
    setForm((f) => ({
      ...f,
      objet: objet || f.objet,
      marque: m._id,
      modele: String(f.marque) === String(m._id) ? f.modele : "",
    }));
  };
  const modeleEnregistre = (m) => {
    if (!m?._id) return;
    majReferentiel("modeles", m);
    const marque = (m.marque && typeof m.marque === "object" ? m.marque._id : m.marque) || "";
    const objetMarque = referentiels.marques.find((x) => String(x._id) === String(marque))?.objet;
    setForm((f) => ({ ...f, objet: objetMarque || f.objet, marque: marque || f.marque, modele: m._id }));
  };

  // ============================================================
  // Rendu
  // ============================================================
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,0.6)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "12px",
      }}
      onClick={handleClose}
    >
      <div
        style={{
          background: "var(--surface)",
          borderRadius: "20px",
          width: "100%",
          maxWidth: "1200px",
          maxHeight: "96vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 25px 60px rgba(0,0,0,0.3)",
          overflow: "hidden",   // ✅ scroll interne géré par <form>
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div
          style={{
            padding: "18px 26px",
            background:
              "linear-gradient(135deg, rgba(var(--primary-rgb), 0.06) 0%, rgba(var(--primary-rgb), 0.02) 100%)",
            borderBottom: "1px solid var(--gray-200)",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            flexShrink: 0,
            borderRadius: "20px 20px 0 0",
          }}
        >
          <div
            style={{
              width: "42px",
              height: "42px",
              borderRadius: "12px",
              background: "linear-gradient(135deg, var(--primary), var(--primary-dark))",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "17px",
              flexShrink: 0,
              boxShadow: "0 4px 12px rgba(var(--primary-rgb), 0.35)",
            }}
          >
            📦
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ fontSize: "17px", fontWeight: "700", margin: 0, color: "var(--gray-900)" }}>
              {isEdit ? "Modifier la ligne de stock" : "Nouvelle ligne de stock"}
            </h2>
            <p style={{ fontSize: "12px", color: "var(--gray-500)", margin: "3px 0 0" }}>
              {isEdit
                ? "Seuls la quantité, le seuil et le prix sont modifiables"
                : "Remplissez les informations de la pièce à ajouter au stock"}
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={saving}
            title="Fermer"
            style={{
              width: "34px",
              height: "34px",
              borderRadius: "10px",
              border: "none",
              background: "var(--surface)",
              color: "var(--gray-500)",
              cursor: saving ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "15px",
              boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              if (!saving) {
                e.currentTarget.style.background = "var(--danger-light)";
                e.currentTarget.style.color = "var(--danger)";
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "var(--surface)";
              e.currentTarget.style.color = "var(--gray-500)";
            }}
          >
            <FaTimes />
          </button>
        </div>

        {/* BODY */}
        <form
          ref={formElRef}
          onKeyDown={onKeyDownForm}
          onSubmit={handleSubmit}
          className="stock-form-body"
          style={{
            padding: "20px 26px",
            flex: 1,
            overflowY: "auto",   // ✅ scroll interne
            WebkitOverflowScrolling: "touch",
          }}
        >
          {/* ✅ Boutiques où l'article est vendu (en haut de la fiche) */}
          <BoutiquesVente stockId={stock?._id || null} onChange={setBoutiquesVente} style={{ marginBottom: 16 }} />
          {hasDraft && !isEdit && (
            <div
              style={{
                padding: "10px 14px",
                background: "var(--warning-light)",
                color: "var(--warning)",
                borderRadius: "10px",
                marginBottom: "16px",
                fontSize: "12px",
                fontWeight: "500",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <span>📝 Brouillon récupéré</span>
              <button
                type="button"
                onClick={() => {
                  clearDraft();
                  setForm({
                    categorie: "", objet: "", typeArticle: "", marque: "",
                    modele: "", quantite: 0, seuilAlerte: 2,
                    prixIndicatif: 0, prixVente: "", tauxTVA: "", coutUnitaireTTC: "", observation: "",
                    code: "", unite: "pièce", coutManuel: "", coutUnitaire: "", commissionActive: true,
                    usage: espaceActif === "commerce" ? "vente" : "reparation",
                  });
                }}
                style={{
                  background: "var(--surface)", border: "none", color: "var(--warning)",
                  fontSize: "11px", fontWeight: "600", cursor: "pointer",
                  padding: "4px 10px", borderRadius: "6px",
                }}
              >
                Effacer
              </button>
            </div>
          )}

          <style>{`
            .stock-form-2col .form-control-modern {
              width: 100% !important;
              padding: 9px 13px !important;
              border: 1px solid var(--gray-300) !important;
              border-radius: 10px !important;
              font-size: 13.5px !important;
              outline: none !important;
              box-sizing: border-box !important;
              background: white !important;
              transition: all 150ms ease !important;
              height: auto !important;
              min-height: 40px !important;
              line-height: 1.4 !important;
              color: var(--gray-800) !important;
            }
            .stock-form-2col .form-control-modern:focus {
              border-color: var(--primary) !important;
              box-shadow: 0 0 0 3px var(--primary-light) !important;
            }
            .stock-form-2col .form-control-modern::placeholder {
              color: var(--gray-400) !important;
            }
            .stock-form-2col .form-control-modern:disabled {
              background: var(--gray-50) !important;
              cursor: not-allowed !important;
              opacity: 0.7 !important;
            }
          `}</style>

          <div
            className="stock-form-2col"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
              gap: "24px",
              alignItems: "start",
            }}
          >
            {/* ============ GAUCHE : IDENTIFICATION ============ */}
            <div>
              <SectionHeader
                icon={<FaTag size={11} />}
                title="Identification de la pièce"
                subtitle="Catégorie, type, objet et modèle"
              />

              <Field label="Catégorie" required>
                <SearchSelect
                  options={referentiels.categories.map((c) => ({ value: c._id, label: c.nom }))}
                  value={form.categorie}
                  onChange={(val) => { set("categorie", val); avancer(val); }}
                  tabBoutons={-1}
                  placeholder="Rechercher une catégorie..."
                  disabled={verrou}
                />
              </Field>

              <div style={{ marginBottom: "16px" }}>
                <FieldLabel required>Type d'article</FieldLabel>

                {!showAddType ? (
                  <div style={{ display: "flex", gap: "8px" }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <SearchSelect
                        options={typesArticle.map((t) => ({ value: t._id, label: t.nom }))}
                        value={form.typeArticle}
                        onChange={(val) => { set("typeArticle", val); avancer(val); }}
                        tabBoutons={-1}
                        placeholder="Rechercher un type..."
                        disabled={verrou}
                      />
                    </div>
                    {!verrou && (
                      <button
                        type="button"
                        onClick={() => setShowAddType(true)}
                        title="Créer un nouveau type d'article"
                        style={{
                          width: "40px",
                          height: "40px",
                          background: "var(--primary)",
                          color: "white",
                          border: "none",
                          borderRadius: "10px",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                          boxShadow: "0 2px 8px rgba(var(--primary-rgb), 0.3)",
                        }}
                      >
                        <FaPlus size={13} />
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{ display: "flex", gap: "6px", alignItems: "stretch", flexWrap: "wrap" }}>
                    <input
                      type="text"
                      value={newTypeNom}
                      onChange={(e) => setNewTypeNom(e.target.value)}
                      placeholder="Ex: Écran OLED..."
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleCreateType();
                        } else if (e.key === "Escape") {
                          cancelAddType();
                        }
                      }}
                      style={{
                        flex: "1 1 150px",
                        minWidth: 0,
                        padding: "9px 13px",
                        border: "1.5px solid var(--primary)",
                        borderRadius: "10px",
                        fontSize: "13.5px",
                        outline: "none",
                        background: "var(--primary-light)",
                        minHeight: "40px",
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleCreateType}
                      disabled={creatingType || !newTypeNom.trim()}
                      title="Créer ce type"
                      style={{
                        width: "40px",
                        height: "40px",
                        background: "var(--success)",
                        color: "white",
                        border: "none",
                        borderRadius: "10px",
                        cursor: creatingType || !newTypeNom.trim() ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                        opacity: creatingType || !newTypeNom.trim() ? 0.5 : 1,
                      }}
                    >
                      {creatingType ? (
                        <span className="spinner-border spinner-border-sm" role="status" />
                      ) : (
                        <FaCheck size={13} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={cancelAddType}
                      title="Annuler"
                      style={{
                        width: "40px",
                        height: "40px",
                        background: "var(--surface)",
                        color: "var(--danger)",
                        border: "1.5px solid var(--danger)",
                        borderRadius: "10px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <FaBan size={13} />
                    </button>
                  </div>
                )}
              </div>

              <Field label="Objet">
                <SearchSelect
                  options={referentiels.objets.map((o) => ({ value: o._id, label: o.nom }))}
                  value={form.objet}
                  onChange={(val) => { set("objet", val); avancer(val); }}
                  tabBoutons={-1}
                  placeholder="Rechercher un objet..."
                  disabled={verrou}
                />
              </Field>

              <Field label="Marque">
                <SearchSelect
                  options={marquesFiltrees.map((m) => ({ value: m._id, label: m.nom }))}
                  value={form.marque}
                  onChange={(val) => {
                    set("marque", val);
                    set("modele", "");
                    avancer(val);
                  }}
                  tabBoutons={-1}
                  placeholder="Rechercher une marque..."
                  disabled={verrou}
                  onCreate={peutCreerCatalogue ? () => setQuickMarque({}) : null}
                  createLabel="Créer une nouvelle marque"
                  onEdit={hasPermission("marques") ? (id) => setQuickMarque({ marque: referentiels.marques.find((m) => String(m._id) === String(id)) }) : null}
                  editLabel="Modifier cette marque"
                />
              </Field>

              <Field label="Modèle"><div data-c="modele">
                <SearchSelect
                  options={modelesFiltres.map((m) => ({ value: m._id, label: m.nom }))}
                  value={form.modele}
                  onChange={(val) => { set("modele", val); avancer(val); }}
                  tabBoutons={-1}
                  placeholder={form.marque ? "Rechercher un modèle..." : "Choisir une marque d'abord"}
                  disabled={verrou || !form.marque}
                  onCreate={peutCreerCatalogue ? () => setQuickModele({}) : null}
                  createLabel="Créer un nouveau modèle"
                  onEdit={hasPermission("modeles") ? (id) => setQuickModele({ modele: referentiels.modeles.find((m) => String(m._id) === String(id)) }) : null}
                  editLabel="Modifier ce modèle"
                />
              </div></Field>

              {/* ✅ Qualité de la pièce (même principe que le modèle : dépend du type d'article) */}
              <Field label="Qualité"><div data-c="qualite">
                {nouvelleQualite === null ? (
                  <SearchSelect
                    options={qualitesFiltrees.map((q) => ({ value: q._id, label: q.nom }))}
                    value={form.qualite}
                    onChange={(val) => { set("qualite", val); avancer(val); }}
                    tabBoutons={-1}
                    placeholder={!form.typeArticle ? "Choisir un type d'article d'abord"
                      : qualitesFiltrees.length ? "Original, OLED, Adaptable… (optionnel)" : "Aucune qualité : + pour en créer"}
                    disabled={qualiteVerrou || !form.typeArticle}
                    onCreate={() => setNouvelleQualite("")}
                    createLabel="Créer une qualité pour ce type"
                  />
                ) : (
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      className="form-control-modern" autoFocus value={nouvelleQualite}
                      placeholder="Ex : OLED, Original, Adaptable…"
                      onChange={(e) => setNouvelleQualite(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); creerQualite(); }
                        else if (e.key === "Escape") setNouvelleQualite(null);
                      }}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <button type="button" className="btn btn-success btn-sm" title="Créer cette qualité"
                      disabled={!nouvelleQualite.trim()} onClick={creerQualite}><FaCheck size={12} /></button>
                    <button type="button" className="btn btn-outline-danger btn-sm" title="Annuler"
                      onClick={() => setNouvelleQualite(null)}><FaBan size={12} /></button>
                  </div>
                )}
              </div></Field>

              {verrou && (
                <InfoBanner>
                  ℹ️ Catégorie / Objet / Type / Marque / Modèle (et une qualité déjà donnée) ne sont modifiables qu'avec la permission
                  « Modifier tous les champs d'un produit ».
                </InfoBanner>
              )}
            </div>

            {/* ============ DROITE : STOCK ============ */}
            <div>
              <SectionHeader
                icon={<FaBox size={11} />}
                title="Stock & Valorisation"
                subtitle="Quantité et prix indicatif"
              />

              <Field label={isEdit ? "Nouvelle quantité" : "Quantité initiale"} required={!isEdit}>
                <input
                  type="number"
                  min="0"
                  value={form.quantite}
                  onChange={(e) => set("quantite", e.target.value)}
                  style={inputStyle}
                  onFocus={(e) => applyFocus(e, true)}
                  onBlur={(e) => applyFocus(e, false)}
                />
              </Field>

              <div
                className="stock-form-2col-sub"
                style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))", gap: "14px", marginBottom: "16px" }}
              >
                <div>
                  <FieldLabel>Seuil d'alerte</FieldLabel>
                  <input
                    type="number"
                    min="0"
                    value={form.seuilAlerte}
                    onChange={(e) => set("seuilAlerte", e.target.value)}
                    style={inputStyle}
                    onFocus={(e) => applyFocus(e, true)}
                    onBlur={(e) => applyFocus(e, false)}
                  />
                  <div style={hintStyle}>Alerte si quantité ≤ seuil</div>
                </div>

                {form.usage !== "vente" && (
                  <div>
                    <FieldLabel>Prix de réparation (indicatif) TTC</FieldLabel>
                    <div style={{ position: "relative" }}>
                      <input type="number" min="0" step="0.001" value={form.prixIndicatif}
                        onChange={(e) => set("prixIndicatif", e.target.value)}
                        style={{ ...inputStyle, paddingRight: "45px" }}
                        onFocus={(e) => applyFocus(e, true)} onBlur={(e) => applyFocus(e, false)} />
                      <span style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", fontSize: "12px", fontWeight: "700", color: "var(--gray-400)", pointerEvents: "none" }}>DT</span>
                    </div>
                    <div style={hintStyle}>Indicatif uniquement : la commission utilise le prix du dossier de réparation</div>
                  </div>
                )}
                {form.usage !== "reparation" && (
                  <div>
                    <FieldLabel>Prix de vente TTC</FieldLabel>
                    <div style={{ position: "relative" }}>
                      <input type="number" min="0" step="0.001" value={form.prixVente}
                        onChange={(e) => set("prixVente", e.target.value)}
                        style={{ ...inputStyle, paddingRight: "45px", fontWeight: 700 }}
                        onFocus={(e) => applyFocus(e, true)} onBlur={(e) => applyFocus(e, false)} />
                      <span style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", fontSize: "12px", fontWeight: "700", color: "var(--gray-400)", pointerEvents: "none" }}>DT</span>
                    </div>
                    <div style={hintStyle}>
                      {form.prixVente !== "" && form.prixVente !== null ? `HT : ${Number(versHT(form.prixVente, tvaNum)).toFixed(3)} DT — ` : ""}
                      Comptoir, devis et factures (modifiable à la vente)
                    </div>
                  </div>
                )}
              </div>

              {/* ✅ Usage de l'article : réparation / vente / les deux */}
              <div style={{ marginBottom: "16px" }}>
                <FieldLabel>Usage de l'article</FieldLabel>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {[
                    ["reparation", "🔧 Pièce de réparation", "Montée dans les réparations, jamais vendue seule"],
                    ["vente", "🛒 Produit de vente", "Revendu tel quel (comptoir, factures)"],
                    ["mixte", "🔁 Les deux", "Vendu seul ou utilisé en réparation"],
                  ].map(([v, l, h]) => (
                    <button key={v} type="button" title={h} onClick={() => set("usage", v)}
                      style={{
                        ...inputStyle, width: "auto", cursor: "pointer", fontWeight: 600,
                        borderColor: form.usage === v ? "var(--primary)" : undefined,
                        background: form.usage === v ? "rgba(var(--primary-rgb), 0.1)" : undefined,
                        color: form.usage === v ? "var(--primary)" : undefined,
                      }}>
                      {l}
                    </button>
                  ))}
                </div>
                <div style={hintStyle}>
                  {form.usage === "vente" ? "Proposé au comptoir et dans les devis / factures, pas dans les réparations."
                    : form.usage === "mixte" ? "Proposé partout : réparations, comptoir, devis et factures."
                    : "Proposé uniquement dans les réparations, pas à la vente seule."}
                </div>
              </div>

              {/* ✅ Fiche article : code, unité, coûts, commission */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(150px, 100%), 1fr))", gap: "12px", marginBottom: "16px" }}>
                <div style={{ minWidth: 0 }}>
                  <FieldLabel>Code-barres</FieldLabel>
                  <CodeInput value={form.code} onChange={(v) => set("code", v)} placeholder="Scanner ou écrire" inputProps={{ style: inputStyle }} onGenerer={async () => (await genererCodeBarre()).data.data.code} />
                </div>
                <div>
                  <FieldLabel>Référence interne</FieldLabel>
                  <ReferenceInput value={form.reference} onChange={(v) => set("reference", v)} typeArticle={form.typeArticle} existante={stock?.reference || ""} style={inputStyle} className="" />
                  <div style={hintStyle}>{stock?._id ? "Unique ; vide = inchangée" : "Proposée : plus grande de la société + 1 (modifiable)"}</div>
                </div>
                {catalogue.actif && (
                  <div style={{ gridColumn: "1 / -1" }}>
                    <FieldLabel>Classement (collection › famille › catégorie…)</FieldLabel>
                    <CataloguePicker noeuds={catalogue.noeuds} niveaux={catalogue.niveaux} value={form.catalogue} onChange={(v) => set("catalogue", v)} />
                    <div style={hintStyle}>Facultatif : {catalogue.niveaux.join(" › ")}</div>
                  </div>
                )}
                {isEdit && isAdmin() && orgBoutiques.length > 1 && (
                  <label style={{ gridColumn: "1 / -1", display: "flex", gap: 8, alignItems: "center", fontSize: 13, cursor: "pointer" }}>
                    <input type="checkbox" checked={toutesBoutiques} onChange={(e) => setToutesBoutiques(e.target.checked)} />
                    Appliquer aussi le classement dans les autres boutiques (même référence ; le stock de chaque boutique ne change pas)
                  </label>
                )}
                <div>
                  <FieldLabel>Unité</FieldLabel>
                  <input value={form.unite} onChange={(e) => set("unite", e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <FieldLabel>TVA</FieldLabel>
                  <TvaInput value={form.tauxTVA} onChange={setTva} taux={paramsAt?.tauxTVAAutorises} locked={tvaFigee} className="" inputStyle={inputStyle} />
                  <div style={hintStyle}>
                    {tvaFigee ? "Figée : déjà des mouvements de stock"
                      : form.tauxTVA === "" ? `Vide = taux de la catégorie (${tauxCat ? `${tauxCat.taux} %` : "0 %, non renseigné"})`
                        : <>Taux de cet article · <button type="button" className="at-link" style={{ fontSize: "inherit" }} onClick={() => setTva("")}>Utiliser le taux de la catégorie</button></>}
                  </div>
                </div>
                {!isEdit && voitCouts && (
                  <>
                    <div>
                      <FieldLabel>Prix d'achat initial TTC</FieldLabel>
                      <input type="number" min="0" step="0.001" value={form.coutUnitaireTTC} onChange={(e) => setCoutTTC(e.target.value)} style={{ ...inputStyle, fontWeight: 700 }} />
                      <div style={hintStyle}>Valorise la quantité initiale (prix d'achat moyen)</div>
                    </div>
                    <div>
                      <FieldLabel>Prix d'achat initial HT</FieldLabel>
                      <input type="number" min="0" step="0.001" value={form.coutUnitaire} onChange={(e) => setCoutHT(e.target.value)} style={inputStyle} />
                    </div>
                  </>
                )}
                {verrou && voitCouts && (
                  <div>
                    <FieldLabel>Prix d'achat moyen TTC</FieldLabel>
                    <input value={stock?.cmp != null ? `${Number(versTTC(stock.cmp, tvaNum)).toFixed(3)} DT TTC` : "non valorisé"} disabled style={{ ...inputStyle, fontWeight: 700 }} />
                    <div style={hintStyle}>{stock?.cmp != null ? `HT : ${Number(stock.cmp).toFixed(3)} DT · ` : ""}Mis à jour par les entrées en stock et factures d'achat</div>
                  </div>
                )}
                {isEdit && !verrou && (
                  <div>
                    <FieldLabel>Prix d'achat moyen (CMP) TTC</FieldLabel>
                    <input type="number" min="0" step="0.001" value={cmpTTC} placeholder="non valorisé" onChange={(e) => changerCmpTTC(e.target.value)} style={{ ...inputStyle, fontWeight: 700 }} />
                    <div style={hintStyle}>HT : {form.cmp === "" ? "—" : `${Number(form.cmp).toFixed(3)} DT`} · correction historisée</div>
                  </div>
                )}
                <div>
                  <FieldLabel>Coût manuel</FieldLabel>
                  <input type="number" min="0" step="0.001" value={form.coutManuel} onChange={(e) => set("coutManuel", e.target.value)} style={inputStyle} />
                  <div style={hintStyle}>Utilisé en valorisation « coût manuel »</div>
                </div>
              </div>
              <label style={{ display: "flex", gap: "8px", alignItems: "center", fontSize: "13px", marginBottom: "16px" }}>
                <input type="checkbox" checked={form.commissionActive} onChange={(e) => set("commissionActive", e.target.checked)} />
                Cet article peut générer une commission
              </label>

              <Field label="Observation">
                <textarea
                  value={form.observation}
                  onChange={(e) => set("observation", e.target.value)}
                  style={{
                    ...inputStyle,
                    minHeight: "80px",
                    resize: "vertical",
                    fontFamily: "inherit",
                  }}
                  placeholder="Remarques éventuelles (fournisseur, état, lot...)"
                  onFocus={(e) => applyFocus(e, true)}
                  onBlur={(e) => applyFocus(e, false)}
                />
              </Field>

              {error && (
                <div
                  style={{
                    color: "var(--danger)",
                    fontSize: "13px",
                    marginTop: "12px",
                    padding: "12px 14px",
                    background: "var(--danger-light)",
                    borderRadius: "10px",
                    fontWeight: "500",
                    border: "1px solid rgba(239,68,68,0.2)",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  ⚠️ {error}
                </div>
              )}
            </div>
          </div>
        </form>

        {/* FOOTER — Enregistrer (F1) · Enregistrer et ajouter une autre (F2) */}
        <div
          style={{
            padding: "14px 26px",
            background: "var(--gray-50)",
            borderTop: "1px solid var(--gray-200)",
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            flexShrink: 0,
            borderRadius: "0 0 20px 20px",
          }}
        >
          <div style={{ marginRight: "auto", fontSize: "12px", color: "var(--gray-500)" }}>
            {ajoutees > 0 && <b style={{ color: "var(--success, #059669)", marginRight: 10 }}>✓ {ajoutees} pièce(s) ajoutée(s)</b>}
            <span title="Entrée = champ suivant">⌨ Entrée : champ suivant</span>
          </div>
          {!isEdit && (
            <button type="button" className="btn-modern btn-modern-outline" disabled={saving} onClick={() => handleSubmit(null, true)}>
              Enregistrer et ajouter une autre{touches.enregistrerNouveau ? ` (${libelleTouche(touches.enregistrerNouveau)})` : ""}
            </button>
          )}
          <button
            type="button"
            title={touches.enregistrer ? `Raccourci : ${libelleTouche(touches.enregistrer)}` : undefined}
            onClick={handleSubmit}
            disabled={saving}
            style={{
              padding: "11px 26px",
              background: saving ? "var(--gray-400)" : "var(--primary)",
              color: "white",
              border: "none",
              borderRadius: "10px",
              fontSize: "13.5px",
              fontWeight: "600",
              cursor: saving ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              boxShadow: saving ? "none" : "0 2px 10px rgba(var(--primary-rgb), 0.35)",
              transition: "all 150ms ease",
              minWidth: "140px",
            }}
            onMouseEnter={(e) => {
              if (!saving) {
                e.currentTarget.style.transform = "translateY(-1px)";
                e.currentTarget.style.boxShadow = "0 4px 14px rgba(var(--primary-rgb), 0.45)";
              }
            }}
            onMouseLeave={(e) => {
              if (!saving) {
                e.currentTarget.style.transform = "translateY(0)";
                e.currentTarget.style.boxShadow = "0 2px 10px rgba(var(--primary-rgb), 0.35)";
              }
            }}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm" role="status" />
                Enregistrement...
              </>
            ) : (
              <>
                <FaSave size={12} />
                Enregistrer{touches.enregistrer ? ` (${libelleTouche(touches.enregistrer)})` : ""}
              </>
            )}
          </button>
        </div>

        {/* ✅ RESPONSIVE STYLES */}
        <style>{`
          @media (max-width: 992px) {
            .stock-form-2col {
              grid-template-columns: 1fr !important;
              gap: 20px !important;
            }
          }

          @media (max-width: 640px) {
            .stock-form-body {
              padding: 16px 14px !important;
            }
            .stock-form-2col-sub {
              grid-template-columns: 1fr !important;
              gap: 12px !important;
            }
            /* Header plus compact */
            .stock-form-header {
              padding: 14px 16px !important;
            }
            .stock-form-header h2 {
              font-size: 15px !important;
            }
            .stock-form-header p {
              font-size: 11px !important;
            }
            /* Footer compact */
            .stock-form-footer {
              padding: 12px 14px !important;
            }
          }

          /* Très petits écrans */
          @media (max-width: 380px) {
            .stock-form-body {
              padding: 12px 10px !important;
            }
            .stock-form-header {
              padding: 12px 12px !important;
            }
            .stock-form-footer {
              padding: 10px 12px !important;
            }
            .stock-form-footer button {
              width: 100% !important;
            }
          }
        `}</style>

        {/* ✅ Création / modification rapide (portail au-dessus du formulaire) */}
        <QuickCreateMarqueModal
          show={!!quickMarque}
          onClose={() => setQuickMarque(null)}
          objets={referentiels.objets || []}
          defaultObjetId={form.objet}
          marque={quickMarque?.marque || null}
          onCreated={marqueEnregistree}
        />
        <QuickCreateModeleModal
          show={!!quickModele}
          onClose={() => setQuickModele(null)}
          marques={quickModele?.modele ? referentiels.marques : marquesFiltrees}
          defaultMarqueId={form.marque}
          modele={quickModele?.modele || null}
          onCreated={modeleEnregistre}
        />
      </div>
    </div>
  );
};

// ============================================================
// Sous-composants
// ============================================================
const SectionHeader = ({ icon, title, subtitle }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "10px",
      paddingBottom: "12px",
      marginBottom: "18px",
      borderBottom: "2px solid var(--gray-100)",
    }}
  >
    <div
      style={{
        width: "28px",
        height: "28px",
        borderRadius: "8px",
        background: "var(--primary-light)",
        color: "var(--primary)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      {icon}
    </div>
    <div>
      <div
        style={{
          fontSize: "12.5px",
          fontWeight: "700",
          color: "var(--gray-800)",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div style={{ fontSize: "11px", color: "var(--gray-500)", marginTop: "1px" }}>
          {subtitle}
        </div>
      )}
    </div>
  </div>
);

const FieldLabel = ({ children, required }) => (
  <label
    style={{
      display: "block",
      fontSize: "11.5px",
      fontWeight: "600",
      color: "var(--gray-700)",
      marginBottom: "6px",
      textTransform: "uppercase",
      letterSpacing: "0.3px",
    }}
  >
    {children}
    {required && <span style={{ color: "var(--danger)", marginLeft: "3px" }}>*</span>}
  </label>
);

const Field = ({ label, required, children }) => (
  <div style={{ marginBottom: "16px" }}>
    <FieldLabel required={required}>{label}</FieldLabel>
    {children}
  </div>
);

const InfoBanner = ({ children }) => (
  <div
    style={{
      fontSize: "11.5px",
      color: "var(--info)",
      padding: "10px 14px",
      background: "var(--info-light, #e0f2fe)",
      borderRadius: "8px",
      lineHeight: "1.5",
      border: "1px solid rgba(14,165,233,0.2)",
      marginTop: "8px",
    }}
  >
    {children}
  </div>
);

// ============================================================
// Styles
// ============================================================
const inputStyle = {
  width: "100%",
  padding: "9px 13px",
  border: "1px solid var(--gray-300)",
  borderRadius: "10px",
  fontSize: "13.5px",
  outline: "none",
  boxSizing: "border-box",
  background: "var(--surface)",
  transition: "all 150ms ease",
};

const hintStyle = {
  fontSize: "10.5px",
  color: "var(--gray-400)",
  marginTop: "4px",
  fontStyle: "italic",
};

const applyFocus = (e, focused) => {
  if (focused) {
    e.target.style.borderColor = "var(--primary)";
    e.target.style.boxShadow = "0 0 0 3px var(--primary-light)";
  } else {
    e.target.style.borderColor = "var(--gray-300)";
    e.target.style.boxShadow = "none";
  }
};

export default StockForm;