import { useCallback, useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { useSearchParams } from "react-router-dom";
import { Modal } from "react-bootstrap";
import {
  FaMobileAlt, FaPlus, FaEye, FaEdit, FaPrint, FaBan, FaTrash, FaMoneyBillWave, FaSearch, FaHandHoldingUsd,
  FaCalendarTimes, FaBoxOpen, FaCalendarAlt, FaFilter, FaTimes, FaBoxes, FaTrademark, FaTools,
} from "react-icons/fa";
import {
  getVentesOccasion, getVenteOccasion, encaisserVenteOccasion, annulerVenteOccasion, supprimerVenteOccasion,
  updateVenteOccasion, annulerEncaissementOccasion, getIdentiteOccasion, exportVentesOccasion, MODES_OCCASION, STATUTS_OCCASION,
  setPrixAchatOccasion, ajouterFraisVenteOccasion, retirerFraisVenteOccasion,
} from "../../api/ventesOccasion";
import FraisOccasionModal from "../../components/venteOccasion/FraisOccasionModal";
import ExportButton from "../../components/common/ExportButton";
import { Page, PageHeader, Alert, IconBtn, FormModal, Field } from "../../components/atelier/ui";
import DataTable from "../../components/common/DataTable";
import MultiSelect from "../../components/common/MultiSelect";
import StatCard from "../../components/common/StatCard";
import "../../styles/filtres-liste.css";
import VenteOccasionModal from "../../components/venteOccasion/VenteOccasionModal";
import { imprimerVenteOccasion } from "../../components/venteOccasion/imprimerOccasion";
import { tnd, dateFr, errMsg, userName } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";
import { useAuth } from "../../context/AuthContext";
import "../../components/venteOccasion/venteOccasion.css";

// ============================================================
// ✅ VENTE OCCASION (menu sous « Réparations »)
//  Réservé : l'appareil reste au magasin, le client paie acompte + tranches datées
//  Vendu : le client a pris l'appareil (payé ou reste en tranches)
// ============================================================
const toM = (v) => Math.round((Number(v) || 0) * 1000);

const debutJour = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d; };
const prochaine = (v) => (v.echeances || []).find((e) => toM(e.montantPaye) < toM(e.montant)) || null;
const enRetard = (v) => v.statut !== "annule" && (v.echeances || [])
  .some((e) => toM(e.montantPaye) < toM(e.montant) && new Date(e.date) <= debutJour());
const appareil = (v) => [v.marque?.nom, v.modele?.nom].filter(Boolean).join(" ") || v.objet?.nom || "—";

const Badge = ({ statut }) => {
  const s = STATUTS_OCCASION[statut] || { label: statut, color: "gray" };
  return <span className={`badge-modern badge-modern-${s.color}`}>{s.label}</span>;
};

