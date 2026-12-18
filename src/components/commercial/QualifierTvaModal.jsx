import { useState } from "react";
import { FormModal, Alert } from "../atelier/ui";
import { updateStock } from "../../api/stock";
import { errMsg } from "../../utils/atelier";

// ============================================================
// ✅ §2.8 Entreprise assujettie : le document contient des articles dont la TVA est
//    « non renseignée » (catégorie sans taux). Pour chacun : un taux, « 0 % voulu » ou
//    « exonéré » — enregistré sur l'article, puis le document est revalidé.
//    onDone(tauxParArticle) : { [stockId]: taux } pour mettre à jour les lignes.
// ============================================================
const CHOIX = [["19", "19 %"], ["13", "13 %"], ["7", "7 %"], ["zero", "0 % voulu"], ["exonere", "Exonéré"]];

const QualifierTvaModal = ({ articles = [], onClose, onDone }) => {
  const [choix, setChoix] = useState(() => Object.fromEntries(articles.map((a) => [a._id, "19"])));
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  const valider = async () => {
    setBusy(true);
    try {
      const taux = {};
      for (const a of articles) {
        const c = choix[a._id];
        const body = c === "exonere" ? { tvaSource: "exonere" } : { tvaSource: "article", tauxTVA: c === "zero" ? 0 : Number(c) };
        await updateStock(a._id, body);
        taux[a._id] = c === "exonere" || c === "zero" ? 0 : Number(c);
      }
      onDone?.(taux);
    } catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  };

  return (
    <FormModal show title="TVA à préciser avant de valider" submitLabel="Enregistrer et valider" busy={busy} onClose={onClose} onSubmit={valider}>
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        Votre entreprise est assujettie à la TVA : ces articles n'ont pas de taux (leur catégorie n'en a pas). Choisissez-le ; il est enregistré sur l'article
        pour les prochaines ventes. Pour ne plus avoir à le faire, renseignez le taux de leur catégorie (Catalogue).
      </div>
      <table className="table table-sm">
        <tbody>
          {articles.map((a) => (
            <tr key={a._id}>
              <td>{a.designation}{a.reference && <div className="at-muted" style={{ fontSize: 11.5, fontFamily: "monospace" }}>{a.reference}</div>}</td>
              <td style={{ width: 170 }}>
                <select className="form-control-modern" value={choix[a._id]} onChange={(e) => setChoix({ ...choix, [a._id]: e.target.value })}>
                  {CHOIX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </FormModal>
  );
};

export default QualifierTvaModal;
