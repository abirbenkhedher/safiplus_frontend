import { useCallback, useEffect, useState } from "react";
import { FaRobot, FaCheck, FaUndo, FaQuestionCircle, FaThumbsDown, FaThumbsUp, FaComments } from "react-icons/fa";
import { Page, PageHeader, Tabs, Table, Kpi, Alert, IconBtn } from "../../components/atelier/ui";
import { getRetoursAssistant, marquerRetourTraite } from "../../api/assistant";
import JournalAssistant from "./JournalAssistant";

// ============================================================
// ✅ Backoffice (super admin) : ce que les utilisateurs demandent à l'assistant
//  - Sans réponse : sujets absents de la base de connaissances (à ajouter)
//  - Réponses 👎 : réponses à corriger ; 👍 : ce qui marche
// Base à compléter : safiplus_backend/src/services/assistant/connaissances.js
// ============================================================
const ONGLETS = [
  ["SANS_REPONSE", "Sans réponse"],
  ["AVIS_NEGATIF", "Réponses 👎"],
  ["AVIS_POSITIF", "Réponses 👍"],
];
const ROLES = { ADMIN: "Admin", SUPER_ADMIN: "Super admin", COMMERCIAL: "Commercial", REPARATEUR: "Réparateur" };
const dateCourte = (d) => new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// ✅ Deux vues : toutes les questions (par employé) · sans réponse & avis 👍 👎
const RetoursAssistant = () => {
  const [vue, setVue] = useState("journal");
  return (
    <Page>
      <PageHeader icon={<FaRobot />} title="Questions à l'assistant"
        subtitle="Toutes les questions posées par les employés de vos sociétés clientes, et les réponses à améliorer. Visible uniquement par le super admin ; gardées 90 jours." />
      <Tabs tabs={[["journal", "Toutes les questions"], ["retours", "Sans réponse & avis 👍 👎"]]} value={vue} onChange={setVue} />
      {vue === "journal" ? <JournalAssistant /> : <Retours />}
    </Page>
  );
};

const Retours = () => {
  const [type, setType] = useState("SANS_REPONSE");
  const [voirTraites, setVoirTraites] = useState(false);
  const [data, setData] = useState({ liste: [], synthese: {} });
  const [ouvert, setOuvert] = useState(null);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(() => {
    getRetoursAssistant({ type, traite: voirTraites ? undefined : "non" })
      .then((r) => { setData(r.data.data); setErreur(""); })
      .catch((e) => setErreur(e?.response?.data?.message || "Chargement impossible"));
  }, [type, voirTraites]);
  useEffect(() => { charger(); }, [charger]);

  const basculer = async (r) => {
    try { await marquerRetourTraite(r._id, !r.traite); charger(); } catch (e) { setErreur(e?.response?.data?.message || "Erreur"); }
  };

  const s = data.synthese || {};
  return (
    <>
      <Alert msg={erreur} onClose={() => setErreur("")} />

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaComments />} label="Questions aujourd'hui" value={s.questionsAujourdhui ?? 0} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaQuestionCircle />} label="Sans réponse à traiter" value={s.SANS_REPONSE_A_TRAITER ?? 0} tone="warning" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaThumbsDown />} label="Réponses 👎 à traiter" value={s.AVIS_NEGATIF_A_TRAITER ?? 0} tone="danger" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaThumbsUp />} label="Réponses 👍 (90 j)" value={s.AVIS_POSITIF ?? 0} tone="success" /></div>
      </div>

      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <Tabs tabs={ONGLETS} value={type} onChange={setType} />
        <label className="d-flex align-items-center gap-2" style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={voirTraites} onChange={(e) => setVoirTraites(e.target.checked)} /> Afficher aussi les traités
        </label>
      </div>

      <Table
        rows={data.liste || []}
        empty={type === "SANS_REPONSE" ? "Aucune question sans réponse 🎉" : "Aucun avis pour le moment"}
        cols={[
          { label: "Date", render: (r) => <span style={{ whiteSpace: "nowrap" }}>{dateCourte(r.creeLe)}</span> },
          { label: "Société", render: (r) => r.organisation?.nom || "—" },
          { label: "Rôle · page", render: (r) => <span style={{ fontSize: 12 }}>{ROLES[r.role] || r.role || "—"}<br /><code>{r.page || "—"}</code></span> },
          {
            label: "Question",
            render: (r) => (
              <div style={{ minWidth: 220, maxWidth: 520 }}>
                {r.erreur && <div style={{ fontSize: 12, color: "var(--danger)" }}>Message : « {r.erreur} »</div>}
                <div style={{ fontWeight: 600 }}>{r.question || "Pourquoi ce message ?"}</div>
                {r.reponse && (
                  <button type="button" className="btn btn-link p-0" style={{ fontSize: 12 }} onClick={() => setOuvert(ouvert === r._id ? null : r._id)}>
                    {ouvert === r._id ? "Masquer la réponse" : "Voir la réponse donnée"}
                  </button>
                )}
                {ouvert === r._id && <div style={{ fontSize: 12.5, whiteSpace: "pre-wrap", color: "var(--gray-600)", marginTop: 4 }}>{r.reponse}</div>}
              </div>
            ),
          },
          {
            label: "", right: true,
            render: (r) => (
              <IconBtn title={r.traite ? "Remettre à traiter" : "Marquer comme traité (fiche ajoutée / corrigée)"} tone={r.traite ? "" : "success"} onClick={() => basculer(r)}>
                {r.traite ? <FaUndo /> : <FaCheck />}
              </IconBtn>
            ),
          },
        ]}
      />
    </>
  );
};

export default RetoursAssistant;
