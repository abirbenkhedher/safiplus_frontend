import { useEffect, useState } from "react";
import { FormModal, Alert, Field } from "../atelier/ui";
import { errMsg } from "../../utils/atelier";
import { infosSms, versGsm, resumeSms } from "../../utils/sms";
import { getSmsReparation, envoyerSmsReparation } from "../../api/sms";

// ============================================================
// ✅ SMS libre au client d'une réparation (option SMS)
//  Modèles des statuts déjà remplis pour CE dossier, ou message libre.
// ============================================================
const EnvoyerSmsModal = ({ show, reparationId, onClose, onEnvoye, messageInitial = "" }) => {
  const [infos, setInfos] = useState(null);
  const [message, setMessage] = useState("");
  const [choix, setChoix] = useState("");
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!show || !reparationId) return;
    setInfos(null); setMessage(messageInitial); setChoix(""); setErreur("");
    getSmsReparation(reparationId)
      .then((r) => {
        const d = r.data.data;
        setInfos(d);
        const actuel = d.modeles.find((m) => m.actuel);
        if (actuel && !messageInitial) { setChoix(String(actuel.statusId)); setMessage(actuel.message); }
      })
      .catch((e) => setErreur(errMsg(e)));
  }, [show, reparationId, messageInitial]);

  const choisir = (id) => {
    setChoix(id);
    const m = infos?.modeles.find((x) => String(x.statusId) === id);
    setMessage(m ? m.message : "");
  };

  const envoyer = async () => {
    setBusy(true); setErreur("");
    try {
      const r = await envoyerSmsReparation(reparationId, message);
      onEnvoye?.(r.data.message);
      onClose();
    } catch (e) { setErreur(errMsg(e)); }
    finally { setBusy(false); }
  };

  const i = infosSms(message);
  const corrige = versGsm(message);
  return (
    <FormModal show={show} title="📱 Envoyer un SMS au client" onClose={onClose}
      onSubmit={infos?.numeroValide ? envoyer : undefined} submitLabel="Envoyer" busy={busy}>
      <Alert msg={erreur} onClose={() => setErreur("")} />
      {!infos && !erreur && <div className="at-muted">Chargement…</div>}
      {infos && (
        <div className="row g-3">
          <div className="col-12" style={{ fontSize: 13.5 }}>
            À : <b>{infos.client}</b> ({infos.telephone || "aucun numéro"})
            {!infos.numeroValide && <Alert type="warning" msg="Ce client n'a pas de numéro valide : modifiez sa fiche avant d'envoyer un SMS." />}
          </div>
          {infos.modeles.length > 0 && (
            <Field label="Modèle de SMS">
              <select className="form-control-modern" style={{ width: "100%" }} value={choix} onChange={(e) => choisir(e.target.value)}>
                <option value="">Message libre</option>
                {infos.modeles.map((m) => <option key={m.statusId} value={String(m.statusId)}>{m.label}{m.actuel ? " (statut actuel)" : ""}</option>)}
              </select>
            </Field>
          )}
          <Field label="Message" hint="Variables possibles : {client}, {numero}, {appareil}, {boutique}, {reste}, {lien_suivi}…">
            <textarea className="form-control-modern" rows={4} maxLength={640} style={{ width: "100%", resize: "vertical" }}
              value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Bonjour {client}, …" autoFocus={!choix} />
            <div className="at-muted" style={{ marginTop: 4 }}>
              {resumeSms(i)}
              {i.unicode && <> · « {i.horsGsm.slice(0, 5).join(" ")} » : 70 caractères par SMS
                {corrige !== message && (
                  <button type="button" style={{ border: "none", background: "none", color: "var(--primary)", fontSize: 12.5 }} onClick={() => setMessage(corrige)}>
                    Remplacer (ê → e, ç → c…)
                  </button>
                )}</>}
            </div>
          </Field>
        </div>
      )}
    </FormModal>
  );
};

export default EnvoyerSmsModal;
