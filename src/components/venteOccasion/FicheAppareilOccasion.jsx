import { useEffect, useState } from "react";
import { Modal } from "react-bootstrap";
import { FaMobileAlt, FaTools, FaTrash, FaBan, FaSave } from "react-icons/fa";
import {
  getAppareilOccasionStock, modifierAppareilOccasion, ajouterFraisAppareilOccasion,
  retirerFraisAppareilOccasion, annulerAchatAppareilOccasion, MODES_OCCASION,
} from "../../api/ventesOccasion";
import { Alert, IconBtn } from "../atelier/ui";
import FraisOccasionModal from "./FraisOccasionModal";
import { CodeInput } from "../common/ScanCode";
import { tnd, dateFr, errMsg, askMotif } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";
import "./venteOccasion.css";

// ============================================================
// ✅ Fiche d'un appareil d'occasion (Pièces & stock) :
//    informations, frais (pièce montée, réparation…) ajoutés à son coût, annulation de l'achat.
//    Il sort du stock par une vente occasion, au coût exact (achat + frais).
// ============================================================
const libelleMode = (m) => MODES_OCCASION.find(([k]) => k === m)?.[1] || m || "—";

const FicheAppareilOccasion = ({ id, isAdmin, onClose, onChange }) => {
  const [a, setA] = useState(null);
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [frais, setFrais] = useState(false);

  const remplir = (x) => {
    setA(x);
    setForm({
      numeroSerie: x.numeroSerie || "", etat: x.etat || "", accessoires: x.accessoires || "", note: x.note || "",
      prixVente: x.prixVente ?? "", vendeurNom: x.vendeur?.nom || "", vendeurTel: x.vendeur?.telephone || "", vendeurCin: x.vendeur?.cin || "",
    });
  };
  useEffect(() => {
    getAppareilOccasionStock(id).then((r) => remplir(r.data.data)).catch((e) => setErr(errMsg(e)));
  }, [id]);

  const maj = (x, message) => { remplir(x); setOk(message); setErr(""); onChange?.(x); };
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const modifiable = a?.enStock;

  const enregistrer = async () => {
    if (!form.etat.trim()) return setErr("L'état est obligatoire");
    setBusy(true);
    try {
      const r = await modifierAppareilOccasion(id, {
        numeroSerie: form.numeroSerie, etat: form.etat, accessoires: form.accessoires, note: form.note,
        prixVente: form.prixVente === "" ? null : Number(form.prixVente),
        vendeur: { nom: form.vendeurNom, telephone: form.vendeurTel, cin: form.vendeurCin },
      });
      maj(r.data.data, "Appareil modifié");
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  const retirerFrais = async (f) => {
    if (!(await confirmer({ title: "Retirer le frais", message: `Retirer « ${f.libelle} » (${tnd(f.montant)}) du coût de l'appareil ?`, variant: "danger", confirmText: "Retirer" }))) return;
    try { maj((await retirerFraisAppareilOccasion(id, f._id)).data.data, "Frais retiré"); } catch (e) { setErr(errMsg(e)); }
  };

  const annulerAchat = async () => {
    const motif = await askMotif(`Annuler l'achat de ${a.appareil} (erreur de saisie) : motif`);
    if (!motif) return;
    try {
      const x = (await annulerAchatAppareilOccasion(id, motif)).data.data;
      onChange?.(x);
      onClose();
    } catch (e) { setErr(errMsg(e)); }
  };

  return (
    <>
      <Modal show onHide={onClose} centered size="lg" scrollable enforceFocus={false} keyboard={!frais} dialogClassName="atelier-modal">
        <Modal.Header closeButton>
          <Modal.Title><FaMobileAlt /> {a ? a.appareil : "Appareil d'occasion"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Alert msg={err} onClose={() => setErr("")} />
          <Alert msg={ok} type="success" onClose={() => setOk("")} />
          {!a || !form ? <div className="at-muted">Chargement…</div> : (
            <>
              <div className="vo-sous mb-2">
                Réf. <strong style={{ fontFamily: "monospace" }}>{a.reference}</strong>
                {" · "}{a.categorie?.nom?.replace(/^VENTE\s+/i, "")}
                {" · acheté le "}{dateFr(a.dateAchat)} ({libelleMode(a.modePaiement)})
                {!a.enStock && <span className="badge-modern badge-modern-warning ms-2">{a.vente ? "Vendu" : "Achat annulé"}</span>}
              </div>

              {isAdmin && (
                <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: 13 }}>
                  <span>Prix d'achat <strong>{tnd(a.prixAchat)}</strong></span>
                  <span>Frais <strong>{tnd(a.fraisTotal)}</strong></span>
                  <span>Coût de revient <strong>{tnd(a.cout)}</strong></span>
                </div>
              )}

              <div className="row g-2 mb-3">
                <div className="col-12 col-md-6">
                  <div className="vo-lbl">IMEI / n° de série</div>
                  <CodeInput value={form.numeroSerie} onChange={(v) => set("numeroSerie", v)} placeholder="Écrire ou scanner" disabled={!modifiable} />
                </div>
                <div className="col-12 col-md-6">
                  <div className="vo-lbl">État *</div>
                  <input className="form-control-modern" value={form.etat} onChange={(e) => set("etat", e.target.value)} disabled={!modifiable} />
                </div>
                <div className="col-12 col-md-6">
                  <div className="vo-lbl">Accessoires</div>
                  <input className="form-control-modern" value={form.accessoires} onChange={(e) => set("accessoires", e.target.value)} disabled={!modifiable} />
                </div>
                <div className="col-12 col-md-6">
                  <div className="vo-lbl">Prix de vente prévu</div>
                  <input type="number" min="0" step="0.001" className="form-control-modern" value={form.prixVente} onChange={(e) => set("prixVente", e.target.value)} disabled={!modifiable} />
                </div>
                <div className="col-12">
                  <div className="vo-lbl">Vendeur (personne qui a vendu l'appareil)</div>
                  <div className="vo-3col">
                    <input className="form-control-modern" value={form.vendeurNom} onChange={(e) => set("vendeurNom", e.target.value)} placeholder="Nom" disabled={!modifiable} />
                    <input className="form-control-modern" value={form.vendeurTel} onChange={(e) => set("vendeurTel", e.target.value)} placeholder="Téléphone" disabled={!modifiable} />
                    <input className="form-control-modern" value={form.vendeurCin} onChange={(e) => set("vendeurCin", e.target.value)} placeholder="CIN" disabled={!modifiable} />
                  </div>
                </div>
                <div className="col-12">
                  <div className="vo-lbl">Note</div>
                  <input className="form-control-modern" value={form.note} onChange={(e) => set("note", e.target.value)} disabled={!modifiable} />
                </div>
              </div>

              <div className="d-flex justify-content-between align-items-center mb-2">
                <strong>Frais sur l'appareil</strong>
                {modifiable && (
                  <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => setFrais(true)}>
                    <FaTools /> Ajouter un frais
                  </button>
                )}
              </div>
              {a.frais.length === 0 ? (
                <div className="at-muted mb-2" style={{ fontSize: 13 }}>Aucun frais. Une pièce montée ou une réparation payée s'ajoute au coût de l'appareil.</div>
              ) : (
                <table className="vo-liste-simple mb-2">
                  <thead><tr><th>Date</th><th>Frais</th><th className="text-end">Montant</th><th /></tr></thead>
                  <tbody>
                    {a.frais.map((f) => (
                      <tr key={f._id}>
                        <td>{dateFr(f.date)}</td>
                        <td>{f.libelle}{f.piece ? ` · pièce ×${f.quantite}` : ""}</td>
                        <td className="text-end">{tnd(f.montant)}</td>
                        <td className="text-end">
                          {modifiable && <IconBtn title="Retirer ce frais" tone="danger" onClick={() => retirerFrais(f)}><FaTrash /></IconBtn>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="at-hint" style={{ fontStyle: "normal" }}>
                Pour vendre cet appareil : « Vente occasion » → Nouvelle vente → choisissez-le dans « Appareil en stock ».
              </div>
            </>
          )}
        </Modal.Body>
        <Modal.Footer>
          {modifiable && (
            <button type="button" className="btn-modern btn-modern-danger me-auto" onClick={annulerAchat}>
              <FaBan /> Annuler l'achat
            </button>
          )}
          <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
          {modifiable && (
            <button type="button" className="btn-modern btn-modern-primary" disabled={busy} onClick={enregistrer}>
              <FaSave /> {busy ? "Enregistrement…" : "Enregistrer"}
            </button>
          )}
        </Modal.Footer>
      </Modal>

      {frais && a && (
        <FraisOccasionModal
          titre={`Frais sur ${a.appareil}`}
          aide="Ajouté au coût de l'appareil : il sortira du stock à ce coût le jour de la vente."
          onClose={() => setFrais(false)}
          onSubmit={async (body) => {
            const x = (await ajouterFraisAppareilOccasion(id, body)).data.data;
            setFrais(false);
            maj(x, isAdmin ? `Frais ajouté : coût ${tnd(x.cout)}` : "Frais ajouté");
          }}
        />
      )}
    </>
  );
};

export default FicheAppareilOccasion;
