import { useEffect, useMemo, useRef, useState } from "react";
import { Modal } from "react-bootstrap";
import { FaGift, FaExclamationTriangle } from "react-icons/fa";
import { getApercuPrimeBenefice, createPrimesBenefice } from "../../api/atelier";
import { Alert } from "./ui";
import { tnd, userName, errMsg, isoDay } from "../../utils/atelier";
import { calculerPrimes, toM } from "../../utils/primesBenefice";

// ============================================================
// ✅ Prime sur bénéfice : à n'importe quelle date, sur le bénéfice net RÉEL
//    d'une famille, de la vente occasion ou du total (primes déjà données déduites).
//    Les primes enregistrées réduisent ce bénéfice dans les statistiques.
// ============================================================
const MODES = [
  ["pct_chacun", "% pour chacun"],
  ["pct_partage", "% partagé"],
  ["fixe", "Montant fixe chacun"],
];
const jj = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "");
const debutMois = () => `${isoDay().slice(0, 8)}01`;
const newKey = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const PrimeBeneficeModal = ({ reparateurs = [], familles = [], onClose, onSaved }) => {
  const [source, setSource] = useState("occasion"); // "total" | "occasion" | "occasion:<id catégorie>" | id de famille
  const [catsOccasion, setCatsOccasion] = useState([]); // vente GSM occasion, vente PC occasion…
  const [du, setDu] = useState(debutMois());
  const [au, setAu] = useState(isoDay());
  const duManuel = useRef(false); // true dès que l'utilisateur change « Du » lui-même
  const [mode, setMode] = useState("pct_chacun");
  const [taux, setTaux] = useState("10");
  const [montant, setMontant] = useState("");
  const [choisis, setChoisis] = useState([]);
  const [ap, setAp] = useState(null);
  const [chargement, setChargement] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const cle = useRef(newKey());
  // La famille « Vente occasion » a sa propre source
  const famillesRep = familles.filter((f) => !/occasion/i.test(f.nom || ""));

  const catOccasion = source.startsWith("occasion:") ? source.slice(9) : null;
  const cible = source === "total" || source === "occasion" || catOccasion ? (catOccasion ? "occasion" : source) : "famille";
  const params = (extra = {}) => ({
    cible, famille: cible === "famille" ? source : undefined, categorie: catOccasion || undefined, ...extra,
  });

  // Source choisie : la période commence le lendemain de la dernière prime sur cette source
  useEffect(() => {
    let actif = true;
    getApercuPrimeBenefice(params())
      .then((r) => {
        if (!actif) return;
        const d = r.data.data || {};
        // ✅ Date « Du » choisie à la main : on la garde quand on change de source
        if (!duManuel.current) setDu(d.du_conseille && d.du_conseille <= isoDay() ? d.du_conseille : debutMois());
        if (Array.isArray(d.categories_occasion)) setCatsOccasion(d.categories_occasion);
      })
      .catch(() => {});
    return () => { actif = false; };
  }, [source]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bénéfice réel en direct
  const periodeOk = !!du && !!au && du <= au;
  useEffect(() => {
    if (!periodeOk) return undefined;
    let actif = true;
    const t = setTimeout(() => {
      setChargement(true);
      getApercuPrimeBenefice(params({ du, au }))
        .then((r) => { if (actif) { setAp(r.data.data); setErr(""); } })
        .catch((e) => { if (actif) { setAp(null); setErr(errMsg(e)); } })
        .finally(() => { if (actif) setChargement(false); });
    }, 250);
    return () => { actif = false; clearTimeout(t); };
  }, [source, du, au, periodeOk]); // eslint-disable-line react-hooks/exhaustive-deps

  const tous = reparateurs.length > 0 && choisis.length === reparateurs.length;
  const basculer = (id) => setChoisis((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const apercu = periodeOk ? ap : null;
  const benefice = Number(apercu?.benefice) || 0;
  const montants = useMemo(
    () => calculerPrimes({ mode, taux, montant, benefice, nb: choisis.length }),
    [mode, taux, montant, benefice, choisis.length]
  );
  const totalM = montants.reduce((t, m) => t + m, 0);
  const resteM = toM(benefice) - totalM;
  const nomSource = apercu?.source?.nom || (catOccasion ? catsOccasion.find((c) => c._id === catOccasion)?.nom || "" : cible === "occasion" ? "Vente occasion" : cible === "total" ? "Bénéfice total" : familles.find((f) => f._id === source)?.nom || "");
  const nomDe = (id) => userName(reparateurs.find((u) => u._id === id));

  const sansBenefice = apercu && benefice <= 0;
  const valeurOk = mode === "fixe" ? toM(montant) > 0 : Number(taux) > 0 && Number(taux) <= 100;
  const peutEnregistrer = apercu && !sansBenefice && choisis.length > 0 && valeurOk && !busy && !chargement;
  const depasse = apercu && !sansBenefice && resteM < 0;

  const exemple = () => {
    if (!apercu || sansBenefice || !choisis.length || !valeurOk) return null;
    const qui = choisis.length === 1 ? nomDe(choisis[0]) : tous ? `tous (${choisis.length})` : choisis.map(nomDe).join(", ");
    const quoi = mode === "fixe"
      ? `${tnd(montants[0] / 1000)} pour ${choisis.length > 1 ? "chacun de " : ""}${qui}`
      : mode === "pct_chacun"
        ? `${taux} % pour ${choisis.length > 1 ? "chacun de " : ""}${qui} = ${tnd(montants[0] / 1000)}${choisis.length > 1 ? " chacun" : ""}`
        : `${taux} % partagé entre ${qui} = ${tnd(totalM / 1000)} (≈ ${tnd(montants[0] / 1000)} chacun)`;
    return quoi;
  };

  const enregistrer = async () => {
    if (!peutEnregistrer) return;
    setBusy(true);
    try {
      const r = await createPrimesBenefice({
        ...params({ du, au }), mode,
        taux: mode === "fixe" ? undefined : Number(taux),
        montant: mode === "fixe" ? Number(montant) : undefined,
        beneficiaires: choisis,
      }, cle.current);
      onSaved?.(r.data.data);
    } catch (e) {
      setErr(errMsg(e));
      cle.current = newKey();
    } finally { setBusy(false); }
  };

  const ligne = (label, v, fort) => (
    <div className="d-flex justify-content-between" style={{ fontSize: 13 }}>
      <span className="at-muted">{label}</span>
      <span style={fort ? { fontWeight: 700 } : undefined}>{v}</span>
    </div>
  );

  return (
    <Modal show onHide={onClose} centered size="lg" scrollable dialogClassName="atelier-modal">
      <Modal.Header closeButton>
        <Modal.Title><FaGift /> Prime sur bénéfice</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Alert msg={err} onClose={() => setErr("")} />
        <div className="row g-2 mb-3">
          <div className="col-12 col-md-6">
            <label className="form-label">Bénéfice de</label>
            <select className="form-control-modern" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="total">Bénéfice total (atelier + occasion)</option>
              <option value="occasion">Vente occasion (toute)</option>
              {catsOccasion.map((c) => <option key={c._id} value={`occasion:${c._id}`}>{c.nom}</option>)}
              {famillesRep.length > 0 && (
                <optgroup label="Famille">
                  {famillesRep.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
                </optgroup>
              )}
            </select>
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label">Du</label>
            <input type="date" className="form-control-modern" value={du} max={au} onChange={(e) => { duManuel.current = true; setDu(e.target.value); }} />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label">Au</label>
            <input type="date" className="form-control-modern" value={au} min={du} onChange={(e) => setAu(e.target.value)} />
          </div>
          {apercu?.derniere_fin && (
            <div className="col-12 at-hint" style={{ fontStyle: "normal" }}>
              Dernière prime sur cette source : période jusqu'au {jj(apercu.derniere_fin)}.
            </div>
          )}
        </div>

        {/* Bénéfice réel */}
        <div className="card-modern p-3 mb-3 pb-benef" style={{ borderLeft: `4px solid ${sansBenefice ? "var(--danger)" : "var(--success)"}` }}>
          {!apercu ? (
            <div className="at-muted">{chargement ? "Calcul du bénéfice…" : du > au ? "La date « du » doit précéder « au »." : "—"}</div>
          ) : (
            <>
              <div style={{ fontSize: 15, marginBottom: 6 }}>
                Bénéfice final {cible === "occasion" ? "(appareils vendus)" : "clôturé"} <strong>{nomSource}</strong> du {jj(du)} au {jj(au)} :{" "}
                <strong style={{ color: sansBenefice ? "var(--danger)" : "var(--success)", fontSize: 18 }}>{tnd(benefice)}</strong>
                {chargement && <span className="at-muted ms-2" style={{ fontSize: 12 }}>mise à jour…</span>}
              </div>
              {ligne(cible === "occasion" ? "Appareils vendus" : cible === "total" ? "Réparations clôturées + appareils vendus" : "Réparations clôturées", apercu.nb)}
              {ligne("Chiffre d'affaires", tnd(apercu.ca))}
              <div className="at-hint" style={{ fontStyle: "normal" }}>Réparations sorties réparées et payées dans la période ; occasion : appareils remis au client.</div>
              {ligne("Marge directe", tnd(apercu.marge_directe))}
              {ligne("Dépenses", `− ${tnd(apercu.depenses)}`)}
              {Number(apercu.primes_deja) > 0 && ligne("Commissions et primes déjà données", `− ${tnd(apercu.primes_deja)}`)}
              {sansBenefice && (
                <div className="mt-2" style={{ color: "var(--danger)", fontWeight: 600 }}>
                  Pas de bénéfice sur cette période : impossible de donner une prime sur ce bénéfice.
                </div>
              )}
            </>
          )}
        </div>

        {/* Bénéficiaires */}
        <label className="form-label d-flex justify-content-between align-items-center">
          <span>Bénéficiaires</span>
          <label className="pb-tous" style={{ fontWeight: 600, cursor: "pointer", margin: 0 }}>
            <input type="checkbox" className="me-1" checked={tous} onChange={() => setChoisis(tous ? [] : reparateurs.map((u) => u._id))} />
            Tous
          </label>
        </label>
        <div className="d-flex flex-wrap gap-2 mb-3">
          {reparateurs.map((u) => (
            <label key={u._id} className={`pb-dest btn-modern btn-sm ${choisis.includes(u._id) ? "btn-modern-primary" : "btn-modern-outline"}`} style={{ cursor: "pointer" }}>
              <input type="checkbox" className="me-1" checked={choisis.includes(u._id)} onChange={() => basculer(u._id)} />
              {userName(u)}
            </label>
          ))}
          {reparateurs.length === 0 && <span className="at-muted">Aucun employé</span>}
        </div>

        {/* Mode et valeur */}
        <div className="row g-2 mb-3 align-items-end">
          <div className="col-12 col-md-7">
            <label className="form-label">Calcul</label>
            <div className="d-flex flex-wrap gap-2 pb-modes">
              {MODES.map(([k, l]) => (
                <button key={k} type="button" className={`btn-modern btn-sm ${mode === k ? "btn-modern-primary" : "btn-modern-outline"}`} onClick={() => setMode(k)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="col-12 col-md-5">
            {mode === "fixe" ? (
              <>
                <label className="form-label">Montant pour chacun (TND)</label>
                <input type="number" min="0" step="0.001" className="form-control-modern" value={montant} onChange={(e) => setMontant(e.target.value)} />
              </>
            ) : (
              <>
                <label className="form-label">Pourcentage du bénéfice (%)</label>
                <input type="number" min="0" max="100" step="0.01" className="form-control-modern" value={taux} onChange={(e) => setTaux(e.target.value)} />
              </>
            )}
          </div>
        </div>

        {/* Résultat en direct */}
        {exemple() && (
          <div className="card-modern p-3 pb-resultat" style={{ background: "var(--bg-secondary, #f8fafc)" }}>
            <div style={{ fontSize: 14, marginBottom: 6 }}>
              {nomSource} : {tnd(benefice)} ➜ <strong>{exemple()}</strong>
            </div>
            {choisis.length > 1 && (
              <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: 13 }}>
                {choisis.map((id, i) => <span key={id}>{nomDe(id)} : <strong>{tnd(montants[i] / 1000)}</strong></span>)}
              </div>
            )}
            {ligne("Total des primes", tnd(totalM / 1000), true)}
            {ligne("Bénéfice restant", <span style={{ color: resteM < 0 ? "var(--danger)" : undefined }}>{tnd(resteM / 1000)}</span>, true)}
            {depasse && (
              <div className="mt-2 pb-alerte" style={{ color: "var(--warning, #b45309)", fontSize: 13 }}>
                <FaExclamationTriangle /> Les primes dépassent le bénéfice : le bénéfice deviendra négatif.
              </div>
            )}
          </div>
        )}
        <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
          Une prime par personne, datée d'aujourd'hui et validée. Elle est déduite de ce bénéfice dans les statistiques ; l'annuler (contre-écriture) le rétablit.
        </div>
      </Modal.Body>
      <Modal.Footer>
        <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
        <button type="button" className="btn-modern btn-modern-primary" disabled={!peutEnregistrer} onClick={enregistrer}>
          <FaGift /> {busy ? "Enregistrement…" : choisis.length > 1 ? `Donner ${choisis.length} primes` : "Donner la prime"}
        </button>
      </Modal.Footer>
    </Modal>
  );
};

export default PrimeBeneficeModal;
