import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Modal } from "react-bootstrap";
import {
  FaMobileAlt, FaPlus, FaEye, FaEdit, FaPrint, FaBan, FaTrash, FaMoneyBillWave, FaSearch, FaHandHoldingUsd,
  FaCalendarTimes, FaBoxOpen,
} from "react-icons/fa";
import {
  getVentesOccasion, getVenteOccasion, encaisserVenteOccasion, annulerVenteOccasion, supprimerVenteOccasion,
  updateVenteOccasion, getIdentiteOccasion, MODES_OCCASION, STATUTS_OCCASION,
} from "../../api/ventesOccasion";
import { Page, PageHeader, Alert, Tabs, Table, Kpi, IconBtn, FormModal, Field } from "../../components/atelier/ui";
import VenteOccasionModal from "../../components/venteOccasion/VenteOccasionModal";
import { imprimerVenteOccasion } from "../../components/venteOccasion/imprimerOccasion";
import { tnd, dateFr, errMsg, userName } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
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
      onDone(r.data.data, `Vente ${vente.numero} annulée`);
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
const FicheModal = ({ vente, onClose }) => (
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
            <thead><tr><th>#</th><th>Échéance</th><th className="text-end">Montant</th><th className="text-end">Payé</th><th /></tr></thead>
            <tbody>
              {vente.echeances.map((e, i) => {
                const payee = toM(e.montantPaye) >= toM(e.montant);
                const retard = !payee && new Date(e.date) <= debutJour();
                return (
                  <tr key={e._id}>
                    <td>{i + 1}</td><td>{dateFr(e.date)}</td>
                    <td className="text-end">{tnd(e.montant)}</td><td className="text-end">{tnd(e.montantPaye)}</td>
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
            <thead><tr><th>Date</th><th>Type</th><th>Mode</th><th>Par</th><th className="text-end">Montant</th></tr></thead>
            <tbody>
              {vente.paiements.map((p) => (
                <tr key={p._id}>
                  <td>{dateFr(p.date)}</td>
                  <td>{p.type === "acompte" ? "Acompte" : p.type === "remboursement" ? "Remboursement" : "Tranche"}</td>
                  <td>{Object.fromEntries(MODES_OCCASION)[p.mode] || p.mode}</td>
                  <td>{userName(p.par)}</td>
                  <td className="text-end">{tnd(p.montant)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Modal.Body>
    <Modal.Footer>
      <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
    </Modal.Footer>
  </Modal>
);

// ------------------------------------------------------------
const VentesOccasion = () => {
  const { isAdmin, currentBoutique } = useAuth();
  const [params, setParams] = useSearchParams();
  const [ventes, setVentes] = useState([]);
  const [onglet, setOnglet] = useState("tous");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState(null); // {} = nouvelle, vente = modification
  const [encaisser, setEncaisser] = useState(null);
  const [annuler, setAnnuler] = useState(null);
  const [fiche, setFiche] = useState(null);
  // En-tête du bon imprimé : identité de la boutique (Paramètres : nom, adresse, 2 téléphones)
  const [identite, setIdentite] = useState(null);
  useEffect(() => { getIdentiteOccasion().then((r) => setIdentite(r.data.data)).catch(() => {}); }, []);

  const charger = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getVentesOccasion(q.trim() ? { q: q.trim() } : {});
      setVentes(r.data.data || []);
      setErr("");
    } catch (e) { setErr(errMsg(e)); } finally { setLoading(false); }
  }, [q]);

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
  }, [params, setParams]);

  const remplacer = (v, texte) => {
    setVentes((l) => (l.some((x) => x._id === v._id) ? l.map((x) => (x._id === v._id ? v : x)) : [v, ...l]));
    if (texte) setMsg(texte);
  };

  const filtrees = useMemo(() => ventes.filter((v) => {
    if (onglet === "retard") return enRetard(v);
    if (onglet === "tous") return v.statut !== "annule";
    return v.statut === onglet;
  }), [ventes, onglet]);

  const actives = ventes.filter((v) => v.statut !== "annule");
  const nbRetard = actives.filter(enRetard).length;
  const resteTotal = actives.reduce((t, v) => t + toM(v.reste), 0) / 1000;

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

  const cols = [
    { label: "N°", render: (v) => <strong style={{ fontFamily: "monospace" }}>{v.numero}</strong> },
    { label: "Client", render: (v) => <><div>{v.client?.nom || "—"}</div><div className="vo-sous">{v.client?.phone}</div></> },
    {
      label: "Appareil",
      render: (v) => (
        <>
          <div className="vo-appareil">{appareil(v)}</div>
          <div className="vo-sous">{v.etat}{v.numeroSerie ? ` · ${v.numeroSerie}` : ""}</div>
        </>
      ),
    },
    { label: "Statut", render: (v) => <Badge statut={v.statut} /> },
    { label: "Prix", right: true, render: (v) => tnd(v.prix) },
    {
      label: "Payé / reste",
      right: true,
      render: (v) => (
        <>
          <div>{tnd(v.paye)}</div>
          {v.statut !== "annule" && toM(v.reste) > 0 && <div className="vo-sous">reste {tnd(v.reste)}</div>}
          <div className="vo-progress"><div style={{ width: `${Math.min(100, (toM(v.paye) / Math.max(1, toM(v.prix))) * 100)}%` }} /></div>
        </>
      ),
    },
    {
      label: "Prochaine échéance",
      render: (v) => {
        if (v.statut === "annule") return "—";
        const e = prochaine(v);
        if (!e) return toM(v.reste) === 0 ? <span className="badge-modern badge-modern-success">Soldé</span> : "—";
        const r = new Date(e.date) <= debutJour();
        return <span className={r ? "vo-retard" : ""}>{dateFr(e.date)}{r ? " · échue" : ""}</span>;
      },
    },
    {
      label: "",
      render: (v) => (
        <div className="vo-actions">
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
  ];

  return (
    <Page>
      <PageHeader title="Vente occasion" subtitle="Téléphones et PC d'occasion : réservation, paiement en tranches, vente" icon={<FaMobileAlt />}>
        <button type="button" className="btn-modern btn-modern-primary" onClick={() => setEdit({})}>
          <FaPlus size={12} /> Nouvelle vente occasion
        </button>
      </PageHeader>

      <Alert msg={err} onClose={() => setErr("")} />
      <Alert msg={msg} type="success" onClose={() => setMsg("")} />

      <div className="row g-2 mb-3">
        <div className="col-6 col-md-3"><Kpi icon={<FaMobileAlt />} label="Réservés" value={actives.filter((v) => v.statut === "reserve").length} tone="warning" /></div>
        <div className="col-6 col-md-3"><Kpi icon={<FaMoneyBillWave />} label="Vendus" value={actives.filter((v) => v.statut === "vendu").length} tone="success" /></div>
        <div className="col-6 col-md-3"><Kpi icon={<FaHandHoldingUsd />} label="Reste à encaisser" value={tnd(resteTotal)} tone="primary" /></div>
        <div className="col-6 col-md-3"><Kpi icon={<FaCalendarTimes />} label="Échéances dépassées" value={nbRetard} tone={nbRetard ? "danger" : "gray"} /></div>
      </div>

      <div className="card-modern vo-filtres">
        <div className="page-onglets mb-0">
          <Tabs value={onglet} onChange={setOnglet} tabs={[
            ["tous", "En cours"], ["reserve", "Réservés"], ["vendu", "Vendus"],
            ["retard", `Échéances dépassées${nbRetard ? ` (${nbRetard})` : ""}`], ["annule", "Annulés"],
          ]} />
        </div>
        <div className="vo-recherche position-relative">
          <FaSearch style={{ position: "absolute", left: 12, top: 13, color: "var(--gray-400)" }} size={12} />
          <input className="form-control-modern" style={{ paddingLeft: 32 }} value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Client, téléphone, n°, IMEI…" />
        </div>
      </div>

      <Table cols={cols} rows={filtrees} empty={loading ? "Chargement…" : "Aucune vente occasion"} />

      {edit && (
        <VenteOccasionModal show vente={edit._id ? edit : null} onClose={() => setEdit(null)}
          onSaved={(v, cree) => { setEdit(null); remplacer(v, cree ? `Vente ${v.numero} enregistrée` : `Vente ${v.numero} modifiée`); }} />
      )}
      {encaisser && <EncaisserModal vente={encaisser} onClose={() => setEncaisser(null)} onDone={(v, t) => { setEncaisser(null); remplacer(v, t); }} />}
      {annuler && <AnnulerModal vente={annuler} onClose={() => setAnnuler(null)} onDone={(v, t) => { setAnnuler(null); remplacer(v, t); }} />}
      {fiche && <FicheModal vente={fiche} onClose={() => setFiche(null)} />}
    </Page>
  );
};

export default VentesOccasion;
