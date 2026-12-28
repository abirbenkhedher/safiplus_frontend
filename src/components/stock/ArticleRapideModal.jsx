import { useEffect, useState } from "react";
import { FormModal, Field, Alert } from "../atelier/ui";
import { createStock, genererCodeBarre } from "../../api/stock";
import { getTypeArticles } from "../../api/typeArticles";
import apiClient from "../../api/client";
import { CodeInput } from "../common/ScanCode";
import ReferenceInput from "./ReferenceInput";
import CataloguePicker from "./CataloguePicker";
import { useCatalogue } from "../../hooks/useCatalogue";
import { confirmer } from "../../utils/dialog";
import { errMsg } from "../../utils/atelier";

// ============================================================
// ✅ §3.1 CRÉATION RAPIDE D'UN ARTICLE sans quitter le document (vente ou achat)
//   Référence (automatique), désignation, classification, TVA, prix de vente.
//   onCreated(article) : la ligne reçoit l'article et la saisie continue.
// ============================================================
// choisirUsage (achats, 2026-12-28) : la personne choisit si l'article est un produit de vente,
//   une pièce de l'atelier ou les deux ; usage = choix proposé
const ArticleRapideModal = ({ texte = "", usage: usageInitial = "vente", choisirUsage = false, onClose, onCreated }) => {
  const [usage, setUsage] = useState(usageInitial);
  const catalogue = useCatalogue();
  const [types, setTypes] = useState([]);
  const [f, setF] = useState({ designation: texte.trim(), typeArticle: "", catalogue: "", reference: "", code: "", tva: "categorie", prixVente: "" });
  const [tauxCat, setTauxCat] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => { getTypeArticles().then((r) => setTypes(r.data.data || [])).catch(() => {}); }, []);
  useEffect(() => {
    let actif = true;
    apiClient.get("/stock/tva/categorie", { params: { catalogue: f.catalogue || undefined, typeArticle: f.typeArticle || undefined } })
      .then((r) => { if (actif) setTauxCat(r.data?.data || null); }).catch(() => {});
    return () => { actif = false; };
  }, [f.catalogue, f.typeArticle]);

  const creer = async (extra = {}) => createStock({
    designation: f.designation.trim(), typeArticle: f.typeArticle, catalogue: f.catalogue || null,
    reference: f.reference.trim(), code: f.code || null, usage, quantite: 0,
    ...(f.prixVente !== "" ? { prixVente: Number(f.prixVente) } : {}),
    ...(f.tva === "categorie" ? {} : f.tva === "exonere" ? { tvaSource: "exonere" } : { tauxTVA: Number(f.tva) }),
    ...extra,
  });

  const valider = async () => {
    if (!f.designation.trim()) { setErr("La désignation est obligatoire"); return; }
    if (!f.typeArticle) { setErr("Choisissez le type d'article"); return; }
    setBusy(true);
    try {
      let r;
      try { r = await creer(); } catch (e) {
        if (e?.response?.data?.code !== "DESIGNATION_PROCHE") throw e;
        if (!(await confirmer({ title: "Article déjà existant ?", message: e.response.data.message, confirmText: "Oui, c'est un autre produit" }))) { setBusy(false); return; }
        r = await creer({ confirmerDoublon: true });
      }
      onCreated?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show title="Nouvel article" submitLabel="Créer et continuer la saisie" busy={busy} onClose={onClose} onSubmit={valider}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="row g-3">
        <Field label="Désignation *" col="col-12">
          <input className="form-control-modern" autoFocus value={f.designation} onChange={(e) => set("designation", e.target.value)} placeholder="Ex. : Chargeur Inkax 20W Type C" />
        </Field>
        <Field label="Type d'article *" col="col-12 col-md-6">
          <select className="form-control-modern" value={f.typeArticle} onChange={(e) => set("typeArticle", e.target.value)}>
            <option value="">— Type —</option>
            {types.map((t) => <option key={t._id} value={t._id}>{t.nom}</option>)}
          </select>
        </Field>
        <Field label="Référence interne" col="col-12 col-md-6" hint="Vide = automatique">
          <ReferenceInput value={f.reference} onChange={(v) => set("reference", v)} typeArticle={f.typeArticle} />
        </Field>
        {catalogue.actif && (
          <Field label="Catalogue" col="col-12">
            <CataloguePicker noeuds={catalogue.noeuds} niveaux={catalogue.niveaux} value={f.catalogue} onChange={(v) => set("catalogue", v)} />
          </Field>
        )}
        {choisirUsage && (
          <Field label="Destination *" col="col-12" hint="Produit vendu tel quel, pièce montée en réparation, ou les deux">
            <select className="form-control-modern" value={usage} onChange={(e) => setUsage(e.target.value)}>
              <option value="vente">Produit de vente</option>
              <option value="reparation">Pièce atelier (réparation)</option>
              <option value="mixte">Les deux (vente et atelier)</option>
            </select>
          </Field>
        )}
        <Field label="Code-barres" col="col-12 col-md-6">
          <CodeInput value={f.code} onChange={(v) => set("code", v)} onGenerer={async () => (await genererCodeBarre()).data.data.code} />
        </Field>
        <Field label="TVA" col="col-6 col-md-3">
          <select className="form-control-modern" value={f.tva} onChange={(e) => set("tva", e.target.value)}>
            <option value="categorie">Catégorie ({tauxCat ? `${tauxCat.taux} %` : "0 %"})</option>
            {[19, 13, 7, 0].map((t) => <option key={t} value={t}>{t} %</option>)}
            <option value="exonere">Exonéré</option>
          </select>
        </Field>
        <Field label="Prix de vente TTC" col="col-6 col-md-3">
          <input type="number" min="0" step="0.001" className="form-control-modern" value={f.prixVente} onChange={(e) => set("prixVente", e.target.value)} />
        </Field>
      </div>
    </FormModal>
  );
};

export default ArticleRapideModal;
