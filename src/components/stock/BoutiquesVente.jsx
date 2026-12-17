import { useEffect, useState } from "react";
import { FaStore } from "react-icons/fa";
import apiClient from "../../api/client";
import { useAuth } from "../../context/AuthContext";

// ============================================================
// ✅ Boutiques où l'article est vendu (même référence = même article)
// Création : la boutique actuelle est cochée ; cocher une autre boutique y crée la fiche (stock 0).
// Modification : décocher = plus vendu dans cette boutique (stock et historique gardés).
// Le parent garde la sélection (onChange) et appelle enregistrerBoutiquesVente() après l'enregistrement.
// ============================================================


const BoutiquesVente = ({ stockId = null, onChange, style }) => {
  const { orgBoutiques = [], activeBoutique } = useAuth();
  const [liste, setListe] = useState(null); // [{ boutique, nom, courante, present, vendu, quantite }]
  const [choix, setChoix] = useState(null); // Set des boutiques cochées
  const [initial, setInitial] = useState("");

  useEffect(() => {
    let actif = true;
    if (stockId) {
      apiClient.get(`/stock/${stockId}/boutiques`).then((r) => {
        if (!actif) return;
        const l = r.data.data?.boutiques || [];
        setListe(l);
        const c = new Set(l.filter((x) => x.vendu).map((x) => x.boutique));
        setChoix(c); setInitial([...c].sort().join(","));
      }).catch(() => setListe([]));
    } else {
      const l = orgBoutiques.map((b) => ({ boutique: b._id, nom: b.nom, courante: b._id === activeBoutique, present: b._id === activeBoutique, vendu: b._id === activeBoutique }))
        .sort((a, b) => (b.courante - a.courante) || String(a.nom).localeCompare(String(b.nom), "fr"));
      setListe(l);
      const c = new Set(activeBoutique ? [activeBoutique] : []);
      setChoix(c); setInitial([...c].sort().join(","));
    }
    return () => { actif = false; };
  }, [stockId, orgBoutiques.map((b) => b._id).join(","), activeBoutique]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!liste || liste.length < 2 || !choix) return null;
  const basculer = (b) => {
    const c = new Set(choix);
    if (c.has(b)) c.delete(b); else c.add(b);
    setChoix(c);
    const cle = [...c].sort().join(",");
    onChange?.(cle === initial ? null : [...c]); // null = rien à changer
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
              {stockId && x.present && <span className="at-muted"> · stock {x.quantite}</span>}
              {stockId && !x.present && <span className="at-muted"> · pas encore créé</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="at-muted" style={{ fontSize: 11.5, marginTop: 4 }}>
        Coché : l'article y est vendu (créé avec la même référence, stock 0, s'il n'existe pas). Décoché : plus proposé à la vente là-bas ; son stock et son historique restent.
      </div>
    </div>
  );
};

export default BoutiquesVente;
