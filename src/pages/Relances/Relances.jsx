import { useCallback, useEffect, useState } from "react";
import { FaBullhorn, FaUserClock, FaBatteryHalf, FaMobileAlt, FaUndoAlt, FaSms, FaWhatsapp, FaPhoneAlt, FaBan } from "react-icons/fa";
import { getRelances, relancerClient } from "../../api/relances";
import { Page, PageHeader, Alert, Kpi } from "../../components/atelier/ui";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { dateFr, errMsg, tnd } from "../../utils/atelier";
import { confirmer } from "../../utils/dialog";

// ============================================================
// ✅ RELANCE DES CLIENTS (administrateurs)
// Clients habitués qui ne viennent plus, batteries changées il y a 12 à 24 mois,
// écrans réparés sans protection. Message prêt (modifiable), puis au choix :
// SMS (passerelle Safiteck, si l'option est active), WhatsApp, appel, ou écarter.
// Calculé par le serveur à partir de l'historique (sans IA externe).
// ============================================================
const MOTIFS = {
  perdu: { label: "Client perdu", icon: <FaUserClock />, color: "var(--danger)", bg: "var(--danger-light)" },
  batterie: { label: "Contrôle batterie", icon: <FaBatteryHalf />, color: "#b45309", bg: "var(--warning-light)" },
  protection: { label: "Protection d'écran", icon: <FaMobileAlt />, color: "var(--info)", bg: "var(--info-light, rgba(59,130,246,0.1))" },
};
const CANAUX = { sms: "SMS", whatsapp: "WhatsApp", appel: "appel", ignore: "écarté" };
const ONGLETS = [["", "Tous"], ["perdu", "Clients perdus"], ["batterie", "Contrôle batterie"], ["protection", "Protection d'écran"]];

/** Numéro international sans « + » (wa.me / tel:). */
const numeroInternational = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 8) d = `216${d}`;
  return d;
};