// ------------------------------------------------------------
// Encaisser une tranche
// ------------------------------------------------------------
const EncaisserModal = ({ vente, onClose, onDone }) => {
  const due = prochaine(vente);
  const [montant, setMontant] = useState(due ? Math.round((toM(due.montant) - toM(due.montantPaye))) / 1000 : vente.reste);
  const [mode, setMode] = useState("ESPECES");
  const [note, setNote] = useState("");
  const [vendu, setVendu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const solde = toM(montant) === toM(vente.reste);

  const valider = async () => {
    setErr("");
    if (!(Number(montant) > 0)) return setErr("Montant invalide");
    if (toM(montant) > toM(vente.reste)) return setErr(`Le montant dépasse le reste (${tnd(vente.reste)})`);
    setBusy(true);
    try {
      const r = await encaisserVenteOccasion(vente._id, { montant: Number(montant), mode, note, marquerVendu: solde && vendu });
      onDone(r.data.data, `Paiement de ${tnd(montant)} enregistré`);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <FormModal show title={`Encaisser — ${vente.numero}`} onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Encaisser">
      <Alert msg={err} onClose={() => setErr("")} />
      <div className="vo-detail-grid">
        <div><label>Client</label>{vente.client?.nom}</div>
        <div><label>Reste à payer</label><strong>{tnd(vente.reste)}</strong></div>
        {due && <div><label>Prochaine échéance</label>{dateFr(due.date)}</div>}
      </div>
      <div className="row g-2">
        <Field label="Montant (TND)" col="col-12 col-sm-6">
          <input type="number" min="0" step="0.001" className="form-control-modern" value={montant} onChange={(e) => setMontant(e.target.value)} autoFocus />
        </Field>
        <Field label="Mode" col="col-12 col-sm-6">
          <select className="form-control-modern" value={mode} onChange={(e) => setMode(e.target.value)}>
            {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
        <Field label="Note" col="col-12">
          <input className="form-control-modern" value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        {solde && vente.statut === "reserve" && (
          <div className="col-12">
            <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
              <input type="checkbox" checked={vendu} onChange={(e) => setVendu(e.target.checked)} />
              Tout est payé : le client prend l'appareil → passer en <strong>Vendu</strong>
            </label>
          </div>
        )}
      </div>
    </FormModal>
  );
};

// ------------------------------------------------------------
// Annuler (motif + acompte rendu ou gardé)
// ------------------------------------------------------------
const AnnulerModal = ({ vente, onClose, onDone }) => {
  const [motif, setMotif] = useState("");
  const [rembourse, setRembourse] = useState(0);
  const [mode, setMode] = useState("ESPECES");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const valider = async () => {
    setErr("");
    if (!motif.trim()) return setErr("Le motif est obligatoire");
    setBusy(true);
    try {
      const r = await annulerVenteOccasion(vente._id, { motif, rembourse: Number(rembourse) || 0, mode });
      onDone(r.data.data, `Vente ${vente.numero} annulée`, r.data.alertePrimes?.length ? r.data.message : "");
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <FormModal show title={`Annuler — ${vente.numero}`} onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Annuler la vente">
      <Alert msg={err} onClose={() => setErr("")} />
      <p className="mb-2">Le client a payé <strong>{tnd(vente.paye)}</strong>. Indiquez ce que vous lui rendez (0 = l'acompte est gardé).</p>
      <div className="row g-2">
        <Field label="Motif *" col="col-12">
          <input className="form-control-modern" value={motif} onChange={(e) => setMotif(e.target.value)} autoFocus />
        </Field>
        <Field label="Montant rendu au client (TND)" col="col-12 col-sm-6">
          <input type="number" min="0" step="0.001" max={vente.paye} className="form-control-modern" value={rembourse} onChange={(e) => setRembourse(e.target.value)} />
        </Field>
        <Field label="Rendu en" col="col-12 col-sm-6">
          <select className="form-control-modern" value={mode} onChange={(e) => setMode(e.target.value)} disabled={!(Number(rembourse) > 0)}>
            {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </Field>
      </div>
    </FormModal>
  );
};

// ------------------------------------------------------------
// Fiche
// ------------------------------------------------------------
const SOURCES_COUT = { STOCK: "sorti du stock (coût exact)", MANUEL: "prix d'achat saisi" };
const CoutBenefice = ({ vente, onUpdate }) => {
  const stock = vente.cout?.source === "STOCK";
  const [prixAchat, setPrixAchat] = useState(vente.cout?.total ?? "");
  const [frais, setFrais] = useState(false);
  const [err, setErr] = useState("");
  const enregistrerPrix = async () => {
    setErr("");
    try { onUpdate((await setPrixAchatOccasion(vente._id, prixAchat === "" ? null : Number(prixAchat))).data.data, "Prix d'achat enregistré"); }
    catch (e) { setErr(errMsg(e)); }
  };
  const retirer = async (f) => {
    if (!(await confirmer({ title: "Retirer le frais", message: `Retirer « ${f.libelle} » (${tnd(f.montant)}) ?`, variant: "danger", confirmText: "Retirer" }))) return;
    try { onUpdate((await retirerFraisVenteOccasion(vente._id, f._id)).data.data, "Frais retiré"); } catch (e) { setErr(errMsg(e)); }
  };
  return (
    <>
      <div className="vo-section-titre mt-3">Coût et bénéfice <span className="vo-sous">(administrateur)</span></div>
      <Alert msg={err} onClose={() => setErr("")} />
      <div className="vo-detail-grid">
        <div>
          <label>Coût de l'appareil</label>
          {vente.cout?.total !== null && vente.cout?.total !== undefined ? <strong>{tnd(vente.cout.total)}</strong> : <span className="badge-modern badge-modern-warning">Prix d'achat manquant</span>}
          <div className="vo-sous">
            {SOURCES_COUT[vente.cout?.source] || "inconnu"}
            {stock && vente.cout.fraisAppareil > 0 && ` · achat ${tnd(vente.cout.prixAchat)} + frais ${tnd(vente.cout.fraisAppareil)}`}
          </div>
        </div>
        <div><label>Frais après la vente</label>{tnd(vente.fraisTotal || 0)}</div>
        <div><label>Marge</label>{vente.marge === null || vente.marge === undefined ? "—" : <strong style={{ color: vente.marge >= 0 ? "var(--success)" : "var(--danger)" }}>{tnd(vente.marge)}</strong>}</div>
      </div>
      {!stock && vente.statut !== "annule" && (
        <div className="d-flex gap-2 align-items-end flex-wrap mb-2">
          <div>
            <div className="vo-lbl">Prix d'achat (TND)</div>
            <input type="number" min="0" step="0.001" className="form-control-modern" style={{ maxWidth: 160 }} value={prixAchat} onChange={(e) => setPrixAchat(e.target.value)} placeholder="Inconnu" />
          </div>
          <button type="button" className="btn-modern btn-modern-primary btn-sm" onClick={enregistrerPrix}>Enregistrer le prix d'achat</button>
        </div>
      )}
      {(vente.frais || []).length > 0 && (
        <table className="vo-liste-simple">
          <thead><tr><th>Date</th><th>Frais après la vente</th><th className="text-end">Montant</th><th /></tr></thead>
          <tbody>
            {vente.frais.map((f) => (
              <tr key={f._id}>
                <td>{dateFr(f.date)}</td><td>{f.libelle}{f.piece ? ` · pièce ×${f.quantite}` : ""}</td>
                <td className="text-end">{tnd(f.montant)}</td>
                <td className="text-end">{vente.statut !== "annule" && <IconBtn title="Retirer" tone="danger" onClick={() => retirer(f)}><FaTrash /></IconBtn>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {vente.statut !== "annule" && (
        <button type="button" className="vo-lien mt-1" onClick={() => setFrais(true)}><FaTools size={10} /> Ajouter un frais après la vente (garantie, pièce…)</button>
      )}
      {frais && (
        <FraisOccasionModal titre={`Frais après la vente — ${vente.numero}`} aide="Déduit de la marge de cette vente."
          onClose={() => setFrais(false)}
          onSubmit={async (body) => { const v = (await ajouterFraisVenteOccasion(vente._id, body)).data.data; setFrais(false); onUpdate(v, "Frais ajouté"); }} />
      )}
    </>
  );
};

const TYPES_PAIEMENT = { acompte: "Acompte", tranche: "Tranche", remboursement: "Remboursement", annulation: "Annulation" };
const memeJour = (d) => new Date(d).toDateString() === new Date().toDateString();

const FicheModal = ({ vente, onClose, admin = false, onUpdate }) => {
  const { user } = useAuth();
  const [errPaie, setErrPaie] = useState("");
  // ✅ Encaissement fait par erreur : admin, ou la personne qui l'a fait le jour même
  const peutAnnuler = (p) => vente.statut !== "annule" && ["acompte", "tranche"].includes(p.type) && toM(p.montant) > 0 && !p.annuleLe
    && (admin || (String(p.par?._id || p.par) === String(user?._id || user?.id) && memeJour(p.date)));
  const annulerPaiement = async (p) => {
    setErrPaie("");
    const motif = await demander({
      title: "Annuler cet encaissement",
      message: `${TYPES_PAIEMENT[p.type]} de ${tnd(p.montant)} du ${dateFr(p.date)}. Il restera visible (barré) et sera compensé aujourd'hui : le payé baisse, le reste à payer et la tranche reviennent${(p.mode || "ESPECES") === "ESPECES" ? ", la caisse d'aujourd'hui baisse du même montant" : ""}.`,
      label: "Motif", placeholder: "ex. : encaissé par erreur, mauvais client…", confirmText: "Annuler l'encaissement", variant: "danger",
    });
    if (!motif) return;
    try {
      const r = await annulerEncaissementOccasion(vente._id, p._id, motif);
      onUpdate?.(r.data.data, r.data.message);
    } catch (e) { setErrPaie(errMsg(e)); }
  };
  return (
  <Modal show onHide={onClose} centered size="lg" scrollable dialogClassName="atelier-modal">
    <Modal.Header closeButton><Modal.Title>{vente.numero} <Badge statut={vente.statut} /></Modal.Title></Modal.Header>
    <Modal.Body>
      <div className="vo-detail-grid">
        <div><label>Client</label>{vente.client?.nom}<div className="vo-sous">{vente.client?.phone}</div></div>
        <div><label>Appareil</label>{appareil(vente)}<div className="vo-sous">{vente.categorie?.nom}</div></div>
        <div><label>État</label>{vente.etat}</div>
        <div><label>IMEI / série</label>{vente.numeroSerie || "—"}</div>
        <div><label>Prix</label><strong>{tnd(vente.prix)}</strong></div>
        <div><label>Payé</label>{tnd(vente.paye)}</div>
        <div><label>Reste</label><strong>{tnd(vente.reste)}</strong></div>
        <div><label>Créée le</label>{dateFr(vente.createdAt)}<div className="vo-sous">par {userName(vente.createdBy)}</div></div>
        {vente.origine?.numero && <div><label>Ancien dossier</label>{vente.origine.numero}<div className="vo-sous">repris des réparations</div></div>}
        {vente.dateVente && <div><label>Remis au client le</label>{dateFr(vente.dateVente)}</div>}
        {vente.accessoires && <div><label>Accessoires</label>{vente.accessoires}</div>}
        {vente.note && <div><label>Note</label>{vente.note}</div>}
      </div>
      {vente.statut === "annule" && (
        <Alert type="warning" msg={`Annulée le ${dateFr(vente.annulation?.date)} : ${vente.annulation?.motif} — rendu ${tnd(vente.annulation?.rembourse)}`} />
      )}
      {(vente.echeances || []).length > 0 && (
        <>
          <div className="vo-section-titre mt-2">Échéancier</div>
          <table className="vo-liste-simple">
            <thead><tr><th>#</th><th>Échéance</th><th className="text-end">Montant</th><th className="text-end">Payé</th><th>Payé le</th><th /></tr></thead>
            <tbody>
              {vente.echeances.map((e, i) => {
                const payee = toM(e.montantPaye) >= toM(e.montant);
                const retard = !payee && new Date(e.date) <= debutJour();
                return (
                  <tr key={e._id}>
                    <td>{i + 1}</td><td>{dateFr(e.date)}</td>
                    <td className="text-end">{tnd(e.montant)}</td><td className="text-end">{tnd(e.montantPaye)}</td>
                    <td>{e.encaisseLe || e.payeeLe ? dateFr(e.encaisseLe || e.payeeLe) : ""}</td>
                    <td>{payee ? <span className="badge-modern badge-modern-success">Payée</span> : retard ? <span className="badge-modern badge-modern-danger">Échue</span> : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {(vente.paiements || []).length > 0 && (
        <>
          <div className="vo-section-titre mt-3">Paiements</div>
          <table className="vo-liste-simple">
            <thead><tr><th>Date</th><th>Type</th><th>Mode</th><th>Par</th><th className="text-end">Montant</th><th /></tr></thead>
            <tbody>
              {vente.paiements.map((p) => (
                <tr key={p._id}>
                  <td>{dateFr(p.date)}</td>
                  <td>
                    {TYPES_PAIEMENT[p.type] || p.type}
                    {p.annuleLe && <div className="vo-sous">annulé le {dateFr(p.annuleLe)} : {p.motifAnnulation}</div>}
                    {p.type === "annulation" && p.note && <div className="vo-sous">{p.note}</div>}
                  </td>
                  <td>{Object.fromEntries(MODES_OCCASION)[p.mode] || p.mode}</td>
                  <td>{userName(p.par)}</td>
                  <td className="text-end" style={p.annuleLe ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>{tnd(p.montant)}</td>
                  <td className="text-end">
                    {peutAnnuler(p) && <IconBtn title="Annuler cet encaissement (fait par erreur)" tone="danger" onClick={() => annulerPaiement(p)}><FaBan /></IconBtn>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {errPaie && <Alert type="danger" msg={errPaie} />}
      {admin && onUpdate && <CoutBenefice key={`${vente._id}-${vente.updatedAt}`} vente={vente} onUpdate={onUpdate} />}
    </Modal.Body>
    <Modal.Footer>
      <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
    </Modal.Footer>
  </Modal>
  );
};

// ------------------------------------------------------------
// ✅ Liste : mêmes filtres (Périodes / Critères), même recherche et même tableau
//    (DataTable) que la liste des réparations.
const FILTRES_VIDES = {
  dateDebut: "", dateFin: "", dateRemiseDebut: "", dateRemiseFin: "",
  statut: [], categorie: [], marque: [], paiement: [],
};
const CHAMPS_PERIODE = ["dateDebut", "dateFin", "dateRemiseDebut", "dateRemiseFin"];
const OPTIONS_STATUT = Object.entries(STATUTS_OCCASION).map(([value, s]) => ({ value, label: s.label }));
const OPTIONS_PAIEMENT = [
  { value: "retard", label: "Échéance dépassée" },
  { value: "reste", label: "Reste à payer" },
  { value: "solde", label: "Soldé" },
];
const dansJour = (d, du, au) => {
  if (!du && !au) return true;
  if (!d) return false;
  const t = new Date(d);
  if (du && t < new Date(`${du}T00:00:00`)) return false;
  if (au && t > new Date(`${au}T23:59:59.999`)) return false;
  return true;
};
const optionsDe = (ventes, champ) => {
  const m = new Map();
  ventes.forEach((v) => { if (v[champ]?._id) m.set(v[champ]._id, v[champ].nom); });
  return [...m].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
};

const VentesOccasion = () => {
  const { isAdmin, currentBoutique } = useAuth();
  const [params, setParams] = useSearchParams();
  const [ventes, setVentes] = useState([]);
  const [searchInput, setSearchInput] = useFiltreMemoire("ventes-occasion:search", "");
  const [filters, setFilters] = useFiltreMemoire("ventes-occasion:filters", FILTRES_VIDES);
  const [panneauxMobile, setPanneauxMobile] = useState({ periode: false, criteres: false });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [avert, setAvert] = useState(""); // ✅ prime sur bénéfice à régulariser après une annulation
  const [edit, setEdit] = useState(null); // {} = nouvelle, vente = modification
  const [encaisser, setEncaisser] = useState(null);
  const [annuler, setAnnuler] = useState(null);
  const [fiche, setFiche] = useState(null);
  // ✅ Les appareils s'achètent dans « Pièces & stock » ; ici on les vend (choix dans la vente)
  const admin = isAdmin();
  // ✅ Sélection multiple (cases à cocher) → export de la sélection, comme la liste des réparations
  const [selectedRows, setSelectedRows] = useState([]);
  const [toggleCleared, setToggleCleared] = useState(false);
  const clearSelection = () => { setSelectedRows([]); setToggleCleared((t) => !t); };
  // Filtres ou recherche changés : la sélection ne correspond plus à la liste affichée
  const cleSelection = JSON.stringify([filters, searchInput.trim()]);
  const [derniereCle, setDerniereCle] = useState(cleSelection);
  if (derniereCle !== cleSelection) {
    setDerniereCle(cleSelection);
    if (selectedRows.length) { setSelectedRows([]); setToggleCleared((t) => !t); }
  }
  // En-tête du bon imprimé : identité de la boutique (Paramètres : nom, adresse, 2 téléphones)
  const [identite, setIdentite] = useState(null);
  useEffect(() => { getIdentiteOccasion().then((r) => setIdentite(r.data.data)).catch(() => {}); }, []);

  // Recherche + période de création côté serveur (ventes reprises : date d'origine)
  const q = searchInput.trim();
  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getVentesOccasion({
        ...(q ? { q } : {}),
        ...(filters.dateDebut ? { du: filters.dateDebut } : {}),
        ...(filters.dateFin ? { au: filters.dateFin } : {}),
      });
      setVentes(r.data.data || []);
      setErr("");
    } catch (e) { setErr(errMsg(e)); } finally { setLoading(false); }
  }, [q, filters.dateDebut, filters.dateFin]);

  useEffect(() => {
    const t = setTimeout(charger, q ? 300 : 0);
    return () => clearTimeout(t);
  }, [charger, q]);

  // Liens directs : ?nouvelle=1 (menu « + Nouveau ») et ?encaisser=<id> (popup d'échéance)
  useEffect(() => {
    if (params.get("nouvelle")) { setEdit({}); setParams({}, { replace: true }); }
    const id = params.get("encaisser");
    if (id) {
      setParams({}, { replace: true });
      getVenteOccasion(id).then((r) => setEncaisser(r.data.data)).catch((e) => setErr(errMsg(e)));
    }
    // ?voir=<id> : depuis la fiche client → ouvre la fiche de la vente
    const voir = params.get("voir");
    if (voir) {
      setParams({}, { replace: true });
      getVenteOccasion(voir).then((r) => setFiche(r.data.data)).catch((e) => setErr(errMsg(e)));
    }
  }, [params, setParams]);

  const remplacer = (v, texte) => {
    setVentes((l) => (l.some((x) => x._id === v._id) ? l.map((x) => (x._id === v._id ? v : x)) : [v, ...l]));
    if (texte) setMsg(texte);
  };

  // ---- Filtres ----
  const handleFilterChange = (e) => setFilters((f) => ({ ...f, [e.target.name]: e.target.value }));
  const handleMultiChange = (name, values) => setFilters((f) => ({ ...f, [name]: values }));
  const basculerPanneau = (p) => setPanneauxMobile((o) => ({ ...o, [p]: !o[p] }));
  const compte = (k) => (Array.isArray(filters[k]) ? filters[k].length : filters[k] ? 1 : 0);
  const periodeCount = CHAMPS_PERIODE.reduce((t, k) => t + compte(k), 0);
  const activeCount = Object.keys(FILTRES_VIDES).reduce((t, k) => t + compte(k), 0);
  const criteresCount = activeCount - periodeCount;

  const filtrees = useMemo(() => ventes.filter((v) => {
    if (filters.statut.length && !filters.statut.includes(v.statut)) return false;
    if (filters.categorie.length && !filters.categorie.includes(v.categorie?._id)) return false;
    if (filters.marque.length && !filters.marque.includes(v.marque?._id)) return false;
    if (!dansJour(v.dateVente, filters.dateRemiseDebut, filters.dateRemiseFin)) return false;
    if (filters.paiement.length) {
      const reste = v.statut !== "annule" && toM(v.reste) > 0;
      const ok = filters.paiement.some((p) => (p === "retard" ? enRetard(v) : p === "reste" ? reste : v.statut !== "annule" && !reste));
      if (!ok) return false;
    }
    return true;
  }), [ventes, filters]);

  const actives = filtrees.filter((v) => v.statut !== "annule");
  const nbRetard = actives.filter(enRetard).length;
  const resteTotal = actives.reduce((t, v) => t + toM(v.reste), 0) / 1000;

  // ---- Export Excel : la sélection, sinon toute la liste affichée (filtres + recherche) ----
  const resumeFiltres = () => {
    const noms = (opts, vals) => vals.map((x) => opts.find((o) => o.value === x)?.label || x).join(", ");
    const parts = [];
    if (q) parts.push(`Recherche : ${q}`);
    if (filters.dateDebut || filters.dateFin) parts.push(`Créée : ${filters.dateDebut || "…"} → ${filters.dateFin || "…"}`);
    if (filters.dateRemiseDebut || filters.dateRemiseFin) parts.push(`Remise : ${filters.dateRemiseDebut || "…"} → ${filters.dateRemiseFin || "…"}`);
    if (filters.statut.length) parts.push(`Statut : ${noms(OPTIONS_STATUT, filters.statut)}`);
    if (filters.paiement.length) parts.push(`Paiement : ${noms(OPTIONS_PAIEMENT, filters.paiement)}`);
    if (filters.categorie.length) parts.push(`Catégorie : ${noms(optionsDe(ventes, "categorie"), filters.categorie)}`);
    if (filters.marque.length) parts.push(`Marque : ${noms(optionsDe(ventes, "marque"), filters.marque)}`);
    return parts.join(" | ");
  };
  const exporter = async () => {
    const liste = selectedRows.length ? selectedRows : filtrees;
    if (!liste.length) { setErr("Aucune vente à exporter"); return; }
    const resume = selectedRows.length ? `${selectedRows.length} vente(s) sélectionnée(s)` : resumeFiltres();
    await exportVentesOccasion(liste.map((v) => v._id), resume);
  };

  const supprimer = async (v) => {
    if (!(await confirmer({ title: "Supprimer", message: `Supprimer la vente ${v.numero} ?`, variant: "danger", confirmText: "Supprimer" }))) return;
    try {
      await supprimerVenteOccasion(v._id);
      setVentes((l) => l.filter((x) => x._id !== v._id));
      setMsg(`Vente ${v.numero} supprimée`);
    } catch (e) { setErr(errMsg(e)); }
  };

  const remettre = async (v) => {
    if (!(await confirmer({ title: "Remettre l'appareil", message: `Le client prend l'appareil : passer ${v.numero} en « Vendu » ?`, confirmText: "Vendu" }))) return;
    try {
      const r = await updateVenteOccasion(v._id, { statut: "vendu" });
      remplacer(r.data.data, `${v.numero} : vendu`);
    } catch (e) { setErr(errMsg(e)); }
  };

  // ✅ Actions en première colonne (comme la liste des réparations)
  const columns = [
    {
      name: "Actions", ignoreRowClick: true, button: true, minWidth: "200px",
      cell: (v) => (
        <div className="vo-actions" onClick={(e) => e.stopPropagation()}>
          <IconBtn title="Voir" onClick={() => setFiche(v)}><FaEye /></IconBtn>
          {v.statut !== "annule" && toM(v.reste) > 0 && (
            <IconBtn title="Encaisser" tone="success" onClick={() => setEncaisser(v)}><FaHandHoldingUsd /></IconBtn>
          )}
          {v.statut === "reserve" && toM(v.reste) === 0 && (
            <IconBtn title="Remettre l'appareil (vendu)" tone="success" onClick={() => remettre(v)}><FaBoxOpen /></IconBtn>
          )}
          {v.statut !== "annule" && <IconBtn title="Modifier" onClick={() => setEdit(v)}><FaEdit /></IconBtn>}
          <IconBtn title="Imprimer" onClick={() => imprimerVenteOccasion(v, identite || currentBoutique || {})}><FaPrint /></IconBtn>
          {v.statut !== "annule" && <IconBtn title="Annuler" tone="danger" onClick={() => setAnnuler(v)}><FaBan /></IconBtn>}
          {isAdmin() && !(v.paiements || []).length && <IconBtn title="Supprimer" tone="danger" onClick={() => supprimer(v)}><FaTrash /></IconBtn>}
        </div>
      ),
    },
    {
      name: "N°", sortable: true, selector: (v) => v.numero || "", minWidth: "120px",
      cell: (v) => (
        <div>
          <strong style={{ fontFamily: "monospace" }}>{v.numero}</strong>
          {v.origine?.numero && <div className="vo-sous" title="Repris d'un ancien dossier de réparation">ex {v.origine.numero}</div>}
        </div>
      ),
    },
    {
      name: "Date", sortable: true, selector: (v) => new Date(v.createdAt).getTime(), minWidth: "110px",
      cell: (v) => (
        <div>
          <div style={{ whiteSpace: "nowrap" }}>{dateFr(v.createdAt)}</div>
          {v.dateVente && <div className="vo-sous" style={{ whiteSpace: "nowrap" }}>remis le {dateFr(v.dateVente)}</div>}
        </div>
      ),
    },
    {
      name: "Client", sortable: true, selector: (v) => v.client?.nom || "", minWidth: "140px",
      cell: (v) => <div><div>{v.client?.nom || "—"}</div><div className="vo-sous">{v.client?.phone}</div></div>,
    },
    {
      name: "Appareil", sortable: true, selector: (v) => appareil(v), minWidth: "160px",
      cell: (v) => (
        <div>
          <div className="vo-appareil">{appareil(v)}</div>
          <div className="vo-sous">{v.etat}{v.numeroSerie ? ` · ${v.numeroSerie}` : ""}</div>
        </div>
      ),
    },
    { name: "Statut", sortable: true, selector: (v) => v.statut, minWidth: "100px", cell: (v) => <Badge statut={v.statut} /> },
    { name: "Prix", sortable: true, right: true, selector: (v) => Number(v.prix) || 0, cell: (v) => tnd(v.prix), minWidth: "100px" },
    {
      name: "Payé / reste", sortable: true, right: true, selector: (v) => Number(v.reste) || 0, minWidth: "130px",
      cell: (v) => (
        <div style={{ width: "100%", textAlign: "right" }}>
          <div>{tnd(v.paye)}</div>
          {v.statut !== "annule" && toM(v.reste) > 0 && <div className="vo-sous">reste {tnd(v.reste)}</div>}
          <div className="vo-progress"><div style={{ width: `${Math.min(100, (toM(v.paye) / Math.max(1, toM(v.prix))) * 100)}%` }} /></div>
        </div>
      ),
    },
    ...(admin ? [{
      name: "Marge", sortable: true, right: true, minWidth: "110px",
      selector: (v) => (v.marge === null || v.marge === undefined ? -Infinity : v.marge),
      cell: (v) => {
        if (v.statut === "annule") return "—";
        if (v.marge === null || v.marge === undefined) return "—";
        // ✅ Prix d'achat non saisi : coût 0, tout le prix compte dans le bénéfice
        const sansAchat = v.cout?.total === null || v.cout?.total === undefined;
        return (
          <div style={{ textAlign: "right" }}>
            <span style={{ fontWeight: 700, color: v.marge >= 0 ? "var(--success)" : "var(--danger)" }}>{tnd(v.marge)}</span>
            {sansAchat && <div className="vo-sous" title="Prix d'achat compté 0 : ouvrez la vente pour le saisir">achat non saisi</div>}
          </div>
        );
      },
    }] : []),
    {
      name: "Prochaine échéance", sortable: true, minWidth: "140px",
      selector: (v) => { const e = v.statut !== "annule" && prochaine(v); return e ? new Date(e.date).getTime() : Number.MAX_SAFE_INTEGER; },
      cell: (v) => {
        if (v.statut === "annule") return "—";
        const e = prochaine(v);
        if (!e) return toM(v.reste) === 0 ? <span className="badge-modern badge-modern-success">Soldé</span> : "—";
        const r = new Date(e.date) <= debutJour();
        return <span className={r ? "vo-retard" : ""}>{dateFr(e.date)}{r ? " · échue" : ""}</span>;
      },
    },
  ];

  const champDate = (name, label) => (
    <div className="filter-field">
      <label className="filter-label">{label}</label>
      <input type="date" name={name} className="form-control-modern" value={filters[name]} onChange={handleFilterChange} />
    </div>
  );

  return (
    <Page>
      <PageHeader title="Vente occasion" subtitle="Téléphones et PC d'occasion : réservation, paiement en tranches, vente" icon={<FaMobileAlt />}>
        {selectedRows.length > 0 && (
          <button type="button" className="btn-modern btn-modern-outline" onClick={clearSelection} title="Désélectionner tout">
            <FaTimes /> Désélectionner
          </button>
        )}
        <ExportButton onExport={exporter} label={selectedRows.length > 0 ? `Exporter (${selectedRows.length})` : "Excel"} />
        <button type="button" className="btn-modern btn-modern-primary" onClick={() => setEdit({})}>
          <FaPlus size={12} /> Nouvelle vente occasion
        </button>
      </PageHeader>

      <Alert msg={err} onClose={() => setErr("")} />
      <Alert msg={msg} type="success" onClose={() => setMsg("")} />
      <Alert msg={avert} type="warning" onClose={() => setAvert("")} />


      {/* ==================== STATS ==================== */}
      <div className="row g-3 mb-4">
        {[
          { label: "Total affiché", value: filtrees.length, icon: <FaMobileAlt />, color: "var(--primary)", bg: "rgba(var(--primary-rgb), 0.1)" },
          { label: "Réservés", value: actives.filter((v) => v.statut === "reserve").length, icon: <FaCalendarAlt />, color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)" },
          { label: "Vendus", value: actives.filter((v) => v.statut === "vendu").length, icon: <FaMoneyBillWave />, color: "#10b981", bg: "rgba(16, 185, 129, 0.1)" },
          { label: "Reste à encaisser", value: tnd(resteTotal), icon: <FaHandHoldingUsd />, color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
          { label: "Échéances dépassées", value: nbRetard, icon: <FaCalendarTimes />, color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)" },
        ].map((s) => (
          <div key={s.label} className="col-6 col-lg-4 col-xl">
            <StatCard icon={s.icon} label={s.label} value={s.value} color={s.color} bg={s.bg} />
          </div>
        ))}
      </div>

      {/* ==================== FILTRES (comme la liste des réparations) ==================== */}
      <div className="mobile-filter-toggles filtres-boutons-partout">
        <button type="button" className={`mobile-filter-toggle ${panneauxMobile.periode ? "actif" : ""}`} onClick={() => basculerPanneau("periode")} aria-expanded={panneauxMobile.periode}>
          <FaCalendarAlt /> Période {periodeCount > 0 && <span className="count">{periodeCount}</span>}
        </button>
        <button type="button" className={`mobile-filter-toggle ${panneauxMobile.criteres ? "actif" : ""}`} onClick={() => basculerPanneau("criteres")} aria-expanded={panneauxMobile.criteres}>
          <FaFilter /> Filtres {criteresCount > 0 && <span className="count">{criteresCount}</span>}
        </button>
      </div>
      <div className={`card-modern mb-3 filter-card mobile-collapsible repliable-partout ${panneauxMobile.periode || panneauxMobile.criteres ? "" : "collapsed"}`}>
        <div className={`filter-section mobile-collapsible repliable-partout ${panneauxMobile.periode ? "" : "collapsed"}`}>
          <div className="filter-section-title"><FaCalendarAlt size={11} /> Périodes</div>
          <div className="filter-grid filter-grid-dates">
            {champDate("dateDebut", "Créée — Du")}
            {champDate("dateFin", "Créée — Au")}
            {champDate("dateRemiseDebut", "Remise — Du")}
            {champDate("dateRemiseFin", "Remise — Au")}
          </div>
          {periodeCount > 0 && (
            <div className="filter-actions">
              <button type="button" className="btn-modern btn-modern-outline filter-action-btn"
                onClick={() => setFilters((f) => ({ ...f, ...Object.fromEntries(CHAMPS_PERIODE.map((k) => [k, ""])) }))}>
                <FaTimes size={11} /> Effacer les dates
              </button>
            </div>
          )}
        </div>

        <div className={`filter-section mobile-collapsible repliable-partout ${panneauxMobile.criteres ? "" : "collapsed"}`}>
          <div className="filter-section-title"><FaFilter size={11} /> Critères</div>
          <div className="filter-grid filter-grid-criteria">
            <div className="filter-field">
              <MultiSelect label="Statut" icon={<FaFilter size={10} />} options={OPTIONS_STATUT} value={filters.statut}
                onChange={(v) => handleMultiChange("statut", v)} placeholder="Tous" />
            </div>
            <div className="filter-field">
              <MultiSelect label="Paiement" icon={<FaHandHoldingUsd size={10} />} options={OPTIONS_PAIEMENT} value={filters.paiement}
                onChange={(v) => handleMultiChange("paiement", v)} placeholder="Tous" />
            </div>
            <div className="filter-field">
              <MultiSelect label="Catégorie" icon={<FaBoxes size={10} />} options={optionsDe(ventes, "categorie")} value={filters.categorie}
                onChange={(v) => handleMultiChange("categorie", v)} placeholder="Toutes" />
            </div>
            <div className="filter-field">
              <MultiSelect label="Marque" icon={<FaTrademark size={10} />} options={optionsDe(ventes, "marque")} value={filters.marque}
                onChange={(v) => handleMultiChange("marque", v)} placeholder="Toutes" />
            </div>
          </div>
          {activeCount > 0 && (
            <div className="filter-actions">
              <button type="button" className="btn-modern btn-modern-outline filter-action-btn" onClick={() => setFilters(FILTRES_VIDES)}>
                <FaTimes size={12} /> Effacer les filtres ({activeCount})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ==================== RECHERCHE ==================== */}
      <div className="search-bar-wrapper">
        <div className="search-bar">
          <FaSearch className="search-bar-icon" />
          <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="search-bar-input"
            placeholder="Rechercher : client, téléphone, n°, IMEI, état…" />
          {searchInput && (
            <button type="button" onClick={() => setSearchInput("")} className="search-bar-clear" title="Effacer la recherche">
              <FaTimes size={12} />
            </button>
          )}
        </div>
        <div className="search-bar-meta">
          <span><strong>{filtrees.length}</strong> résultat{filtrees.length > 1 ? "s" : ""}{activeCount > 0 && " (filtré)"}</span>
          {selectedRows.length > 0 && <span className="search-bar-selected">• {selectedRows.length} sélectionnée(s)</span>}
        </div>
      </div>

      {/* ==================== TABLEAU ==================== */}
      <div className="liste-dense" style={{ width: "100%", overflow: "hidden" }}>
        <DataTable tableId="ventes-occasion"
          columns={columns}
          data={filtrees}
          loading={loading}
          actions={false}
          searchable={false}
          onRowClicked={selectedRows.length > 0 ? undefined : (v) => setFiche(v)}
          selectableRows
          onSelectedRowsChange={({ selectedRows: s }) => setSelectedRows(s)}
          clearSelectedRows={toggleCleared}
          emptyMessage="Aucune vente occasion"
          emptyGuide={activeCount || q ? null : {
            texte: "Téléphones et PC d'occasion : réservation avec acompte, paiement en tranches, puis remise au client.",
            action: { label: "Nouvelle vente occasion", onClick: () => setEdit({}) },
            video: "vente-occasion",
          }}
          pagination
          dense
        />
      </div>

      {edit && (
        <VenteOccasionModal show vente={edit?._id ? edit : null}
          onClose={() => setEdit(null)}
          onEncaisse={(v) => remplacer(v)}
          onSaved={(v, cree) => {
            setEdit(null);
            remplacer(v, cree ? `Vente ${v.numero} enregistrée` : `Vente ${v.numero} modifiée`);
          }} />
      )}
      {encaisser && <EncaisserModal vente={encaisser} onClose={() => setEncaisser(null)} onDone={(v, t) => { setEncaisser(null); remplacer(v, t); }} />}
      {annuler && <AnnulerModal vente={annuler} onClose={() => setAnnuler(null)} onDone={(v, t, a) => { setAnnuler(null); remplacer(v, v.cout?.source === "STOCK" ? `${t} — l'appareil revient en stock` : t); setAvert(a || ""); }} />}
      {fiche && (
        <FicheModal vente={fiche} admin={admin} onClose={() => setFiche(null)}
          onUpdate={(v, texte) => { setFiche(v); remplacer(v, texte); }} />
      )}
    </Page>
  );
};

export default VentesOccasion;
