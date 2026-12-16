import { useCallback, useEffect, useState } from "react";
import { FaExclamationTriangle, FaTruck, FaRedo, FaMoneyBillWave, FaCheck, FaTrashAlt, FaPlus, FaBoxOpen, FaHourglassHalf } from "react-icons/fa";
import { getDefectueux, getDefectueuxResume, declarerDefectueux, actionDefectueux } from "../../api/stock";
import { getFournisseurs } from "../../api/atelier";
import { useAuth } from "../../context/AuthContext";
import { useArticles } from "../../hooks/useAtelierRefs";
import { ArticleSelect } from "../../components/atelier/pickers";
import { Page, PageHeader, Alert, Table, Kpi, FormModal, Field, IconBtn } from "../../components/atelier/ui";
import { tnd, errMsg, dateFr } from "../../utils/atelier";
import { useFiltreMemoire } from "../../utils/filtresMemoire";

// ============================================================
// ✅ STOCK « DÉFECTUEUX » : articles rendus défectueux par les clients (retour, échange)
// ou retirés du stock. Jamais vendables ; ils gardent leur valeur jusqu'à la décision :
// envoi au fournisseur (garantie) → remplacé / remboursé, ou remis en vente, ou perte.
// ============================================================
const STATUTS = {
  EN_ATTENTE: ["En attente", "#b45309", "#fef3c7"],
  CHEZ_FOURNISSEUR: ["Chez le fournisseur", "#1d4ed8", "#dbeafe"],
  REMPLACE: ["Remplacé (garantie)", "#047857", "#d1fae5"],
  REMBOURSE: ["Remboursé", "#047857", "#d1fae5"],
  REMIS_EN_VENTE: ["Remis en vente", "#047857", "#d1fae5"],
  PERTE: ["Perte", "#b91c1c", "#fee2e2"],
};
const ORIGINES = { RETOUR_CLIENT: "Retour client", ECHANGE: "Échange", STOCK: "Retiré du stock" };
const EN_COURS = ["EN_ATTENTE", "CHEZ_FOURNISSEUR"];
const ACTIONS = {
  envoyer: { label: "Envoyer au fournisseur", icon: <FaTruck />, aide: "L'article part chez le fournisseur sous garantie. Il reste compté (pas de perte) jusqu'à sa réponse." },
  remplacer: { label: "Remplacé par le fournisseur", icon: <FaRedo />, aide: "Le fournisseur a donné un article neuf : il revient dans le stock vendable, sans perte." },
  rembourser: { label: "Remboursé par le fournisseur", icon: <FaMoneyBillWave />, aide: "Le fournisseur a rendu l'argent. Ce qui n'est pas remboursé du coût compte en perte." },
  remettre: { label: "Remettre en vente", icon: <FaCheck />, aide: "Finalement bon (ou réparé) : il revient dans le stock vendable, sans perte." },
  perte: { label: "Passer en perte", icon: <FaTrashAlt />, aide: "Refusé par le fournisseur ou jeté : son coût compte en perte dans le résultat (aujourd'hui)." },
};
const ttcDe = (ht, tva) => Number(ht || 0) * (1 + (Number(tva ?? 19) || 0) / 100);
const debutMois = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`; };
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

const Badge = ({ statut }) => {
  const [lb, c, bg] = STATUTS[statut] || [statut, "#334155", "#e2e8f0"];
  return <span style={{ padding: "2px 8px", borderRadius: 10, fontSize: 12, fontWeight: 700, color: c, background: bg, whiteSpace: "nowrap" }}>{lb}</span>;
};

const ActionModal = ({ rec, action, onClose, onDone }) => {
  const a = ACTIONS[action];
  const [quantite, setQuantite] = useState(String(rec.quantite));
  const [fournisseurs, setFournisseurs] = useState([]);
  const [fournisseur, setFournisseur] = useState(rec.fournisseur || "");
  const [fournisseurNom, setFournisseurNom] = useState(rec.fournisseurNom || "");
  const [montant, setMontant] = useState("");
  const [mode, setMode] = useState("AUTRE");
  const [observation, setObservation] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  useEffect(() => {
    if (action !== "envoyer") return;
    getFournisseurs().then((r) => setFournisseurs(r.data.data || [])).catch(() => setFournisseurs([]));
  }, [action]);
  const q = Number(quantite) || 0;
  const cout = Number(rec.coutUnitaire || 0) * q;
  const tva = rec.stock?.tauxTVA;
  const valider = async () => {
    setBusy(true); setErr(null);
    try {
      const body = { quantite: q, observation };
      if (action === "envoyer") Object.assign(body, { fournisseur: fournisseur || undefined, fournisseurNom });
      if (action === "rembourser") Object.assign(body, { montant: Number(montant) || 0, mode });
      await actionDefectueux(rec._id, action, body);
      onDone(`${a.label} : ${rec.designation} ×${q}`);
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };
  const remboursementHT = (Number(montant) || 0) / (1 + (Number(tva ?? 19) || 0) / 100);
  return (
    <FormModal show title={`${a.label} — ${rec.designation}`} onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Valider">
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>{a.icon} {a.aide}</div>
      <div className="row g-3">
        {rec.quantite > 1 && (
          <Field label={`Quantité (sur ${rec.quantite})`} col="col-6 col-md-4" hint="Le reste garde son état actuel">
            <input type="number" min="1" max={rec.quantite} step="1" className="form-control-modern" value={quantite} onChange={(e) => setQuantite(e.target.value)} />
          </Field>
        )}
        <Field label="Valeur (coût)" col="col-6 col-md-4">
          <div style={{ paddingTop: 6 }}><b>{tnd(ttcDe(cout, tva))} TTC</b> <span className="at-muted" style={{ fontSize: 12 }}>· {tnd(cout)} HT</span></div>
        </Field>
        {action === "envoyer" && (
          <>
            {fournisseurs.length > 0 && <Field label="Fournisseur" col="col-12 col-md-6">
              <select className="form-control-modern" value={fournisseur} onChange={(e) => { setFournisseur(e.target.value); const f = fournisseurs.find((x) => x._id === e.target.value); if (f) setFournisseurNom(f.nom); }}>
                <option value="">— Choisir —</option>
                {fournisseurs.map((f) => <option key={f._id} value={f._id}>{f.nom}</option>)}
              </select>
            </Field>}
            {!fournisseur && (
              <Field label={fournisseurs.length ? "ou nom du fournisseur" : "Nom du fournisseur"} col="col-12 col-md-6">
                <input className="form-control-modern" value={fournisseurNom} onChange={(e) => setFournisseurNom(e.target.value)} />
              </Field>
            )}
          </>
        )}
        {action === "rembourser" && (
          <>
            <Field label="Montant remboursé TTC" col="col-6 col-md-4" hint={montant !== "" ? `Perte : ${tnd(Math.max(0, cout - remboursementHT))} HT` : "Pour toute la quantité"}>
              <input type="number" min="0" step="0.001" className="form-control-modern" style={{ fontWeight: 700 }} value={montant} onChange={(e) => setMontant(e.target.value)} />
            </Field>
            <Field label="Reçu en" col="col-6 col-md-4">
              <select className="form-control-modern" value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="AUTRE">Virement / déduit d'une facture / autre</option>
                <option value="ESPECES">Espèces (entrée dans la caisse)</option>
              </select>
            </Field>
          </>
        )}
        <Field label="Observation (facultatif)" col="col-12">
          <input className="form-control-modern" value={observation} onChange={(e) => setObservation(e.target.value)} />
        </Field>
      </div>
    </FormModal>
  );
};

const DeclarerModal = ({ onClose, onDone }) => {
  const articles = useArticles(undefined, 0).filter((a) => a.usage !== "occasion" && a.quantite > 0);
  const [stock, setStock] = useState("");
  const [quantite, setQuantite] = useState("1");
  const [panne, setPanne] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const art = articles.find((a) => a._id === stock);
  const valider = async () => {
    if (!stock) { setErr("Choisissez l'article (nom, ou code écrit / scanné)"); return; }
    setBusy(true); setErr(null);
    try {
      await declarerDefectueux({ stock, quantite: Number(quantite), panne });
      onDone(`Mis en défectueux : ${art ? art.designation || "" : ""} ×${quantite}`);
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };
  return (
    <FormModal show title="Article défectueux trouvé dans le stock" onClose={onClose} onSubmit={valider} busy={busy} submitLabel="Retirer du stock vendable">
      <Alert msg={err} onClose={() => setErr(null)} />
      <div className="at-hint mb-3" style={{ fontStyle: "normal" }}>
        Pour un défaut constaté au magasin (pas un retour client : celui-ci se fait depuis la vente comptoir, « Retour client » ou « Échange »).
        L'article sort du stock vendable et attend ici la décision (fournisseur, remise en vente, perte).
      </div>
      <div className="row g-3">
        <Field label="Article" col="col-12"><ArticleSelect articles={articles} value={stock} onChange={setStock} /></Field>
        <Field label={`Quantité${art ? ` (en stock : ${art.quantite})` : ""}`} col="col-6 col-md-4">
          <input type="number" min="1" step="1" className="form-control-modern" value={quantite} onChange={(e) => setQuantite(e.target.value)} />
        </Field>
        <Field label="Défaut constaté" col="col-12 col-md-8">
          <input className="form-control-modern" placeholder="Ne charge pas, écran rayé…" value={panne} onChange={(e) => setPanne(e.target.value)} />
        </Field>
      </div>
    </FormModal>
  );
};

const Defectueux = () => {
  const { hasPermission } = useAuth();
  const peutAgir = hasPermission("stock");
  const [statut, setStatut] = useFiltreMemoire("defectueux:statut", "en_cours");
  const [search, setSearch] = useFiltreMemoire("defectueux:search", "");
  const [from, setFrom] = useFiltreMemoire("defectueux:from", debutMois);
  const [to, setTo] = useFiltreMemoire("defectueux:to", aujourdhui);
  const [rows, setRows] = useState([]);
  const [resume, setResume] = useState(null);
  const [msg, setMsg] = useState(null);
  const [action, setAction] = useState(null); // { rec, action }
  const [declarer, setDeclarer] = useState(false);

  const charger = useCallback(() => {
    getDefectueux({ statut, search: search.trim() || undefined }).then((r) => setRows(r.data.data || [])).catch((e) => setMsg({ text: errMsg(e) }));
    getDefectueuxResume({ from, to }).then((r) => setResume(r.data.data)).catch(() => setResume(null));
  }, [statut, search, from, to]);
  useEffect(() => {
    const t = setTimeout(charger, 250);
    return () => clearTimeout(t);
  }, [charger]);

  const fini = (texte) => { setAction(null); setDeclarer(false); setMsg({ type: "success", text: texte }); charger(); };
  const valeur = (r) => Number(r.coutUnitaire || 0) * Number(r.quantite || 0);

  return (
    <Page>
      <PageHeader icon={<FaExclamationTriangle />} title="Articles défectueux"
        subtitle="Rendus défectueux par les clients ou retirés du stock : jamais vendables, en attente de la garantie fournisseur">
        {peutAgir && <button type="button" className="btn-modern btn-modern-outline" onClick={() => setDeclarer(true)}><FaPlus /> Défaut trouvé dans le stock</button>}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type || "danger"} onClose={() => setMsg(null)} />

      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3"><Kpi icon={<FaHourglassHalf />} tone="warning" label="En attente au magasin" value={resume ? `${resume.en_attente.quantite}` : "—"} hint={resume ? <>valeur <b>{tnd(resume.en_attente.valeur_ttc)} TTC</b> · {tnd(resume.en_attente.valeur)} HT</> : undefined} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaTruck />} tone="info" label="Chez le fournisseur" value={resume ? `${resume.chez_fournisseur.quantite}` : "—"} hint={resume ? <>valeur <b>{tnd(resume.chez_fournisseur.valeur_ttc)} TTC</b> · {tnd(resume.chez_fournisseur.valeur)} HT</> : undefined} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaTrashAlt />} tone="danger" label="Pertes de la période" value={resume ? tnd(resume.pertes.montant) : "—"} hint={resume ? `${resume.pertes.quantite} article(s) · au coût HT, comptées dans le résultat` : undefined} /></div>
        <div className="col-6 col-lg-3"><Kpi icon={<FaBoxOpen />} tone="primary" label="Défectueux reçus (période)" value={resume ? `${resume.recus_periode}` : "—"} hint={resume?.pertes?.rembourse ? `remboursé par les fournisseurs : ${tnd(resume.pertes.rembourse)} TTC` : undefined} /></div>
      </div>

      <div className="card-modern p-3 mb-3 d-flex flex-wrap gap-2 align-items-end">
        <label className="form-label mb-0">État
          <select className="form-control-modern" value={statut} onChange={(e) => setStatut(e.target.value)}>
            <option value="en_cours">À traiter (en attente + chez le fournisseur)</option>
            <option value="EN_ATTENTE">En attente au magasin</option>
            <option value="CHEZ_FOURNISSEUR">Chez le fournisseur</option>
            <option value="traites">Traités</option>
            <option value="PERTE">Pertes</option>
            <option value="">Tous</option>
          </select>
        </label>
        <label className="form-label mb-0" style={{ flex: "1 1 220px" }}>Recherche
          <input className="form-control-modern" placeholder="Article, référence, client, n° de ticket, fournisseur…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="form-label mb-0">Période du<input type="date" className="form-control-modern" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="form-label mb-0">au<input type="date" className="form-control-modern" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={() => { setStatut("en_cours"); setSearch(""); setFrom(debutMois()); setTo(aujourdhui()); }}>Effacer</button>
      </div>

      <Table
        tableId="defectueux"
        rows={rows}
        empty={statut === "en_cours" ? "Aucun article défectueux à traiter" : "Aucun article"}
        cols={[
          { label: "Article", fixe: true, render: (r) => (
            <div>
              <b>{r.designation}</b>{r.reference ? <span className="at-muted"> · {r.reference}</span> : null}
              {r.panne && <div style={{ fontSize: 12, color: "#b45309" }}>Défaut : {r.panne}</div>}
            </div>
          ) },
          { label: "Qté", right: true, render: (r) => <b>{r.quantite}</b> },
          { label: "Valeur (coût)", right: true, render: (r) => (
            <div style={{ lineHeight: 1.3 }}>
              <b>{tnd(ttcDe(valeur(r), r.stock?.tauxTVA))} TTC</b>
              <div className="at-muted" style={{ fontSize: 11.5 }}>{tnd(valeur(r))} HT</div>
            </div>
          ) },
          { label: "Origine", render: (r) => (
            <div style={{ fontSize: 13 }}>
              {ORIGINES[r.origine] || r.origine} · {dateFr(r.createdAt)}
              {(r.numeroDocument || r.venteOrigine) && <div className="at-muted" style={{ fontSize: 12 }}>{[r.numeroDocument, r.venteOrigine && `vente ${r.venteOrigine}`].filter(Boolean).join(" · ")}</div>}
              {r.clientNom && <div className="at-muted" style={{ fontSize: 12 }}>{r.clientNom}</div>}
            </div>
          ) },
          { label: "État", render: (r) => (
            <div>
              <Badge statut={r.statut} />
              {r.fournisseurNom && <div className="at-muted" style={{ fontSize: 12 }}>{r.fournisseurNom}{r.envoyeLe ? ` · envoyé le ${dateFr(r.envoyeLe)}` : ""}</div>}
              {r.resoluLe && <div className="at-muted" style={{ fontSize: 12 }}>le {dateFr(r.resoluLe)}{r.perte > 0 ? ` · perte ${tnd(r.perte)} HT` : ""}{r.montantRembourse > 0 ? ` · remboursé ${tnd(r.montantRembourse)}` : ""}</div>}
            </div>
          ) },
          peutAgir && { label: "Actions", id: "actions", render: (r) => (EN_COURS.includes(r.statut) ? (
            <div className="d-flex gap-1 flex-wrap">
              {Object.entries(ACTIONS).filter(([k]) => !(k === "envoyer" && r.statut === "CHEZ_FOURNISSEUR")).map(([k, a]) => (
                <IconBtn key={k} title={a.label} tone={k === "perte" ? "danger" : ""} onClick={() => setAction({ rec: r, action: k })}>{a.icon}</IconBtn>
              ))}
            </div>
          ) : null) },
        ]}
      />
      <div className="at-hint mt-2" style={{ fontStyle: "normal" }}>
        Boutons : <FaTruck /> envoyer au fournisseur · <FaRedo /> remplacé (revient en stock) · <FaMoneyBillWave /> remboursé · <FaCheck /> remettre en vente · <FaTrashAlt /> perte.
        Tant qu'un article attend (au magasin ou chez le fournisseur), il n'est pas compté en perte.
      </div>

      {action && <ActionModal rec={action.rec} action={action.action} onClose={() => setAction(null)} onDone={fini} />}
      {declarer && <DeclarerModal onClose={() => setDeclarer(false)} onDone={fini} />}
    </Page>
  );
};

export default Defectueux;
