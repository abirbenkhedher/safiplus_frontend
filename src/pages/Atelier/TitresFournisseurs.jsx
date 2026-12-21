import { useEffect, useState } from "react";
import { getTitresFournisseurs } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { Alert, Table, Kpi } from "../../components/atelier/ui";
import ActionsTitreFournisseur from "../../components/commercial/ActionsTitreFournisseur";
import { tnd, dateFr, errMsg } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";

// ============================================================
// ✅ Cahier V1.9 §13 — Traites et chèques émis aux fournisseurs (portefeuille)
//   N°, fournisseur, banque, compte, émission, remise, échéance, montant, factures, débit,
//   statut (émis, remis, à échéance, échu non débité, débité, rejeté, annulé, remplacé).
// ============================================================
const STATUTS = [["attente", "Pas encore débités"], ["", "Tous"], ["emis", "Émis (pas encore remis)"], ["remis", "Remis au fournisseur"], ["a_echeance", "À échéance"], ["echu", "Échus non débités"], ["debite", "Débités"], ["rejete", "Rejetés"], ["remplace", "Remplacés"], ["annule", "Annulés"]];
const TON = { emis: "warning", remis: "primary", a_echeance: "warning", echu: "danger", debite: "success", rejete: "danger", remplace: "gray", annule: "gray" };
const VIDE = { statut: "attente", mode: "", banque: "", compteBancaire: "", echeanceDu: "", echeanceAu: "" };

const TitresFournisseurs = () => {
  const { hasAnyPermission } = useAuth();
  const canPay = hasAnyPermission(["achats", "depenses"]);
  const [f, setF] = useFiltreMemoire("achats:titres-fournisseurs", VIDE);
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState(null);
  const [version, setVersion] = useState(0);
  const maj = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const cle = JSON.stringify(Object.fromEntries(Object.entries(f).filter(([, v]) => v)));

  useEffect(() => {
    let actif = true;
    getTitresFournisseurs(JSON.parse(cle)).then((r) => { if (actif) setData(r.data.data); }).catch((e) => { if (actif) setMsg({ text: errMsg(e) }); });
    return () => { actif = false; };
  }, [cle, version]);

  const t = data?.totaux;
  return (
    <>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />
      <div className="d-flex flex-wrap gap-2 align-items-end mb-2">
        <select className="form-control-modern" style={{ maxWidth: 220 }} value={f.statut} onChange={(e) => maj("statut", e.target.value)} aria-label="Statut">{STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="form-control-modern" style={{ maxWidth: 160 }} value={f.mode} onChange={(e) => maj("mode", e.target.value)} aria-label="Type"><option value="">Traites et chèques</option><option value="TRAITE">Traites</option><option value="CHEQUE">Chèques</option></select>
        <input className="form-control-modern" style={{ maxWidth: 140 }} placeholder="Banque" value={f.banque} onChange={(e) => maj("banque", e.target.value)} />
        <input className="form-control-modern" style={{ maxWidth: 150 }} placeholder="Compte bancaire" value={f.compteBancaire} onChange={(e) => maj("compteBancaire", e.target.value)} />
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>Échéance du</label><input type="date" className="form-control-modern" value={f.echeanceDu} onChange={(e) => maj("echeanceDu", e.target.value)} /></div>
        <div><label className="form-label" style={{ fontSize: 12, marginBottom: 2 }}>au</label><input type="date" className="form-control-modern" value={f.echeanceAu} onChange={(e) => maj("echeanceAu", e.target.value)} /></div>
      </div>
      {t && (
        <div className="row g-3 mb-3">
          <div className="col-6 col-lg-3"><Kpi tone="primary" label="À débiter" value={tnd(t.attente)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="danger" label="Échus non débités" value={tnd(t.echu)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="success" label="Débités" value={tnd(t.debite)} /></div>
          <div className="col-6 col-lg-3"><Kpi tone="danger" label="Rejetés" value={tnd(t.rejete)} /></div>
        </div>
      )}
      <div className="at-hint mb-2">Les frais bancaires se saisissent à part, dans les dépenses.</div>
      <Table tableId="achats-titres-fournisseurs" rows={data?.lignes || []} empty="Aucune traite ni chèque pour ces filtres" cols={[
        { label: "Titre", render: (r) => <span><b>{r.mode === "TRAITE" ? "Traite" : "Chèque"}</b> n° {r.reference || "—"}<div className="text-muted small">{r.numero}</div></span> },
        { label: "Fournisseur", render: (r) => r.fournisseurRef?.nom || "—" },
        { label: "Banque", render: (r) => r.banque || "—" },
        { label: "Compte", render: (r) => r.compteBancaire || "—" },
        { label: "Émission", render: (r) => dateFr(r.dateEmission || r.date) },
        { label: "Remise", render: (r) => (r.dateRemise ? dateFr(r.dateRemise) : "—") },
        { label: "Échéance", render: (r) => <b>{r.dateEcheance ? dateFr(r.dateEcheance) : "—"}</b> },
        { label: "Montant", right: true, render: (r) => <b>{tnd(r.montant)}</b> },
        { label: "Factures", render: (r) => (r.affectations || []).map((a) => a.depense?.numero).filter(Boolean).join(", ") || (r.avance ? "Avance" : "—") },
        { label: "Boutique", render: (r) => r.boutiqueNom },
        { label: "Débité le", render: (r) => (r.dateDebit ? dateFr(r.dateDebit) : "—") },
        { label: "Statut", render: (r) => <span className={`badge-modern badge-modern-${TON[r.statutTitre] || "gray"}`} title={r.motifRejet || r.motifAnnulation || ""}>{r.libelleStatut}</span> },
        { label: "Observation", render: (r) => <span className="small">{[r.motifRejet, r.remplacePar ? `remplacé par ${r.remplacePar.reference || r.remplacePar.numero}` : "", r.remplaceTitre ? `remplace ${r.remplaceTitre.reference || r.remplaceTitre.numero}` : "", r.observation].filter(Boolean).join(" · ") || "—"}</span> },
        canPay && { label: "", render: (r) => <ActionsTitreFournisseur titre={r} onDone={(x) => { setMsg({ type: "success", text: x }); setVersion((v) => v + 1); }} onError={(x) => setMsg({ text: x })} /> },
      ]} />
    </>
  );
};

export default TitresFournisseurs;
