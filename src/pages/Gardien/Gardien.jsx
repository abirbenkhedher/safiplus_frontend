import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaUserShield, FaExclamationTriangle, FaExclamationCircle, FaInfoCircle, FaCheckCircle, FaExternalLinkAlt, FaUndo } from "react-icons/fa";
import { getGardien, marquerGardienVu } from "../../api/gardien";
import { Page, PageHeader, Alert, Kpi, PeriodeFilter } from "../../components/atelier/ui";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { dateFr, errMsg, isoDay } from "../../utils/atelier";
import { demander } from "../../utils/dialog";

// ============================================================
// ✅ GARDIEN ANTI-FRAUDE (administrateurs)
// Ce qui sort de l'habitude : ventes sous le coût, remises, annulations, avoirs,
// écarts de caisse, sorties de stock, prix de réparation baissés.
// Calculé par le serveur à partir des données de la boutique (sans IA externe).
// ============================================================
const GRAVITE = {
  haute: { label: "Grave", color: "var(--danger)", bg: "var(--danger-light)", icon: <FaExclamationTriangle /> },
  moyenne: { label: "À vérifier", color: "#b45309", bg: "var(--warning-light)", icon: <FaExclamationCircle /> },
  faible: { label: "Pour info", color: "var(--gray-600)", bg: "var(--gray-100)", icon: <FaInfoCircle /> },
};

const trenteJours = () => {
  const fin = new Date();
  const debut = new Date();
  debut.setDate(debut.getDate() - 29);
  return { from: isoDay(debut), to: isoDay(fin) };
};

const Badge = ({ g }) => {
  const x = GRAVITE[g] || GRAVITE.faible;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 700, padding: "2px 8px", borderRadius: 6, color: x.color, background: x.bg }}>
      {x.icon} {x.label}
    </span>
  );
};

const CarteAlerte = ({ a, onVu, onRevoir, onOuvrir, montrerBoutique }) => {
  const x = GRAVITE[a.gravite] || GRAVITE.faible;
  return (
    <div
      className="card-modern"
      style={{ padding: "12px 14px", marginBottom: 10, borderLeft: `4px solid ${a.vu ? "var(--gray-300)" : x.color}`, opacity: a.vu ? 0.72 : 1 }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 4 }}>
        <Badge g={a.gravite} />
        <span style={{ fontSize: 12, color: "var(--gray-500)" }}>{a.regleLibelle}</span>
      </div>
      <div style={{ fontWeight: 700, color: "var(--gray-900)", fontSize: 14 }}>{a.titre}</div>
      {a.detail && <div style={{ fontSize: 12.5, color: "var(--gray-600)", marginTop: 2 }}>{a.detail}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12.5 }}>
        <span><b>{a.employe?.nom || "—"}</b></span>
        <span style={{ color: "var(--gray-500)" }}>· {dateFr(a.date)}</span>
        {montrerBoutique && a.boutique?.nom && <span style={{ color: "var(--gray-500)" }}>· {a.boutique.nom}</span>}
        <span style={{ flex: 1 }} />
        {a.lien?.path && (
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onOuvrir(a)}>
            <FaExternalLinkAlt size={10} /> Ouvrir{a.lien.numero ? ` ${a.lien.numero}` : ""}
          </button>
        )}
        {a.vu ? (
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onRevoir(a)}>
            <FaUndo size={10} /> À revoir
          </button>
        ) : (
          <button type="button" className="btn btn-sm btn-success" onClick={() => onVu(a)}>
            <FaCheckCircle size={11} /> Vérifié
          </button>
        )}
      </div>
      {a.vu && (
        <div style={{ fontSize: 12, color: "var(--gray-500)", marginTop: 6 }}>
          Vérifié par {a.vu.par || "—"} le {dateFr(a.vu.le)}{a.vu.note ? ` — « ${a.vu.note} »` : ""}
        </div>
      )}
    </div>
  );
};