const CarteRelance = ({ l, smsActif, onAction, occupe }) => {
  const [message, setMessage] = useState(l.message);
  const m = MOTIFS[l.motif];
  const num = numeroInternational(l.client.phone);
  const agir = (canal) => onAction(l, canal, message);
  return (
    <div className="card-modern" style={{ padding: "12px 14px", marginBottom: 10, borderLeft: `4px solid ${l.relance ? "var(--gray-300)" : m.color}`, opacity: l.relance ? 0.75 : 1 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 6, color: m.color, background: m.bg }}>
          {m.icon} {m.label}
        </span>
        <b style={{ fontSize: 14, color: "var(--gray-900)" }}>{l.client.nom}</b>
        {l.client.code && <span style={{ fontSize: 12, color: "var(--gray-500)" }}>{l.client.code}</span>}
        <a href={`tel:+${num}`} style={{ fontSize: 12.5 }}>{l.client.phone}</a>
        <span style={{ flex: 1 }} />
        {l.depense > 0 && <span style={{ fontSize: 12.5, color: "var(--gray-600)" }}>Dépensé : <b>{tnd(l.depense)}</b></span>}
      </div>
      <div style={{ fontSize: 12.5, color: "var(--gray-600)", marginTop: 4 }}>
        {l.raison} Dernière visite : {dateFr(l.date)}{l.boutique?.nom ? ` · ${l.boutique.nom}` : ""}
      </div>
      {l.relance ? (
        <div style={{ fontSize: 12.5, color: "var(--gray-600)", marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
          <FaUndoAlt size={11} />
          {l.relance.canal === "ignore" ? "Écarté" : `Relancé par ${CANAUX[l.relance.canal]}`} le {dateFr(l.relance.date)}{l.relance.par ? ` par ${l.relance.par}` : ""}
        </div>
      ) : (
        <>
          <textarea
            className="form-control-modern"
            rows={2}
            value={message}
            maxLength={1000}
            onChange={(e) => setMessage(e.target.value)}
            style={{ width: "100%", marginTop: 8, fontSize: 13 }}
            aria-label={`Message pour ${l.client.nom}`}
          />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8, alignItems: "center" }}>
            {smsActif && (
              <button type="button" className="btn btn-sm btn-primary" disabled={occupe || !message.trim()} onClick={() => agir("sms")}>
                <FaSms /> Envoyer le SMS
              </button>
            )}
            <a
              className="btn btn-sm btn-success"
              href={`https://wa.me/${num}?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => agir("whatsapp")}
            >
              <FaWhatsapp /> WhatsApp
            </a>
            <a className="btn btn-sm btn-outline-secondary" href={`tel:+${num}`} onClick={() => agir("appel")}>
              <FaPhoneAlt size={11} /> Appeler
            </a>
            <span style={{ flex: 1 }} />
            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={occupe} onClick={() => agir("ignore")} title="Ne plus le proposer pendant 6 mois">
              <FaBan size={11} /> Écarter
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const Relances = () => {
  const [motif, setMotif] = useFiltreMemoire("relances:motif", "");
  const [voirRelances, setVoirRelances] = useFiltreMemoire("relances:faites", false);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [occupe, setOccupe] = useState(false);

  const charger = useCallback(() => getRelances({ relances: voirRelances })
    .then((r) => setData(r.data))
    .catch((e) => setMsg({ type: "danger", texte: errMsg(e) })), [voirRelances]);
  useEffect(() => { charger(); }, [charger]);

  const action = async (l, canal, message) => {
    if (canal === "sms") {
      const ok = await confirmer({ title: "Envoyer le SMS ?", message: `À ${l.client.nom} (${l.client.phone}) :\n\n« ${message} »`, confirmText: "Envoyer", variant: "info" });
      if (!ok) return;
    }
    setOccupe(true);
    try {
      const r = await relancerClient({ client: l.client._id, motif: l.motif, canal, message, boutique: l.boutique?._id });
      if (canal === "sms") setMsg({ type: "success", texte: r.data?.statut === "en_attente" ? `SMS pour ${l.client.nom} en file : il part avec le téléphone de la boutique.` : `SMS envoyé à ${l.client.nom}.` });
      else if (canal === "ignore") setMsg({ type: "info", texte: `${l.client.nom} ne sera plus proposé pendant 6 mois.` });
      else setMsg({ type: "success", texte: `Relance de ${l.client.nom} notée (${CANAUX[canal]}).` });
      await charger();
    } catch (e) {
      setMsg({ type: "danger", texte: errMsg(e) });
    } finally {
      setOccupe(false);
    }
  };

  const s = data?.stats;
  const lignes = (data?.lignes || []).filter((l) => !motif || l.motif === motif);
  const nbPar = (k) => (data?.lignes || []).filter((l) => !l.relance && (!k || l.motif === k)).length;
  const taux = s?.relances90 ? Math.round((s.revenus90 / s.relances90) * 100) : null;

  return (
    <Page>
      <PageHeader
        icon={<FaBullhorn />}
        title="Relance clients"
        subtitle="Les clients habitués qui ne viennent plus, et les bonnes occasions de les faire revenir. Calculé par SAFITECK à partir de leur historique, sans IA externe."
      />
      <Alert msg={msg?.texte} type={msg?.type} onClose={() => setMsg(null)} />

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaBullhorn />} tone="primary" label="À relancer" value={s?.aRelancer ?? "—"} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaUserClock />} tone="danger" label="Clients perdus" value={s?.perdus ?? "—"} hint={s ? `${tnd(s.depensePerdus)} dépensés chez vous en 2 ans` : undefined} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaSms />} tone="info" label="Relancés (90 jours)" value={s?.relances90 ?? "—"} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaUndoAlt />} tone="success" label="Revenus après relance" value={s ? `${s.revenus90}${taux != null ? ` (${taux} %)` : ""}` : "—"} hint="dans les 30 jours après la relance" /></div>
      </div>

      <div className="card-modern" style={{ padding: "10px 14px", marginBottom: 12, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        {ONGLETS.map(([k, label]) => (
          <button
            key={k || "tous"}
            type="button"
            className="btn btn-sm"
            onClick={() => setMotif(k)}
            style={{
              borderRadius: 8, fontSize: 12.5, border: `1px solid ${motif === k ? "var(--primary)" : "var(--gray-200)"}`,
              background: motif === k ? "rgba(var(--primary-rgb), 0.1)" : "var(--surface)", color: "var(--gray-700)",
            }}
          >
            {label} ({nbPar(k)})
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, cursor: "pointer", margin: 0 }}>
          <input type="checkbox" checked={voirRelances} onChange={(e) => setVoirRelances(e.target.checked)} />
          Afficher les relancés et écartés
        </label>
      </div>

      {data && !data.smsActif && (
        <div className="alert-modern alert-modern-info" style={{ marginBottom: 12, fontSize: 12.5 }}>
          Les SMS ne sont pas activés pour votre société : relancez par WhatsApp ou par téléphone (gratuit), le message est déjà prêt.
        </div>
      )}

      {!data ? (
        <div className="card-modern" style={{ padding: 20, textAlign: "center", color: "var(--gray-500)" }}>Analyse des clients…</div>
      ) : lignes.length === 0 ? (
        <div className="card-modern" style={{ padding: 24, textAlign: "center", color: "var(--gray-600)", fontWeight: 600 }}>
          Aucun client à relancer pour le moment.
        </div>
      ) : (
        lignes.map((l) => <CarteRelance key={`${l.cle}:${l.relance?.date || ""}`} l={l} smsActif={data.smsActif} onAction={action} occupe={occupe} />)
      )}

      <div style={{ fontSize: 12, color: "var(--gray-500)", marginTop: 8 }}>
        Rien ne part tout seul : vous choisissez qui relancer et comment. Un client relancé n'est plus proposé pendant 60 jours, un client écarté pendant 6 mois.
        {s?.sansTelephone ? ` ${s.sansTelephone} client(s) sans numéro valide ne sont pas affichés.` : ""}
      </div>
    </Page>
  );
};

export default Relances;
