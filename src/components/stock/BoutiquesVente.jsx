import { useEffect, useState } from "react";
import { FaStore } from "react-icons/fa";
import apiClient from "../../api/client";
import { useAuth } from "../../context/AuthContext";

// ============================================================
// ✅ Boutiques où l'article est vendu (même référence = même article)
// Création : TOUTES les boutiques sont cochées par défaut, avec une quantité de départ pour chacune ;
//   à l'enregistrement, la fiche est copiée telle quelle (mêmes champs, même référence) dans chaque boutique cochée.
// Modification : toutes les boutiques sont cochées par défaut (sauf celles où l'article a été retiré de la vente) ;
//   à l'enregistrement, TOUT ce qui a été modifié (prix d'achat, prix, nom, TVA, classement…) est recopié
//   dans les boutiques cochées, SAUF la quantité. Décocher = plus vendu dans cette boutique (stock et historique gardés).
// Le parent garde la sélection (onChange) et appelle enregistrerBoutiquesVente() après l'enregistrement.
// ============================================================


const BoutiquesVente = ({ stockId = null, onChange, style }) => {
  const { orgBoutiques = [], activeBoutique } = useAuth();
  const [liste, setListe] = useState(null); // [{ boutique, nom, courante, present, vendu, quantite }]
  const [choix, setChoix] = useState(null); // Set des boutiques cochées
  const [quantites, setQuantites] = useState({}); // création : { boutiqueId: quantité de départ }
  const signaler = (c, q) => {
    if (stockId) { onChange?.({ boutiques: [...c], recopier: true }); return; } // ✅ recopie tout sauf la quantité
    onChange?.({ boutiques: [...c], quantites: Object.fromEntries([...c].map((b) => [b, Number(q[b]) || 0])) });
  };

  useEffect(() => {
    let actif = true;
    if (stockId) {
      apiClient.get(`/stock/${stockId}/boutiques`).then((r) => {
        if (!actif) return;
        const l = r.data.data?.boutiques || [];
        setListe(l);
        // ✅ cochées par défaut : toutes, sauf une boutique où l'article a été volontairement retiré de la vente
        const c = new Set(l.filter((x) => x.courante || x.vendu || !x.present).map((x) => x.boutique));
        setChoix(c);
        if (l.length > 1) onChange?.({ boutiques: [...c], recopier: true });
      }).catch(() => setListe([]));
    } else {
      const l = orgBoutiques.map((b) => ({ boutique: b._id, nom: b.nom, courante: b._id === activeBoutique, present: b._id === activeBoutique, vendu: b._id === activeBoutique }))
        .sort((a, b) => (b.courante - a.courante) || String(a.nom).localeCompare(String(b.nom), "fr"));
      setListe(l);
      const c = new Set(l.map((x) => x.boutique)); // ✅ toutes cochées par défaut
      setChoix(c); setQuantites({});
      if (l.length > 1) onChange?.({ boutiques: [...c], quantites: {} });
    }
    return () => { actif = false; };
  }, [stockId, orgBoutiques.map((b) => b._id).join(","), activeBoutique]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!liste || liste.length < 2 || !choix) return null;
  const basculer = (b) => {
    const c = new Set(choix);
    if (c.has(b)) c.delete(b); else c.add(b);
    setChoix(c);
    signaler(c, quantites);
  };
  const changerQuantite = (b, v) => {
    const q = { ...quantites, [b]: v === "" ? "" : Math.max(0, Math.floor(Number(v) || 0)) };
    setQuantites(q);
    signaler(choix, q);
  };
  return (
    <div style={{ border: "1px solid var(--gray-200, #e5e7eb)", borderRadius: 10, padding: "8px 12px", ...style }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}><FaStore /> Vendu dans les boutiques</div>
      <div className="d-flex flex-wrap gap-3">
        {liste.map((x) => (
          <label key={x.boutique} className="d-flex align-items-center gap-2" style={{ fontSize: 13, cursor: "pointer" }}>
            <input type="checkbox" checked={choix.has(x.boutique)} onChange={() => basculer(x.boutique)} />
            <span>
              <b>{x.nom}</b>{x.courante ? " (ici)" : ""}
              {!stockId && x.courante && <span className="at-muted"> · quantité du formulaire</span>}
              {stockId && x.present && <span className="at-muted"> · stock {x.quantite}{x.vendu ? "" : " · retiré de la vente"}</span>}
              {stockId && !x.present && <span className="at-muted"> · pas encore créé</span>}
            </span>
            {!stockId && !x.courante && choix.has(x.boutique) && (
              <input type="number" min="0" step="1" className="form-control form-control-sm" style={{ width: 80 }}
                placeholder="Qté" value={quantites[x.boutique] ?? ""} title={`Quantité de départ à ${x.nom}`}
                onChange={(e) => changerQuantite(x.boutique, e.target.value)} />
            )}
          </label>
        ))}
      </div>
      <div className="at-muted" style={{ fontSize: 11.5, marginTop: 4 }}>
        {stockId
          ? "Coché : vos modifications (prix d'achat, prix de vente, nom, TVA, classement…) y sont recopiées à l'enregistrement, sauf la quantité ; l'article y est créé (stock 0) s'il n'existe pas. Décoché : plus proposé à la vente là-bas ; son stock et son historique restent."
          : "Toutes les boutiques cochées recevront le même produit (mêmes informations, même référence) avec la quantité indiquée (vide = 0). Décochez celles où il n'est pas vendu."}
      </div>
    </div>
  );
};

export default BoutiquesVente;
