import { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { FaMobileAlt, FaMoneyBillWave } from "react-icons/fa";
import { getReferentielAchatOccasion, acheterAppareilOccasion, MODES_OCCASION } from "../../api/ventesOccasion";
import { useReparationData } from "../../hooks/useReparationData";
import SearchSelect from "../reparations/SearchSelect";
import QuickCreateModeleModal from "../reparations/QuickCreateModeleModal";
import QuickCreateMarqueModal from "../reparations/QuickCreateMarqueModal";
import { CodeInput } from "../common/ScanCode";
import { Alert } from "../atelier/ui";
import { errMsg, isoDay } from "../../utils/atelier";
import "./venteOccasion.css";

// ============================================================
// ✅ Acheter un appareil d'occasion → il entre en stock à son prix d'achat exact.
//    Payé en espèces : la somme sort de la caisse du jour (dépense « Vente occasion »).
// ============================================================
const idOf = (v) => (v && typeof v === "object" ? v._id : v) || "";
const OBJET_PAR_DEFAUT = [
  [/gsm|t[ée]l[ée]phone/i, /t[ée]l[ée]phone|smartphone|gsm|mobile/i],
  [/informatique|pc/i, /pc|ordinateur|laptop|portable/i],
];
const VIDE = {
  categorie: "", objet: "", marque: "", modele: "", numeroSerie: "", etat: "", accessoires: "",
  prixAchat: "", modePaiement: "ESPECES", dateAchat: isoDay(), prixVente: "", note: "",
  vendeurNom: "", vendeurTel: "", vendeurCin: "",
};

const AchatAppareilModal = ({ onClose, onSaved }) => {
  const [form, setForm] = useState(VIDE);
  const [ref, setRef] = useState({ categories: [] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [quickMarque, setQuickMarque] = useState(false);
  const [quickModele, setQuickModele] = useState(false);
  const { objets, marques, modeles, refresh, reloadMarques, reloadModeles } = useReparationData();

  useEffect(() => {
    refresh?.();
    getReferentielAchatOccasion().then((r) => setRef(r.data.data)).catch((e) => setErr(errMsg(e)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const categorie = ref.categories.find((c) => String(c._id) === String(form.categorie));
  const marquesFiltrees = useMemo(() => marques.filter((m) => !form.objet || idOf(m.objet) === form.objet), [marques, form.objet]);
  const modelesFiltres = useMemo(() => modeles.filter((m) => !form.marque || idOf(m.marque) === form.marque), [modeles, form.marque]);
  const choisirCategorie = (c) => setForm((f) => {
    if (f.objet) return { ...f, categorie: c._id };
    const regle = OBJET_PAR_DEFAUT.find(([cat]) => cat.test(c.nom));
    const obj = regle && objets.find((o) => regle[1].test(o.nom));
    return { ...f, categorie: c._id, objet: obj?._id || "", marque: "", modele: "" };
  });

  const enregistrer = async () => {
    setErr("");
    if (!form.categorie) return setErr("Choisissez la catégorie");
    if (!form.objet || !form.marque) return setErr("Objet et marque obligatoires");
    if (!form.etat.trim()) return setErr("Choisissez l'état");
    if (form.prixAchat === "" || !(Number(form.prixAchat) >= 0)) return setErr("Prix d'achat obligatoire");
    setBusy(true);
    try {
      const r = await acheterAppareilOccasion({
        categorie: form.categorie, objet: form.objet, marque: form.marque, modele: form.modele || null,
        numeroSerie: form.numeroSerie, etat: form.etat, accessoires: form.accessoires, note: form.note,
        prixAchat: Number(form.prixAchat), modePaiement: form.modePaiement, dateAchat: form.dateAchat,
        prixVente: form.prixVente === "" ? null : Number(form.prixVente),
        vendeur: { nom: form.vendeurNom, telephone: form.vendeurTel, cin: form.vendeurCin },
      });
      onSaved?.(r.data.data);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <Modal show onHide={onClose} centered size="xl" scrollable enforceFocus={false} dialogClassName="atelier-modal vo-modal">
        <form onSubmit={(e) => { e.preventDefault(); enregistrer(); }} style={{ display: "contents" }}>
          <Modal.Header closeButton><Modal.Title>Acheter un appareil d'occasion</Modal.Title></Modal.Header>
          <Modal.Body className="vo-body">
            <Alert msg={err} onClose={() => setErr("")} />
            <div className="vo-grid">
              <div className="vo-panel">
                <div className="vo-panel-titre"><FaMobileAlt /> Appareil</div>
                <div className="vo-lbl">Catégorie *</div>
                <div className="vo-chips">
                  {ref.categories.map((c) => (
                    <button key={c._id} type="button" className={`vo-chip ${String(form.categorie) === String(c._id) ? "actif" : ""}`} onClick={() => choisirCategorie(c)}>
                      {c.nom.replace(/^VENTE\s+/i, "")}
                    </button>
                  ))}
                  {/* ✅ Catégories de la famille VENTE OCCASION : ajoutées dans le catalogue, comme les autres familles */}
                  <a className="vo-chip" href="/catalogue?onglet=categories" target="_blank" rel="noreferrer"
                    title="Catalogue → Catégories : ajoutez une catégorie dans la famille VENTE OCCASION (PlayStation, Autres…), puis rouvrez cette fenêtre">
                    + Ajouter une catégorie
                  </a>
                </div>
                <div className="vo-2col">
                  <div>
                    <div className="vo-lbl">Objet *</div>
                    <SearchSelect options={objets.map((o) => ({ value: o._id, label: o.nom }))} value={form.objet}
                      onChange={(v) => setForm((f) => ({ ...f, objet: v, marque: "", modele: "" }))} placeholder="Objet" />
                  </div>
                  <div>
                    <div className="vo-lbl">Marque *</div>
                    <SearchSelect options={marquesFiltrees.map((m) => ({ value: m._id, label: m.nom }))} value={form.marque}
                      onChange={(v) => setForm((f) => ({ ...f, marque: v, modele: "" }))} placeholder="Marque"
                      disabled={!form.objet} onCreate={() => setQuickMarque(true)} createLabel="Créer une nouvelle marque" />
                  </div>
                  <div>
                    <div className="vo-lbl">Modèle</div>
                    <SearchSelect options={modelesFiltres.map((m) => ({ value: m._id, label: m.nom }))} value={form.modele}
                      onChange={(v) => set("modele", v)} placeholder="Modèle"
                      disabled={!form.marque} onCreate={() => setQuickModele(true)} createLabel="Créer un nouveau modèle" />
                  </div>
                  <div>
                    <div className="vo-lbl">IMEI / n° de série</div>
                    <CodeInput value={form.numeroSerie} onChange={(v) => set("numeroSerie", v)} placeholder="Écrire ou scanner" />
                  </div>
                </div>
                <div className="vo-lbl">État *</div>
                {!form.categorie ? <div className="vo-hint">Choisissez d'abord la catégorie</div> : (
                  <div className="vo-chips">
                    {(categorie?.etats || []).map((e) => (
                      <button key={e} type="button" className={`vo-chip ${form.etat === e ? "actif" : ""}`} onClick={() => set("etat", e)}>{e}</button>
                    ))}
                  </div>
                )}
                <div className="vo-lbl">Accessoires</div>
                <input className="form-control-modern" value={form.accessoires} onChange={(e) => set("accessoires", e.target.value)} placeholder="Chargeur, boîte…" />
              </div>

              <div className="vo-panel">
                <div className="vo-panel-titre"><FaMoneyBillWave /> Achat</div>
                <div className="vo-3col">
                  <div>
                    <div className="vo-lbl">Prix d'achat (TND) *</div>
                    <input type="number" min="0" step="0.001" className="form-control-modern" value={form.prixAchat} onChange={(e) => set("prixAchat", e.target.value)} />
                  </div>
                  <div>
                    <div className="vo-lbl">Payé en</div>
                    <select className="form-control-modern" value={form.modePaiement} onChange={(e) => set("modePaiement", e.target.value)}>
                      {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <div className="vo-lbl">Date d'achat</div>
                    <input type="date" className="form-control-modern" value={form.dateAchat} onChange={(e) => set("dateAchat", e.target.value)} />
                  </div>
                </div>
                <div className="vo-hint mt-1">Payé en espèces : la somme sort de la caisse. L'appareil entre en stock à ce prix exact.</div>
                <div className="vo-lbl">Vendeur (personne qui vend l'appareil)</div>
                <div className="vo-3col">
                  <input className="form-control-modern" value={form.vendeurNom} onChange={(e) => set("vendeurNom", e.target.value)} placeholder="Nom" />
                  <input className="form-control-modern" value={form.vendeurTel} onChange={(e) => set("vendeurTel", e.target.value)} placeholder="Téléphone" />
                  <input className="form-control-modern" value={form.vendeurCin} onChange={(e) => set("vendeurCin", e.target.value)} placeholder="CIN" />
                </div>
                <div className="vo-2col">
                  <div>
                    <div className="vo-lbl">Prix de vente prévu</div>
                    <input type="number" min="0" step="0.001" className="form-control-modern" value={form.prixVente} onChange={(e) => set("prixVente", e.target.value)} />
                  </div>
                  <div>
                    <div className="vo-lbl">Note</div>
                    <input className="form-control-modern" value={form.note} onChange={(e) => set("note", e.target.value)} />
                  </div>
                </div>
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
            <button type="submit" className="btn-modern btn-modern-primary" disabled={busy}>{busy ? "Enregistrement…" : "Entrer en stock"}</button>
          </Modal.Footer>
        </form>
      </Modal>
      <QuickCreateMarqueModal show={quickMarque} onClose={() => setQuickMarque(false)} objets={objets} defaultObjetId={form.objet}
        onCreated={async (m) => { await reloadMarques?.(); if (m?._id) setForm((f) => ({ ...f, objet: idOf(m.objet) || f.objet, marque: m._id, modele: "" })); }} />
      <QuickCreateModeleModal show={quickModele} onClose={() => setQuickModele(false)} marques={marquesFiltrees} defaultMarqueId={form.marque}
        onCreated={async (m) => { await reloadModeles?.(); if (m?._id) setForm((f) => ({ ...f, marque: idOf(m.marque) || f.marque, modele: m._id })); }} />
    </>
  );
};

export default AchatAppareilModal;
