import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaBalanceScale, FaCog, FaTimes } from "react-icons/fa";
import apiClient from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Alert, Kpi, PeriodeFilter, Tabs } from "../../components/atelier/ui";
import { usePeriode, tnd, errMsg, dateFr, isoMonth } from "../../utils/atelier";
import Pagination from "../../components/common/Pagination";
import { usePagination } from "../../utils/pagination";

// ============================================================
// ✅ RÉSULTAT PAR ACTIVITÉ (cahier Commerce déc. 2026, Parties I et II)
// Atelier · Commerce · Global : CA → marge brute → dépenses → charges communes →
// bénéfice net → primes → bénéfice final. Chaque montant du Commerce et des charges
// communes s'ouvre sur ses opérations ; l'Atelier renvoie au Bénéfice détaillé.
// ============================================================
const MODES = [
  ["aucune", "Sans répartition", "Les charges communes sont déduites seulement du résultat global. Idéal pour un petit atelier qui vend aussi des accessoires."],
  ["fixe", "Pourcentages fixes", "Vous fixez la part de l'Atelier ; le reste va au Commerce (ex. loyer 60 % Atelier, 40 % Commerce)."],
  ["ca", "Selon le chiffre d'affaires", "Chaque activité porte une part égale à sa part du CA HT de la période."],
  ["marge", "Selon la marge brute", "Chaque activité porte une part égale à sa part de la marge brute de la période."],
];
const libelleMode = (m) => MODES.find((x) => x[0] === m)?.[1] || m;
const taux = (v) => (v === null || v === undefined ? "—" : `${String(v).replace(".", ",")} %`);

const ResultatFinancier = () => {
  const { hasModule, isAdmin } = useAuth();
  const atelierDispo = hasModule("atelier");
  const commerceDispo = hasModule("commercial");
  const [range, setRange] = usePeriode("resultat-financier");
  const [r, setR] = useState(null);
  const [msg, setMsg] = useState(null);
  const [vue, setVue] = useState(atelierDispo && commerceDispo ? "tout" : atelierDispo ? "atelier" : "commerce");
  const [detail, setDetail] = useState(null);
  const [reglage, setReglage] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let actif = true;
    apiClient.get("/statistiques/financier", { params: range })
      .then((x) => { if (actif) { setR(x.data.data); setMsg(null); } })
      .catch((e) => { if (actif) setMsg(errMsg(e)); });
    return () => { actif = false; };
  }, [range, version]);

  const colonnes = [
    ...(atelierDispo ? [["atelier", "Atelier"]] : []),
    ...(commerceDispo ? [["commerce", "Commerce"]] : []),
    ...(atelierDispo && commerceDispo ? [["global", "Global"]] : []),
  ];
  const vues = [...(colonnes.length > 1 ? [["tout", "Tableau comparé"]] : []), ...colonnes];

  return (
    <Page>
      <PageHeader icon={<FaBalanceScale />} title="Résultat par activité"
        subtitle="Du chiffre d'affaires au bénéfice final : Atelier, Commerce et entreprise entière. Résultat de gestion simplifié : ce n'est pas le bénéfice net comptable officiel.">
        {atelierDispo && commerceDispo && (
          <button type="button" className="btn-modern btn-modern-outline" onClick={() => setReglage(true)}>
            <FaCog /> Charges communes : {libelleMode(r?.regle?.mode || "aucune")}
          </button>
        )}
      </PageHeader>
      <PeriodeFilter range={range} onChange={setRange} />
      <Alert msg={msg} onClose={() => setMsg(null)} />

      {vues.length > 1 && <Tabs tabs={vues} value={vue} onChange={setVue} />}

      {r && <VueResultat r={r} colonnes={colonnes} vue={vue} onOuvrir={(indicateur, titre) => setDetail({ indicateur, titre })} />}

      {detail && <DetailIndicateur {...detail} range={range} onClose={() => setDetail(null)} />}
      {reglage && (
        <ReglageCommunes modifiable={isAdmin()} onClose={() => setReglage(false)}
          onSaved={() => { setReglage(false); setVersion((v) => v + 1); }} />
      )}
    </Page>
  );
};