const Gardien = () => {
  const navigate = useNavigate();
  const [range, setRange] = useFiltreMemoire("periode:gardien", trenteJours);
  const [gravite, setGravite] = useFiltreMemoire("gardien:gravite", "");
  const [regle, setRegle] = useFiltreMemoire("gardien:regle", "");
  const [employe, setEmploye] = useFiltreMemoire("gardien:employe", "");
  const [voirVues, setVoirVues] = useFiltreMemoire("gardien:vues", false);
  const [data, setData] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [msg, setMsg] = useState(null);

  // (pendant un rechargement, la liste précédente reste affichée)
  const charger = useCallback(() => {
    return getGardien({ du: range.from, au: range.to })
      .then((r) => { setData(r.data); setMsg(null); })
      .catch((e) => setMsg(errMsg(e)))
      .finally(() => setChargement(false));
  }, [range.from, range.to]);
  useEffect(() => { charger(); }, [charger]);

  const alertes = data?.alertes || [];
  const regles = [...new Map(alertes.map((a) => [a.regle, a.regleLibelle])).entries()];
  const employes = data?.resume?.parEmploye || [];
  const plusieursBoutiques = new Set(alertes.map((a) => a.boutique?._id).filter(Boolean)).size > 1;
  const visibles = alertes.filter((a) => (voirVues || !a.vu)
    && (!gravite || a.gravite === gravite)
    && (!regle || a.regle === regle)
    && (!employe || a.employe?._id === employe));
  const nbVues = alertes.filter((a) => a.vu).length;

  const marquer = async (a, vu) => {
    let note = "";
    if (vu) {
      const n = await demander({
        title: "Alerte vérifiée", label: "Note (facultatif) : ce que vous avez constaté", required: false,
        placeholder: "ex. remise accordée par moi au téléphone", confirmText: "Marquer vérifiée", variant: "info",
      });
      if (n === null) return;
      note = String(n || "").trim();
    }
    try {
      await marquerGardienVu({ cle: a.cle, vu, note });
      await charger();
      window.dispatchEvent(new Event("gardien-maj"));
    } catch (e) { setMsg(errMsg(e)); }
  };

  const r = data?.resume;
  return (
    <Page>
      <PageHeader
        icon={<FaUserShield />}
        title="Gardien"
        subtitle="Ce qui sort de l'habitude dans les ventes, la caisse, le stock et les réparations. Calculé par SAFITECK à partir de vos données, sans IA externe."
      />
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <PeriodeFilter range={range} onChange={setRange}>
        <div>
          <label className="form-label">Gravité</label>
          <select className="form-control-modern" value={gravite} onChange={(e) => setGravite(e.target.value)}>
            <option value="">Toutes</option>
            <option value="haute">Grave</option>
            <option value="moyenne">À vérifier</option>
            <option value="faible">Pour info</option>
          </select>
        </div>
        <div>
          <label className="form-label">Type</label>
          <select className="form-control-modern" value={regle} onChange={(e) => setRegle(e.target.value)}>
            <option value="">Tous</option>
            {regles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
        <div>
          <label className="form-label">Employé</label>
          <select className="form-control-modern" value={employe} onChange={(e) => setEmploye(e.target.value)}>
            <option value="">Tous</option>
            {employes.map((e) => <option key={e.employe._id} value={e.employe._id}>{e.employe.nom}</option>)}
          </select>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, alignSelf: "flex-end", paddingBottom: 8, cursor: "pointer" }}>
          <input type="checkbox" checked={voirVues} onChange={(e) => setVoirVues(e.target.checked)} />
          Afficher les vérifiées ({nbVues})
        </label>
      </PeriodeFilter>

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaUserShield />} tone="primary" label="À regarder" value={r?.aVoir ?? "—"} hint={r ? `${r.total} alerte(s) sur la période` : undefined} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaExclamationTriangle />} tone="danger" label="Graves" value={r?.haute ?? "—"} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaExclamationCircle />} tone="warning" label="À vérifier" value={r?.moyenne ?? "—"} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaInfoCircle />} tone="gray" label="Pour info" value={r?.faible ?? "—"} /></div>
      </div>

      {employes.length > 0 && (
        <div className="card-modern" style={{ padding: "10px 14px", marginBottom: 12 }}>
          <div style={{ fontSize: 12.5, color: "var(--gray-500)", marginBottom: 6 }}>Alertes à regarder par employé</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {employes.map((e) => {
              const actif = employe === e.employe._id;
              return (
                <button
                  key={e.employe._id}
                  type="button"
                  onClick={() => setEmploye(actif ? "" : e.employe._id)}
                  className="btn btn-sm"
                  style={{
                    borderRadius: 8, fontSize: 12.5, border: `1px solid ${actif ? "var(--primary)" : "var(--gray-200)"}`,
                    background: actif ? "rgba(var(--primary-rgb), 0.1)" : "var(--surface)", color: "var(--gray-700)",
                  }}
                >
                  <b>{e.employe.nom}</b> · {e.nb}
                  {e.haute > 0 && <span style={{ color: "var(--danger)", fontWeight: 700 }}> · {e.haute} grave{e.haute > 1 ? "s" : ""}</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {chargement && !data ? (
        <div className="card-modern" style={{ padding: 20, textAlign: "center", color: "var(--gray-500)" }}>Analyse en cours…</div>
      ) : visibles.length === 0 ? (
        <div className="card-modern" style={{ padding: 24, textAlign: "center", color: "var(--gray-600)" }}>
          <FaCheckCircle size={22} style={{ color: "var(--success)", marginBottom: 6 }} />
          <div style={{ fontWeight: 600 }}>{alertes.length ? "Aucune alerte avec ces filtres" : "Rien d'anormal sur cette période"}</div>
        </div>
      ) : (
        visibles.map((a) => (
          <CarteAlerte
            key={a.cle}
            a={a}
            montrerBoutique={plusieursBoutiques}
            onVu={(x) => marquer(x, true)}
            onRevoir={(x) => marquer(x, false)}
            onOuvrir={(x) => navigate(x.lien.path)}
          />
        ))
      )}

      <div style={{ fontSize: 12, color: "var(--gray-500)", marginTop: 8 }}>
        Une alerte n'est pas une preuve : vérifiez avant d'en parler. Vos propres opérations (propriétaire) ne sont jamais signalées.
        Les employés ne voient pas cette page.
      </div>
    </Page>
  );
};

export default Gardien;
