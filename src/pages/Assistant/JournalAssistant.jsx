import { useEffect, useMemo, useState } from "react";
import { useFiltreMemoire } from "../../utils/filtresMemoire";
import { FaUsers, FaComments, FaQuestionCircle, FaBolt, FaArrowLeft, FaSearch } from "react-icons/fa";
import { Table, Kpi, Alert } from "../../components/atelier/ui";
import { getJournalEmployes, getJournalQuestions, getQuestionsFrequentes } from "../../api/assistant";

// ============================================================
// ✅ Backoffice (super admin) : TOUTES les questions posées à l'assistant
//   - Par employé : société, boutique, nombre de questions, sans réponse ; clic = historique
//   - Questions fréquentes : regroupées (casse / accents / ponctuation ignorés)
// Gardées 90 jours (effacement automatique). Visible uniquement par le super admin.
// ============================================================
const ROLES = { ADMIN: "Admin", SUPER_ADMIN: "Super admin", COMMERCIAL: "Commercial", REPARATEUR: "Réparateur" };
const SOURCES = { ia: "IA", cache: "Cache (sans tokens)", erreur: "Erreur" };
const dateCourte = (d) => (d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const isoJour = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const erreurDe = (e) => e?.response?.data?.message || "Chargement impossible";

/** Historique d'un employé (ou de tous, filtré) : question, réponse, source. */
const Questions = ({ filtres, onRetour, titre }) => {
  const [liste, setListe] = useState([]);
  const [ouvert, setOuvert] = useState(null);
  const [erreur, setErreur] = useState("");
  const [sansReponse, setSansReponse] = useState(false);
  useEffect(() => {
    getJournalQuestions({ ...filtres, sansReponse: sansReponse ? "oui" : undefined })
      .then((r) => { setListe(r.data.data || []); setErreur(""); })
      .catch((e) => setErreur(erreurDe(e)));
  }, [filtres, sansReponse]);
  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={onRetour}><FaArrowLeft /> Tous les employés</button>
        <b>{titre}</b>
        <label className="d-flex align-items-center gap-2" style={{ fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={sansReponse} onChange={(e) => setSansReponse(e.target.checked)} /> Sans réponse / erreurs seulement
        </label>
      </div>
      <Alert msg={erreur} onClose={() => setErreur("")} />
      <Table
        rows={liste}
        empty="Aucune question sur la période"
        cols={[
          { label: "Date", render: (r) => <span style={{ whiteSpace: "nowrap" }}>{dateCourte(r.creeLe)}</span> },
          { label: "Page", render: (r) => <code style={{ fontSize: 11.5 }}>{r.page || "—"}</code> },
          {
            label: "Question",
            render: (r) => (
              <div style={{ minWidth: 240, maxWidth: 560 }}>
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
            label: "Résultat",
            render: (r) => (r.source === "erreur"
              ? <span className="badge-modern badge-modern-danger">Erreur {r.codeErreur ? `· ${r.codeErreur}` : ""}</span>
              : r.trouve === false
                ? <span className="badge-modern badge-modern-warning">Sans réponse</span>
                : <span className="badge-modern badge-modern-success">Répondu · {SOURCES[r.source] || r.source}</span>),
          },
        ]}
      />
    </>
  );
};

const JournalAssistant = () => {
  const [vue, setVue] = useState("employes"); // employes | frequentes
  const [from, setFrom] = useFiltreMemoire("journal-ia:from", () => isoJour(new Date(Date.now() - 30 * 24 * 3600 * 1000)));
  const [to, setTo] = useFiltreMemoire("journal-ia:to", () => isoJour(new Date()));
  const [organisation, setOrganisation] = useState("");
  const [search, setSearch] = useFiltreMemoire("journal-ia:search", "");
  const [recherche, setRecherche] = useFiltreMemoire("journal-ia:recherche", ""); // appliquée après une pause de frappe
  const [data, setData] = useState({ employes: [], societes: [], totaux: {} });
  const [frequentes, setFrequentes] = useState([]);
  const [employe, setEmploye] = useState(null); // { user, userNom } : historique ouvert
  const [erreur, setErreur] = useState("");

  useEffect(() => { const t = setTimeout(() => setRecherche(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  const filtres = useMemo(() => ({ from, to, organisation: organisation || undefined, search: recherche || undefined }), [from, to, organisation, recherche]);

  useEffect(() => {
    getJournalEmployes(filtres).then((r) => { setData(r.data.data); setErreur(""); }).catch((e) => setErreur(erreurDe(e)));
    if (vue === "frequentes") getQuestionsFrequentes(filtres).then((r) => setFrequentes(r.data.data || [])).catch((e) => setErreur(erreurDe(e)));
  }, [filtres, vue]);

  const t = data.totaux || {};
  const filtresEmploye = useMemo(() => (employe ? { from, to, user: employe.user } : null), [employe, from, to]);

  return (
    <>
      <Alert msg={erreur} onClose={() => setErreur("")} />
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaComments />} label="Questions (période)" value={t.questions ?? 0} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaUsers />} label="Employés" value={t.employes ?? 0} tone="info" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaQuestionCircle />} label="Sans réponse / erreurs" value={t.sansReponse ?? 0} tone="warning" /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaBolt />} label="Répondues par le cache" value={t.depuisCache ?? 0} tone="success"
          hint={t.questions ? `${Math.round(((t.depuisCache || 0) / t.questions) * 100)} % sans tokens` : undefined} /></div>
      </div>

      <div className="card-modern mb-3" style={{ padding: 14 }}>
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-2"><label className="form-label">Du</label><input type="date" className="form-control-modern" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="col-6 col-md-2"><label className="form-label">Au</label><input type="date" className="form-control-modern" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div className="col-12 col-md-3">
            <label className="form-label">Société</label>
            <select className="form-control-modern" value={organisation} onChange={(e) => { setOrganisation(e.target.value); setEmploye(null); }}>
              <option value="">Toutes les sociétés</option>
              {(data.societes || []).filter((s) => s._id).map((s) => <option key={s._id} value={s._id}>{s.nom} ({s.nb})</option>)}
            </select>
          </div>
          <div className="col-12 col-md-5">
            <label className="form-label">Rechercher (question, employé)</label>
            <div className="position-relative">
              <input className="form-control-modern" placeholder="Ex. : caisse, facture, Ahmed…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
              <FaSearch style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: "var(--gray-400)", fontSize: 12 }} />
            </div>
          </div>
        </div>
      </div>

      {employe ? (
        <Questions filtres={filtresEmploye} titre={`${employe.userNom || "Employé"} — ${employe.societe || ""}`} onRetour={() => setEmploye(null)} />
      ) : (
        <>
          <div className="d-flex gap-2 mb-3">
            <button type="button" className={`btn-modern btn-sm ${vue === "employes" ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => setVue("employes")}><FaUsers /> Par employé</button>
            <button type="button" className={`btn-modern btn-sm ${vue === "frequentes" ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => setVue("frequentes")}><FaComments /> Questions les plus posées</button>
          </div>
          {vue === "employes" ? (
            <Table
              rows={data.employes || []}
              rowKey={(r, i) => String(r.user || i)}
              empty="Aucune question sur la période"
              cols={[
                {
                  label: "Employé",
                  render: (r) => (
                    <button type="button" className="btn btn-link p-0 text-start" style={{ fontWeight: 700 }}
                      onClick={() => setEmploye({ user: r.user, userNom: r.userNom, societe: r.organisation?.nom })}>
                      {r.userNom || "—"}
                    </button>
                  ),
                },
                { label: "Rôle", render: (r) => ROLES[r.role] || r.role || "—" },
                { label: "Société · boutique", render: (r) => <span>{r.organisation?.nom || "Plateforme"}{r.boutique ? <span className="at-muted"> · {r.boutique}</span> : null}</span> },
                { label: "Questions", right: true, render: (r) => <b>{r.nb}</b> },
                { label: "Sans réponse", right: true, render: (r) => (r.sansReponse ? <span style={{ color: "var(--warning, #d97706)", fontWeight: 700 }}>{r.sansReponse}</span> : "0") },
                { label: "Cache", right: true, render: (r) => r.depuisCache || 0 },
                {
                  label: "Dernière question",
                  render: (r) => (
                    <div style={{ maxWidth: 380 }}>
                      <div className="at-muted" style={{ fontSize: 11.5 }}>{dateCourte(r.derniere)}</div>
                      <div style={{ fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.derniereQuestion || "Pourquoi ce message ?"}</div>
                    </div>
                  ),
                },
              ]}
            />
          ) : (
            <Table
              rows={frequentes}
              rowKey={(r, i) => `${i}-${r.question}`}
              empty="Aucune question sur la période"
              cols={[
                { label: "Question", render: (r) => <div style={{ fontWeight: 600, maxWidth: 520 }}>{r.question}</div> },
                { label: "Posée", right: true, render: (r) => <b>{r.nb}×</b> },
                { label: "Employés", right: true, render: (r) => r.employes },
                { label: "Sociétés", right: true, render: (r) => r.societes },
                { label: "Sans réponse", right: true, render: (r) => (r.sansReponse ? <span style={{ color: "var(--warning, #d97706)", fontWeight: 700 }}>{r.sansReponse}</span> : "0") },
                { label: "Cache", right: true, render: (r) => r.depuisCache || 0 },
                { label: "Pages", render: (r) => <span style={{ fontSize: 11.5 }}>{(r.pages || []).map((p) => <code key={p} className="me-1">{p}</code>)}</span> },
              ]}
            />
          )}
        </>
      )}
    </>
  );
};

export default JournalAssistant;