/**
 * ✅ Tableau du résultat (sans appel au serveur : testable).
 * colonnes : [[clé, libellé]] parmi atelier / commerce / global ; vue : "tout" ou une clé.
 */
export const VueResultat = ({ r, colonnes, vue, onOuvrir = () => {} }) => {
  const atelierDispo = colonnes.some(([k]) => k === "atelier");
  const commerceDispo = colonnes.some(([k]) => k === "commerce");
  const affichees = vue === "tout" ? colonnes : colonnes.filter(([k]) => k === vue);
  const sansRepartition = (r?.global?.charges_communes_non_reparties || 0) > 0;
  const ouvrir = onOuvrir;

  // Lignes du tableau : [clé, libellé, format, cliquable(col) → indicateur]
  const LIGNES = [
    ["ca", "Chiffre d'affaires HT", "m", (c) => (c === "commerce" ? "ventes" : null)],
    ["couts_directs", "Coût des ventes / coûts directs HT", "m", (c) => (c === "commerce" ? "ventes" : null)],
    ["marge_brute", "Marge brute", "m", null, true],
    ["taux_marge", "Taux de marge brute", "%"],
    ["depenses_affectees", "Dépenses affectées", "m", (c) => (c === "commerce" ? "depenses_commerce" : null)],
    ["resultat_avant_communes", "Résultat avant charges communes", "m", null, true],
    ["charges_communes", "Charges communes", "m", () => "communes"],
    ["benefice_net", "Bénéfice net (avant primes)", "m", null, true],
    ["primes_commissions", "Primes et commissions", "m", (c) => (c === "commerce" ? "primes_commerce" : null)],
    // ✅ §2.6 Salaires (rémunérations = charges) : déduits du résultat global
    ["salaires", "Salaires", "m"],
    ["benefice_final", "Bénéfice final", "m", null, true, true],
    ["taux_rentabilite", "Taux de rentabilité nette", "%"],
  ];
  const cellule = (col, [k, , f, clic]) => {
    const v = r?.[col]?.[k];
    if (k === "salaires" && (v === undefined || v === null)) return "—";
    const texte = f === "%" ? taux(v) : tnd(v);
    const ind = typeof clic === "function" ? clic(col) : null;
    if (ind) {
      return (
        <button type="button" className="rf-lien" onClick={() => ouvrir(ind, `${LIGNES.find((l) => l[0] === k)[1]} — ${col === "global" ? "Global" : col === "atelier" ? "Atelier" : "Commerce"}`)}>
          {texte}
        </button>
      );
    }
    return texte;
  };

  const kpis = (col) => {
    const c = r?.[col];
    if (!c) return null;
    return (
      <div className="rf-kpis">
        {c.ca_ttc !== null && c.ca_ttc !== undefined
          ? <Kpi label="Chiffre d'affaires TTC" value={tnd(c.ca_ttc)} hint={`HT : ${tnd(c.ca)}`} />
          : <Kpi label="Chiffre d'affaires HT" value={tnd(c.ca)} />}
        <Kpi label="Marge brute" value={tnd(c.marge_brute)} hint={`${taux(c.taux_marge)} du CA`} />
        <Kpi label="Bénéfice net" value={tnd(c.benefice_net)} hint="après dépenses et charges communes" />
        <Kpi label="Bénéfice final" value={tnd(c.benefice_final)} hint={`rentabilité nette ${taux(c.taux_rentabilite)}`} />
      </div>
    );
  };

  return (
        <>
          {vue !== "tout" && kpis(vue)}
          {vue === "tout" && kpis(colonnes.find(([k]) => k === "global") ? "global" : colonnes[0][0])}

          <div className="card-modern rf-carte">
            <div className="table-responsive">
              <table className="table rf-table">
                <thead>
                  <tr>
                    <th>Indicateur</th>
                    {affichees.map(([k, l]) => <th key={k} className="text-end">{l}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {LIGNES.map((l) => (
                    <tr key={l[0]} className={`${l[4] ? "rf-sous-total" : ""} ${l[5] ? "rf-final" : ""}`}>
                      <td>{l[1]}</td>
                      {affichees.map(([k]) => <td key={k} className="text-end">{cellule(k, l)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="rf-notes">
              {/* ✅ §2.6 Stock restant : jamais déduit (les achats stockés ne sont pas des charges) */}
              {r?.stock_valeur !== undefined && (
                <p>
                  Pour information : stock restant valorisé à <strong>{tnd(r.stock_valeur)}</strong> (au coût moyen). Il n'est pas déduit :
                  un article acheté ne coûte qu'au moment où il est vendu.
                  {Number(r?.global?.salaires) > 0 && <> Les salaires ({tnd(r.global.salaires)}) sont déduits du résultat global.</>}
                </p>
              )}
              {Number(r?.commerce?.pertes_defectueux) > 0 && (
                <p>⚠️ Le coût des ventes du Commerce comprend <strong>{tnd(r.commerce.pertes_defectueux)}</strong> de pertes sur articles défectueux (refusés par le fournisseur, jetés ou remboursés en partie) — détail dans Stock → Défectueux.</p>
              )}
              {sansRepartition && colonnes.some(([k]) => k === "global") && (
                <p>
                  ⚠️ {tnd(r.global.charges_communes_non_reparties)} de charges communes ne sont pas réparties : elles sont déduites
                  seulement du <strong>résultat global</strong>, qui est le seul bénéfice final après toutes les charges.
                </p>
              )}
              {atelierDispo && (
                <p>
                  Atelier = réparations réalisées (sorties réparées) + vente occasion, comme le{" "}
                  <Link to="/statistiques?onglet=atelier&tab=beneficeFamilles">Bénéfice détaillé</Link> (détail par famille et par catégorie).
                </p>
              )}
              {commerceDispo && (
                <p>
                  Commerce = factures et tickets hors réparations, moins les avoirs ; coût = coût moyen (CMUP) figé à la vente ;
                  les achats de marchandises entrent en stock et ne sont pas des dépenses. Cliquez sur un montant souligné pour voir les opérations.
                  {r.commerce?.lignes_sans_cout > 0 && <> {r.commerce.lignes_sans_cout} ligne(s) vendue(s) sans coût connu (marge surestimée).</>}
                </p>
              )}
            </div>
          </div>

          {(r.communes?.mois || []).length > 0 && (
            <div className="card-modern rf-carte">
              <h3 className="rf-titre">Charges communes de la période</h3>
              <div className="table-responsive">
                <table className="table rf-table">
                  <thead><tr><th>Mois</th><th>Règle appliquée</th><th className="text-end">Total</th><th className="text-end">Atelier</th><th className="text-end">Commerce</th></tr></thead>
                  <tbody>
                    {r.communes.mois.map((m) => (
                      <tr key={m.mois}>
                        <td>{m.mois.slice(5, 7)}/{m.mois.slice(0, 4)}</td>
                        <td>
                          {libelleMode(m.mode)}
                          {m.part_atelier !== null && m.part_atelier !== undefined && (
                            <span className="at-muted"> · Atelier {taux(Math.round(m.part_atelier * 1000) / 10)}</span>
                          )}
                        </td>
                        <td className="text-end">{tnd(m.total)}</td>
                        <td className="text-end">{m.part_atelier === null ? "—" : tnd(m.atelier)}</td>
                        <td className="text-end">{m.part_atelier === null ? "—" : tnd(m.commerce)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

      <style>{`
        .rf-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin: 12px 0; }
        .rf-carte { padding: 12px 16px; margin-bottom: 16px; }
        .rf-table { margin: 0; font-size: 13px; }
        .rf-table td, .rf-table th { white-space: nowrap; }
        .rf-sous-total td { font-weight: 600; background: var(--gray-50); }
        .rf-final td { font-weight: 800; font-size: 14px; }
        .rf-lien { background: none; border: none; padding: 0; color: var(--primary); text-decoration: underline dotted; cursor: pointer; font: inherit; }
        .rf-notes { font-size: 12px; color: var(--gray-500); margin-top: 8px; }
        .rf-notes p { margin: 0 0 4px; }
        .rf-titre { font-size: 14px; font-weight: 700; margin: 0 0 8px; }
      `}</style>
        </>
  );
};

// ============================================================
// Détail d'un indicateur : opérations qui le composent
// ============================================================
const DetailIndicateur = ({ indicateur, titre, range, onClose }) => {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => {
    apiClient.get("/statistiques/financier/detail", { params: { ...range, indicateur } })
      .then((x) => setD(x.data.data)).catch((e) => setErr(errMsg(e)));
  }, [indicateur, range]);
  const lignes = d?.lignes || [];
  const pg = usePagination(lignes);
  return (
    <div className="rf-back" onClick={onClose}>
      <div className="rf-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={titre}>
        <div className="rf-head">
          <h3>{titre}</h3>
          <button type="button" onClick={onClose} aria-label="Fermer"><FaTimes /></button>
        </div>
        {err && <Alert msg={err} />}
        {!d && !err && <p className="at-muted">Chargement…</p>}
        {d && (
          <>
            <p className="at-muted" style={{ margin: "0 0 8px" }}>{lignes.length} opération(s) · total {tnd(d.total)}</p>
            <div className="table-responsive" style={{ maxHeight: "60vh" }}>
              <table className="table rf-table">
                <thead>
                  {indicateur === "ventes" && <tr><th>Date</th><th>Document</th><th>Client</th><th className="text-end">HT</th><th className="text-end">Coût</th><th className="text-end">Marge</th></tr>}
                  {indicateur === "depenses_commerce" && <tr><th>Date</th><th>N°</th><th>Libellé</th><th className="text-end">Montant</th></tr>}
                  {indicateur === "communes" && <tr><th>Date</th><th>N°</th><th>Libellé</th><th className="text-end">Montant</th><th className="text-end">Atelier</th><th className="text-end">Commerce</th></tr>}
                  {indicateur === "primes_commerce" && <tr><th>Date</th><th>Prime</th><th>Bénéficiaire</th><th className="text-end">Montant</th></tr>}
                </thead>
                <tbody>
                  {pg.visibles.map((l) => (
                    <tr key={l._id}>
                      <td>{dateFr(l.date)}</td>
                      {indicateur === "ventes" && <><td>{l.numero} {l.type === "AVOIR" && <span className="badge-modern badge-modern-warning">avoir</span>}{l.type === "PERTE_DEFECTUEUX" && <span className="badge-modern badge-modern-danger">articles défectueux</span>}</td><td>{l.client}</td><td className="text-end">{tnd(l.ht)}</td><td className="text-end">{tnd(l.cout)}</td><td className="text-end">{tnd(l.marge)}</td></>}
                      {indicateur === "depenses_commerce" && <><td>{l.numero}</td><td>{l.libelle}</td><td className="text-end">{tnd(l.montant)}</td></>}
                      {indicateur === "communes" && <><td>{l.numero}</td><td>{l.libelle}<div className="at-muted" style={{ fontSize: 11 }}>{l.regle}</div></td><td className="text-end">{tnd(l.montant)}</td><td className="text-end">{l.part_atelier === null ? "—" : tnd(l.part_atelier)}</td><td className="text-end">{l.part_commerce === null ? "—" : tnd(l.part_commerce)}</td></>}
                      {indicateur === "primes_commerce" && <><td>{l.libelle}</td><td>{l.beneficiaire}</td><td className="text-end">{tnd(l.montant)}</td></>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pg} />
          </>
        )}
      </div>
      <style>{stylesModal}</style>
    </div>
  );
};

// ============================================================
// Règle de répartition des charges communes (historique par mois)
// ============================================================
const ReglageCommunes = ({ modifiable, onClose, onSaved }) => {
  const [info, setInfo] = useState(null);
  const [mode, setMode] = useState("aucune");
  const [pct, setPct] = useState(50);
  const [depuis, setDepuis] = useState(isoMonth());
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    apiClient.get("/statistiques/repartition-activites").then((x) => {
      const d = x.data.data;
      setInfo(d); setMode(d.mode); if (d.pctAtelier !== null) setPct(d.pctAtelier);
    }).catch((e) => setErr(errMsg(e)));
  }, []);
  const save = async () => {
    setErr(""); setSaving(true);
    try {
      await apiClient.put("/statistiques/repartition-activites", { mode, depuis, ...(mode === "fixe" ? { pctAtelier: Number(pct) } : {}) });
      onSaved?.();
    } catch (e) { setErr(errMsg(e)); } finally { setSaving(false); }
  };
  return (
    <div className="rf-back" onClick={onClose}>
      <div className="rf-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Charges communes">
        <div className="rf-head">
          <h3>Charges communes Atelier / Commerce</h3>
          <button type="button" onClick={onClose} aria-label="Fermer"><FaTimes /></button>
        </div>
        <p className="at-muted" style={{ fontSize: 12.5, margin: "0 0 10px" }}>
          Loyer, électricité, internet… : dépenses « Charges communes ». Elles ne sont jamais comptées deux fois.
          {!modifiable && " Seul l'administrateur peut changer la règle."}
        </p>
        {MODES.map(([k, titre, aide]) => (
          <label key={k} className={`rf-mode ${mode === k ? "on" : ""}`}>
            <input type="radio" name="mode-communes" checked={mode === k} onChange={() => setMode(k)} disabled={!modifiable} />
            <span><strong>{titre}</strong><small>{aide}</small></span>
          </label>
        ))}
        {mode === "fixe" && (
          <div className="rf-ligne">
            <span>Part de l'Atelier</span>
            <input type="number" min="0" max="100" step="1" value={pct} disabled={!modifiable} onChange={(e) => setPct(e.target.value)} /> %
            <span className="at-muted">· Commerce {Math.max(0, 100 - (Number(pct) || 0))} %</span>
          </div>
        )}
        {modifiable && (
          <div className="rf-ligne">
            <span>À partir du mois</span>
            <input type="month" value={depuis} onChange={(e) => setDepuis(e.target.value)} />
            <span className="at-muted">les mois d'avant gardent leur règle</span>
          </div>
        )}
        {(info?.historique || []).length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--gray-500)", textTransform: "uppercase" }}>Historique des règles</div>
            {info.historique.map((h) => (
              <div key={h.depuis} style={{ fontSize: 12.5, padding: "4px 0", borderBottom: "1px solid var(--gray-100)" }}>
                Depuis {h.depuis === "2000-01" ? "toujours" : `${h.depuis.slice(5, 7)}/${h.depuis.slice(0, 4)}`} : <strong>{libelleMode(h.mode)}</strong>
                {h.mode === "fixe" && ` (Atelier ${h.pctAtelier} %)`}
                {h.le && <span className="at-muted"> · réglé le {dateFr(h.le)}</span>}
              </div>
            ))}
          </div>
        )}
        {err && <Alert msg={err} />}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
          <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>{modifiable ? "Annuler" : "Fermer"}</button>
          {modifiable && (
            <button type="button" className="btn-modern btn-modern-primary" onClick={save} disabled={saving}>
              {saving ? "Enregistrement…" : "Enregistrer"}
            </button>
          )}
        </div>
      </div>
      <style>{stylesModal}</style>
    </div>
  );
};

const stylesModal = `
  .rf-back { position: fixed; inset: 0; background: rgba(0,0,0,.5); display: flex; align-items: center; justify-content: center; z-index: 1000; padding: 16px; }
  .rf-modal { background: var(--surface); border-radius: 12px; padding: 20px; width: 100%; max-width: 820px; max-height: 90vh; overflow-y: auto; }
  .rf-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
  .rf-head h3 { font-size: 16px; font-weight: 700; margin: 0; }
  .rf-head button { background: none; border: none; font-size: 18px; cursor: pointer; color: var(--gray-500); }
  .rf-mode { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border: 1px solid var(--gray-200); border-radius: 8px; margin-bottom: 8px; cursor: pointer; }
  .rf-mode.on { border-color: var(--primary); background: var(--primary-light); }
  .rf-mode span { display: flex; flex-direction: column; font-size: 13px; }
  .rf-mode small { color: var(--gray-500); font-size: 11.5px; }
  .rf-ligne { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; margin: 8px 0; }
  .rf-ligne input { width: 120px; padding: 6px 8px; border: 1px solid var(--gray-300); border-radius: 6px; background: var(--surface); color: inherit; }
  .rf-table { margin: 0; font-size: 13px; }
`;

export default ResultatFinancier;
