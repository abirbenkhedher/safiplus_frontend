import { useEffect, useState } from "react";
import { FaReceipt, FaPlus, FaBan, FaUndo } from "react-icons/fa";
import { getDepenses, constaterPerteDossier, annulerPerteDossier } from "../../api/depenses";
import { useAuth } from "../../context/AuthContext";
import { Card, Table, Alert } from "../atelier/ui";
import { tnd, errMsg } from "../../utils/atelier";
import { isStatutCloture } from "../../utils/statutReparation";
import { demander } from "../../utils/dialog";
import DepenseForm from "../../pages/Depenses/DepenseForm";

/**
 * ✅ Dépenses directes d'un dossier (main-d'œuvre externe, pièce achetée pour ce dossier…).
 * Elles sortent de la caisse à leur date ; dans le bénéfice, elles suivent le dossier.
 * Réparation abandonnée : le responsable constate la perte (comptée au mois du constat).
 */
const DepensesDossierCard = ({ reparation }) => {
  const { hasPermission, isAllBoutiques } = useAuth();
  const canView = hasPermission("depenses");
  const canPerte = hasPermission("operations_annuler");
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState(null);
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState(false);

  const load = () =>
    getDepenses({ reparation: reparation._id, limit: "all" })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => setMsg(errMsg(e)));
  useEffect(() => { if (canView && reparation?._id) load(); }, [reparation?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!canView) return null;
  const actives = rows.filter((d) => d.statut !== "annulee");
  const total = actives.reduce((s, d) => s + Number(d.montant || 0), 0);
  const engagees = actives.filter((d) => !d.perte?.date);
  const perdues = actives.filter((d) => d.perte?.date);
  const livre = isStatutCloture(reparation.status?.label);

  const constater = async () => {
    const motif = await demander({
      title: "Constater la perte",
      message: `Le client ne récupérera pas l'appareil : ${tnd(engagees.reduce((s, d) => s + Number(d.montant || 0), 0))} de dépenses engagées seront comptées comme perte dans le bénéfice de ce mois (net et net clôturé).`,
      label: "Motif", placeholder: "Ex. client injoignable depuis 3 mois", confirmText: "Constater la perte", variant: "danger",
    });
    if (!motif) return;
    try { const r = await constaterPerteDossier(reparation._id, motif); setInfo(r.data.message); load(); } catch (e) { setMsg(errMsg(e)); }
  };
  const annuler = async () => {
    const motif = await demander({
      title: "Annuler la perte",
      message: "Les dépenses suivront à nouveau le dossier (comptées à sa livraison).",
      label: "Motif", placeholder: "Ex. le client est revenu", confirmText: "Annuler la perte",
    });
    if (!motif) return;
    try { const r = await annulerPerteDossier(reparation._id, motif); setInfo(r.data.message); load(); } catch (e) { setMsg(errMsg(e)); }
  };

  return (
    <Card
      title="Dépenses directes du dossier"
      icon={<FaReceipt />}
      className="mb-3"
      actions={!isAllBoutiques && (
        <>
          {canPerte && !livre && engagees.length > 0 && (
            <button type="button" className="btn-modern btn-sm btn-modern-outline" style={{ color: "var(--danger)" }} onClick={constater}>
              <FaBan /> Constater la perte
            </button>
          )}
          {canPerte && perdues.length > 0 && (
            <button type="button" className="btn-modern btn-sm btn-modern-outline" onClick={annuler}>
              <FaUndo /> Annuler la perte
            </button>
          )}
          <button type="button" className="btn-modern btn-sm btn-modern-primary" onClick={() => setForm(true)}>
            <FaPlus /> Dépense directe
          </button>
        </>
      )}
    >
      <Alert msg={msg} onClose={() => setMsg(null)} />
      <Alert msg={info} type="success" onClose={() => setInfo(null)} />
      <p style={{ fontSize: 12, color: "var(--gray-500)", margin: "0 0 8px" }}>
        Payées par la caisse à leur date. Elles comptent dans le bénéfice avec ce dossier :
        à la livraison (net) et au paiement complet (net clôturé). Si l'appareil n'est jamais récupéré,
        un responsable peut constater la perte.
      </p>
      {rows.length > 0 ? (
        <>
          <Table
            tableId="depenses-dossier"
            choixColonnes={false}
            rows={rows}
            cols={[
              { label: "Date", render: (d) => new Date(d.dateDepense).toLocaleDateString("fr-FR") },
              { label: "N°", render: (d) => d.numero || "—" },
              { label: "Désignation", render: (d) => [d.designation, d.fournisseur].filter(Boolean).join(" · ") || "—" },
              {
                label: "Situation",
                render: (d) => d.statut === "annulee" ? "Annulée"
                  : d.perte?.date ? <span className="badge-modern badge-modern-danger" title={d.perte.motif}>Perte du {new Date(d.perte.date).toLocaleDateString("fr-FR")}</span>
                    : livre ? "Comptée avec le dossier" : <span className="badge-modern badge-modern-warning">Engagée (attend la livraison)</span>,
              },
              {
                label: "Montant", right: true,
                render: (d) => d.statut === "annulee"
                  ? <span style={{ textDecoration: "line-through", color: "var(--gray-400)" }}>{tnd(d.montant)}</span>
                  : tnd(d.montant),
              },
            ]}
          />
          <div style={{ textAlign: "right", fontWeight: 700, marginTop: 6 }}>
            Total : {tnd(total)} ({actives.length} dépense{actives.length > 1 ? "s" : ""})
          </div>
        </>
      ) : (
        <div style={{ fontSize: 13, color: "var(--gray-500)" }}>Aucune dépense rattachée à ce dossier.</div>
      )}
      {form && (
        <DepenseForm
          reparationInitiale={reparation}
          onClose={() => setForm(false)}
          onSaved={() => { setForm(false); load(); }}
        />
      )}
    </Card>
  );
};

export default DepensesDossierCard;
