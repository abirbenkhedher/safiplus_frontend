import { useEffect, useMemo, useState } from "react";
import { Modal } from "react-bootstrap";
import { Link } from "react-router-dom";
import { FaPlus, FaTrash, FaCheck, FaTimes, FaUser, FaMoneyBillWave } from "react-icons/fa";
import {
  getReferentielOccasion, ajouterEtatOccasion, createVenteOccasion, updateVenteOccasion, MODES_OCCASION, getAppareilsOccasion,
  encaisserVenteOccasion,
} from "../../api/ventesOccasion";
import { useReparationData } from "../../hooks/useReparationData";
import ClientSelector from "../reparations/ClientSelector";
import SearchSelect from "../reparations/SearchSelect";
import QuickCreateModeleModal from "../reparations/QuickCreateModeleModal";
import QuickCreateMarqueModal from "../reparations/QuickCreateMarqueModal";
import { CodeInput } from "../common/ScanCode";
import { Alert } from "../atelier/ui";
import { useAuth } from "../../context/AuthContext";
import { tnd, errMsg, isoDay } from "../../utils/atelier";
import "./venteOccasion.css";

// ============================================================
// ✅ Nouvelle / modifier une vente occasion — formulaire COMPACT (tout visible sans défiler)
//  gauche  : client, catégorie, objet / marque / modèle / IMEI, état (boutons + « Ajouter »)
//  droite  : statut, prix / acompte / mode, tranches calculées automatiquement
//            (« Modifier les tranches » pour changer dates et montants à la main)
// ============================================================
const toM = (v) => Math.round((Number(v) || 0) * 1000);
const fromM = (m) => Math.round(m) / 1000;
const idOf = (v) => (v && typeof v === "object" ? v._id : v) || "";
const ajouterMois = (iso, n) => {
  const [y, m, d] = iso.split("-").map(Number);
  const x = new Date(y, m - 1 + n, 1);
  const fin = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  return isoDay(new Date(x.getFullYear(), x.getMonth(), Math.min(d, fin)));
};
const dateCourte = (iso) => { const [y, m, d] = String(iso).split("-"); return `${d}/${m}/${String(y).slice(2)}`; };
// Objet proposé d'office selon la catégorie (modifiable)
const OBJET_PAR_DEFAUT = [
  [/gsm|t[ée]l[ée]phone/i, /t[ée]l[ée]phone|smartphone|gsm|mobile/i],
  [/informatique|pc/i, /pc|ordinateur|laptop|portable/i],
];

/** Répartit resteM en nb tranches mensuelles (au dinar près, la dernière prend l'arrondi). */
const repartir = (resteM, nb, premiere) => {
  const n = Math.max(1, Math.min(36, Number(nb) || 1));
  if (resteM <= 0) return [];
  const part = Math.floor(resteM / n / 1000) * 1000;
  return Array.from({ length: n }, (_, i) => ({
    date: ajouterMois(premiere || isoDay(), i),
    montant: fromM(i === n - 1 ? resteM - part * (n - 1) : part),
    montantPaye: 0,
  }));
};

const VIDE = {
  client: "", categorie: "", objet: "", marque: "", modele: "", numeroSerie: "", etat: "",
  prix: "", acompte: "", modePaiement: "ESPECES", statut: "reserve", prixAchat: "",
};

// ✅ Brouillon (comme le modal réparation) : la saisie d'une NOUVELLE vente est gardée
//    dans le navigateur, par utilisateur et par boutique, et revient à la réouverture.
const cleBrouillon = (userId, boutique) => `venteOccasion_draft:${userId || ""}:${boutique || ""}`;
const lireBrouillon = (cle) => { try { return JSON.parse(localStorage.getItem(cle) || "null"); } catch { return null; } };
const effacerBrouillon = (cle) => { try { localStorage.removeItem(cle); } catch { /* navigateur sans stockage */ } };

// appareil : appareil d'occasion déjà choisi dans le stock (sort au coût exact, champs verrouillés).
// Sinon on le choisit ici (« Appareil en stock ») ; en stock détaillé c'est obligatoire.
/** Champs de la vente remplis depuis un appareil du stock. */
const champsDe = (a) => ({
  categorie: idOf(a.categorie), objet: idOf(a.objet), marque: idOf(a.marque),
  modele: idOf(a.modele), numeroSerie: a.numeroSerie || "", etat: a.etat || "",
});

const VenteOccasionModal = ({ show, vente: venteInitiale, appareil: appareilInitial = null, onClose, onSaved, onEncaisse }) => {
  // ✅ Encaisser une tranche depuis la modification : la vente à jour (payé, tranches) remplace l'initiale
  const [venteMaj, setVenteMaj] = useState(null);
  const vente = venteMaj && venteMaj._id === venteInitiale?._id ? venteMaj : venteInitiale;
  const [enc, setEnc] = useState(null); // { i, montant, mode } : encaissement en cours sur la tranche i
  const [encBusy, setEncBusy] = useState(false);
  const [encMsg, setEncMsg] = useState("");
  const edition = Boolean(vente?._id);
  // ✅ Modification d'une vente SANS appareil du stock : on peut encore le lui rattacher
  const peutRattacher = edition && !vente?.stock && vente?.statut !== "annule";
  const choixStock = !edition || peutRattacher;
  const [appareil, setAppareil] = useState(appareilInitial);
  const [stockDispo, setStockDispo] = useState([]); // appareils d'occasion en stock (achetés dans Pièces & stock)
  const { user, activeBoutique, isAdmin } = useAuth();
  const admin = typeof isAdmin === "function" ? isAdmin() : !!isAdmin;
  const cle = cleBrouillon(user?._id, activeBoutique);
  const [brouillon, setBrouillon] = useState(false); // brouillon récupéré à l'ouverture
  const [form, setForm] = useState(VIDE);
  const [nbTranches, setNbTranches] = useState(3);
  const [premiere, setPremiere] = useState(() => ajouterMois(isoDay(), 1));
  const [manuel, setManuel] = useState(false); // tranches saisies à la main
  const [echeances, setEcheances] = useState([]);
  const [ref, setRef] = useState({ famille: "VENTE OCCASION", categories: [] });
  const [nouvelEtat, setNouvelEtat] = useState(null); // null = fermé, "" = saisie en cours
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [quickMarque, setQuickMarque] = useState(false);
  const [quickModele, setQuickModele] = useState(false);
  const { objets, marques, modeles, refresh, reloadMarques, reloadModeles } = useReparationData();

  useEffect(() => {
    if (!show) return;
    setErr("");
    setNouvelEtat(null);
    setVenteMaj(null);
    setEnc(null);
    setEncMsg("");
    refresh?.();
    getReferentielOccasion().then((r) => setRef(r.data.data)).catch((e) => setErr(errMsg(e)));
    setAppareil(appareilInitial);
    if (!vente?._id || (!vente.stock && vente.statut !== "annule")) getAppareilsOccasion().then((r) => setStockDispo(r.data.data || [])).catch(() => setStockDispo([]));
    if (vente?._id) {
      setForm({
        ...VIDE,
        client: idOf(vente.client), categorie: idOf(vente.categorie), objet: idOf(vente.objet),
        marque: idOf(vente.marque), modele: idOf(vente.modele), numeroSerie: vente.numeroSerie || "",
        etat: vente.etat || "", prix: vente.prix, statut: vente.statut,
      });
      const ech = (vente.echeances || []).map((e) => ({
        _id: e._id, date: isoDay(new Date(e.date)), montant: e.montant, montantPaye: e.montantPaye || 0,
        encaisseLe: e.encaisseLe || e.payeeLe || null,
      }));
      setEcheances(ech);
      setManuel(ech.length > 0);
    } else if (appareilInitial?._id) {
      setForm({ ...VIDE, ...champsDe(appareilInitial), prix: appareilInitial.prixVente ?? "" });
      setEcheances([]);
      setManuel(false);
      setBrouillon(false);
    } else {
      const b = lireBrouillon(cle);
      if (b?.form) {
        setForm({ ...VIDE, ...b.form });
        setNbTranches(b.nbTranches || 3);
        setPremiere(b.premiere || ajouterMois(isoDay(), 1));
        setManuel(Boolean(b.manuel));
        setEcheances(Array.isArray(b.echeances) ? b.echeances : []);
        setBrouillon(true);
      } else {
        setForm(VIDE);
        setEcheances([]);
        setManuel(false);
        setBrouillon(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, vente?._id, appareilInitial?._id, cle]);

  // ✅ Choix de l'appareil dans le stock : ses informations remplissent la vente
  const detaille = ref.modeStock === "detaille";
  const choisirAppareil = (id) => {
    const a = stockDispo.find((x) => String(x._id) === String(id));
    if (!a) return;
    setAppareil(a);
    setForm((f) => ({ ...f, ...champsDe(a), prix: f.prix === "" || f.prix === undefined ? (a.prixVente ?? "") : f.prix }));
  };
  const retirerAppareil = () => {
    setAppareil(null);
    // Modification : on revient aux informations d'origine de la vente
    setForm((f) => (edition
      ? { ...f, categorie: idOf(vente.categorie), objet: idOf(vente.objet), marque: idOf(vente.marque), modele: idOf(vente.modele), numeroSerie: vente.numeroSerie || "", etat: vente.etat || "" }
      : { ...f, categorie: "", objet: "", marque: "", modele: "", numeroSerie: "", etat: "" }));
  };

  // Sauvegarde du brouillon (1 s après la dernière frappe), seulement pour une nouvelle vente commencée
  useEffect(() => {
    if (!show || edition || appareil) return undefined;
    const commence = form.client || form.categorie || form.marque || form.numeroSerie || form.prix || form.etat;
    if (!commence) return undefined;
    const t = setTimeout(() => {
      try { localStorage.setItem(cle, JSON.stringify({ form, nbTranches, premiere, manuel, echeances })); } catch { /* stockage indisponible */ }
    }, 1000);
    return () => clearTimeout(t);
  }, [show, edition, appareil, cle, form, nbTranches, premiere, manuel, echeances]);

  const toutEffacer = () => {
    effacerBrouillon(cle);
    setBrouillon(false);
    setForm(VIDE);
    setEcheances([]);
    setManuel(false);
    setNbTranches(3);
    setPremiere(ajouterMois(isoDay(), 1));
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const categorie = ref.categories.find((c) => String(c._id) === String(form.categorie));
  const marquesFiltrees = useMemo(() => marques.filter((m) => !form.objet || idOf(m.objet) === form.objet), [marques, form.objet]);
  const modelesFiltres = useMemo(() => modeles.filter((m) => !form.marque || idOf(m.marque) === form.marque), [modeles, form.marque]);

  const choisirCategorie = (c) => {
    setForm((f) => {
      if (f.objet) return { ...f, categorie: c._id };
      const regle = OBJET_PAR_DEFAUT.find(([cat]) => cat.test(c.nom));
      const obj = regle && objets.find((o) => regle[1].test(o.nom));
      return { ...f, categorie: c._id, objet: obj?._id || "", marque: "", modele: "" };
    });
  };

  const enregistrerEtat = async () => {
    const nom = String(nouvelEtat || "").trim();
    if (!nom) { setNouvelEtat(null); return; }
    try {
      const r = await ajouterEtatOccasion({ categorie: form.categorie, nom });
      setRef(r.data.data);
      set("etat", r.data.nom);
      setNouvelEtat(null);
    } catch (e) { setErr(errMsg(e)); }
  };

  // Montants (au millime)
  const dejaPayeM = edition ? toM(vente.paye) : toM(form.acompte);
  const resteM = Math.max(0, toM(form.prix) - dejaPayeM);
  const tranches = manuel ? echeances : repartir(resteM, nbTranches, premiere);
  const echDuM = tranches.reduce((t, e) => t + toM(e.montant) - toM(e.montantPaye), 0);
  const ecartM = resteM - echDuM;

  const passerEnManuel = () => { setEcheances(tranches); setManuel(true); };
  const majEch = (i, k, v) => setEcheances((l) => l.map((e, j) => (j === i ? { ...e, [k]: v } : e)));

  // ✅ Diviser une échéance : le montant retiré (ou ajouté) à une tranche va sur la tranche suivante
  //    non soldée (350 → 100 : la suivante prend 250). Pas de suivante → elle est créée un mois après.
  //    Tout reste modifiable à la main ; le contrôle « Tranches = reste » reste affiché.
  const majMontant = (i, v) => setEcheances((l) => {
    const deltaM = toM(l[i].montant) - toM(v); // > 0 : on a baissé cette tranche
    const liste = l.map((e, j) => (j === i ? { ...e, montant: v } : e));
    if (deltaM === 0) return liste;
    const k = liste.findIndex((e, j) => j > i && toM(e.montantPaye) < toM(e.montant)
      && toM(e.montant) + deltaM >= Math.max(toM(e.montantPaye), 1));
    if (k >= 0) {
      liste[k] = { ...liste[k], montant: fromM(toM(liste[k].montant) + deltaM) };
      return liste;
    }
    if (deltaM > 0 && toM(v) > 0) {
      liste.splice(i + 1, 0, { date: ajouterMois(l[i].date || premiere, 1), montant: fromM(deltaM), montantPaye: 0 });
    }
    return liste;
  });

  // ✅ Supprimer une tranche non encaissée : son montant s'ajoute à la tranche PRÉCÉDENTE pas encore
  //    soldée (à défaut, à la suivante) — le total reste égal au reste à payer.
  const supprimerTranche = (i) => setEcheances((l) => {
    const montantM = toM(l[i].montant) - toM(l[i].montantPaye);
    const nonSoldee = (e) => toM(e.montantPaye) < toM(e.montant);
    let k = -1;
    for (let j = i - 1; j >= 0; j -= 1) if (nonSoldee(l[j])) { k = j; break; }
    if (k < 0) k = l.findIndex((e, j) => j > i && nonSoldee(e));
    const liste = l.map((e, j) => (j === k && montantM > 0 ? { ...e, montant: fromM(toM(e.montant) + montantM) } : e));
    return liste.filter((_, j) => j !== i);
  });

  // Une tranche enregistrée et non modifiée peut être encaissée tout de suite
  const enregistree = (e) => {
    const o = (vente?.echeances || []).find((x) => String(x._id) === String(e._id));
    return o && isoDay(new Date(o.date)) === e.date && toM(o.montant) === toM(e.montant);
  };
  const versLignes = (v) => (v.echeances || []).map((e) => ({
    _id: e._id, date: isoDay(new Date(e.date)), montant: e.montant, montantPaye: e.montantPaye || 0,
    encaisseLe: e.encaisseLe || e.payeeLe || null,
  }));
  // ✅ « Encaisser » sur une tranche nouvelle ou modifiée : la vente est d'abord enregistrée
  //    (même contrôles que « Enregistrer »), puis la tranche encaissée — un seul clic.
  const encaisserTranche = async () => {
    const e = echeances[enc.i];
    if (!(Number(enc.montant) > 0)) return setErr("Montant invalide");
    setErr("");
    let cible = e._id;
    let aEnregistrer = !enregistree(e);
    if (aEnregistrer) {
      const body = construireBody();
      if (typeof body === "string") return setErr(body);
      setEncBusy(true);
      try {
        const avant = new Set((vente.echeances || []).map((x) => String(x._id)));
        const v = (await updateVenteOccasion(vente._id, body)).data.data;
        setVenteMaj(v);
        const trouvee = e._id
          ? (v.echeances || []).find((x) => String(x._id) === String(e._id))
          : (v.echeances || []).find((x) => !avant.has(String(x._id)) && isoDay(new Date(x.date)) === e.date && toM(x.montant) === toM(e.montant));
        cible = trouvee?._id;
        setEcheances(versLignes(v));
        onEncaisse?.(v);
        if (!cible) { setEnc(null); setEncBusy(false); return setErr("Modification enregistrée, mais tranche introuvable : cliquez de nouveau sur « Encaisser »"); }
      } catch (x) { setEncBusy(false); return setErr(errMsg(x)); }
    }
    setEncBusy(true);
    try {
      const r = await encaisserVenteOccasion(vente._id, { montant: Number(enc.montant), mode: enc.mode, echeance: cible });
      const v = r.data.data;
      setVenteMaj(v);
      if (aEnregistrer) setEcheances(versLignes(v));
      else {
        // On garde les autres changements en cours : seul le payé de chaque tranche est mis à jour
        const payes = new Map((v.echeances || []).map((x) => [String(x._id), x]));
        setEcheances((l) => l.map((x) => {
          const s = x._id && payes.get(String(x._id));
          return s ? { ...x, montantPaye: s.montantPaye || 0, encaisseLe: s.encaisseLe || s.payeeLe || null } : x;
        }));
      }
      setEnc(null);
      setEncMsg(aEnregistrer
        ? `Modification enregistrée et paiement de ${tnd(enc.montant)} encaissé`
        : `Paiement de ${tnd(enc.montant)} encaissé (tranche ${enc.i + 1})`);
      onEncaisse?.(v);
    } catch (x) { setErr(errMsg(x)); } finally { setEncBusy(false); }
  };

  /** Corps envoyé à l'enregistrement, ou le message d'erreur (texte). */
  function construireBody() {
    if (!form.client) return "Choisissez le client";
    if (!edition && detaille && !appareil) return "Stock détaillé : choisissez l'appareil dans « Appareil en stock »";
    if (!form.categorie) return "Choisissez la catégorie";
    if (!form.objet || !form.marque) return "Objet et marque obligatoires";
    if (!form.etat.trim()) return "Choisissez l'état";
    if (!(Number(form.prix) > 0)) return "Prix de vente obligatoire";
    if (!edition && toM(form.acompte) > toM(form.prix)) return "L'acompte dépasse le prix";
    if (resteM > 0 && ecartM !== 0) {
      return `Les tranches (${tnd(fromM(echDuM))}) doivent être égales au reste (${tnd(fromM(resteM))})`;
    }
    if (tranches.some((e) => !e.date || !(toM(e.montant) > 0))) return "Chaque tranche doit avoir une date et un montant";
    const body = {
      ...form,
      modele: form.modele || null,
      prix: Number(form.prix),
      echeances: resteM > 0 ? tranches.map((e) => ({ _id: e._id, date: e.date, montant: Number(e.montant) })) : [],
    };
    delete body.prixAchat;
    if (edition) { delete body.acompte; delete body.modePaiement; } else body.acompte = Number(form.acompte) || 0;
    if (choixStock && appareil?._id) body.stock = appareil._id;
    else if (!edition && admin && form.prixAchat !== "") body.prixAchat = Number(form.prixAchat);
    return body;
  }

  const enregistrer = async () => {
    setErr("");
    const body = construireBody();
    if (typeof body === "string") return setErr(body);
    setBusy(true);
    try {
      const r = edition ? await updateVenteOccasion(vente._id, body) : await createVenteOccasion(body);
      if (!edition) { effacerBrouillon(cle); setBrouillon(false); }
      onSaved?.(r.data.data, !edition);
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal show={show} onHide={onClose} centered size="xl" scrollable enforceFocus={false} keyboard={nouvelEtat === null} dialogClassName="atelier-modal vo-modal">
        <form onSubmit={(e) => { e.preventDefault(); enregistrer(); }} style={{ display: "contents" }}>
          <Modal.Header closeButton>
            <Modal.Title>
              {edition ? `Vente occasion ${vente.numero}` : appareil ? "Vendre un appareil du stock" : "Nouvelle vente occasion"}
              <span className="vo-famille">{ref.famille}</span>
            </Modal.Title>
            {brouillon && !edition && !appareil && (
              <span className="vo-brouillon">
                📝 Brouillon récupéré
                <button type="button" onClick={toutEffacer}>Effacer</button>
              </span>
            )}
          </Modal.Header>
          <Modal.Body className="vo-body">
            <Alert msg={err} onClose={() => setErr("")} />
            <div className="vo-grid">
              {/* ------- Client & appareil ------- */}
              <div className="vo-panel">
                <div className="vo-panel-titre"><FaUser /> Client et appareil</div>
                <div className="vo-lbl">Client *</div>
                <ClientSelector value={form.client} onChange={(id) => set("client", id)} />

                {edition && vente?.stock && (
                  <div className="vo-hint">📦 Appareil sorti du stock (coût exact)</div>
                )}
                {choixStock && (
                  <>
                    <div className="vo-lbl">Appareil en stock{detaille && !edition ? " *" : ""}</div>
                    {appareil ? (
                      <div className="vo-appareil-stock">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <strong>{appareil.appareil}</strong>
                            <div className="vo-sous">{[appareil.etat, appareil.numeroSerie, appareil.reference].filter(Boolean).join(" · ")}</div>
                            {admin && <div className="vo-sous">Coût exact : <strong>{tnd(appareil.cout)}</strong> (achat {tnd(appareil.prixAchat)}{appareil.fraisTotal ? ` + frais ${tnd(appareil.fraisTotal)}` : ""})</div>}
                          </div>
                          {!appareilInitial && (
                            <button type="button" className="btn-modern btn-modern-outline btn-sm" onClick={retirerAppareil}>Changer</button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <>
                        <SearchSelect
                          options={stockDispo.map((a) => ({
                            value: a._id, code: a.numeroSerie || "", reference: a.reference || "",
                            label: [a.appareil, a.etat, a.numeroSerie, a.reference].filter(Boolean).join(" · "),
                          }))}
                          value=""
                          onChange={choisirAppareil}
                          scannable
                          placeholder={stockDispo.length ? "Chercher par IMEI, modèle, référence…" : "Aucun appareil en stock"}
                          disabled={!stockDispo.length}
                        />
                        <div className="vo-hint">
                          {edition ? "Cette vente n'a pas encore d'appareil du stock : choisissez-le ici, il sort du stock à son coût exact (qui remplace le prix d'achat saisi). "
                            : detaille ? "Stock détaillé : l'appareil vendu doit venir du stock. " : "Facultatif : un appareil du stock sort à son coût exact. "}
                          Pas dans la liste ? <Link to="/stock?nouveau=occasion" onClick={onClose}>Acheter un appareil (Pièces & stock)</Link>
                        </div>
                      </>
                    )}
                  </>
                )}
                {!appareil && (edition || !detaille) && <>
                <div className="vo-lbl">Catégorie *</div>
                <div className="vo-chips">
                  {ref.categories.map((c) => (
                    <button key={c._id} type="button" className={`vo-chip ${String(form.categorie) === String(c._id) ? "actif" : ""}`}
                      onClick={() => choisirCategorie(c)}>
                      {c.nom.replace(/^VENTE\s+/i, "")}
                    </button>
                  ))}
                  {/* ✅ Catégories de la famille VENTE OCCASION : ajoutées dans le catalogue, comme les autres familles */}
                  <a className="vo-chip" href="/catalogue?onglet=categories" target="_blank" rel="noreferrer"
                    title="Catalogue → Catégories : ajoutez une catégorie dans la famille VENTE OCCASION (PlayStation, Autres…), puis rouvrez cette fenêtre">
                    + Ajouter une catégorie
                  </a>
                </div>

                <div className="vo-2col">
                  <div>
                    <div className="vo-lbl">Objet *</div>
                    <SearchSelect options={objets.map((o) => ({ value: o._id, label: o.nom }))} value={form.objet}
                      onChange={(v) => setForm((f) => ({ ...f, objet: v, marque: "", modele: "" }))} placeholder="Objet" />
                  </div>
                  <div>
                    <div className="vo-lbl">Marque *</div>
                    <SearchSelect options={marquesFiltrees.map((m) => ({ value: m._id, label: m.nom }))} value={form.marque}
                      onChange={(v) => setForm((f) => ({ ...f, marque: v, modele: "" }))} placeholder="Marque"
                      disabled={!form.objet} onCreate={() => setQuickMarque(true)} createLabel="Créer une nouvelle marque" />
                  </div>
                  <div>
                    <div className="vo-lbl">Modèle</div>
                    <SearchSelect options={modelesFiltres.map((m) => ({ value: m._id, label: m.nom }))} value={form.modele}
                      onChange={(v) => set("modele", v)} placeholder="Modèle"
                      disabled={!form.marque} onCreate={() => setQuickModele(true)} createLabel="Créer un nouveau modèle" />
                  </div>
                  <div>
                    <div className="vo-lbl">IMEI / n° de série</div>
                    <CodeInput value={form.numeroSerie} onChange={(v) => set("numeroSerie", v)} placeholder="Écrire ou scanner" />
                  </div>
                </div>

                <div className="vo-lbl">État *</div>
                {!form.categorie ? (
                  <div className="vo-hint">Choisissez d'abord la catégorie</div>
                ) : (
                  <div className="vo-chips">
                    {(categorie?.etats || []).map((e) => (
                      <button key={e} type="button" className={`vo-chip ${form.etat === e ? "actif" : ""}`} onClick={() => set("etat", e)}>{e}</button>
                    ))}
                    {form.etat && !(categorie?.etats || []).includes(form.etat) && (
                      <button type="button" className="vo-chip actif">{form.etat}</button>
                    )}
                    {nouvelEtat === null ? (
                      <button type="button" className="vo-chip vo-chip-ajout" onClick={() => setNouvelEtat("")}><FaPlus size={9} /> Ajouter</button>
                    ) : (
                      <span className="vo-etat-saisie">
                        <input autoFocus className="form-control-modern" value={nouvelEtat} maxLength={60} placeholder="Nouvel état…"
                          onChange={(e) => setNouvelEtat(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") { e.preventDefault(); enregistrerEtat(); }
                            if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setNouvelEtat(null); }
                          }} />
                        <button type="button" className="at-icon-btn success" title="Ajouter l'état" onClick={enregistrerEtat}><FaCheck /></button>
                        <button type="button" className="at-icon-btn" title="Annuler" onClick={() => setNouvelEtat(null)}><FaTimes /></button>
                      </span>
                    )}
                  </div>
                )}
                </>}
              </div>

              {/* ------- Vente & paiement ------- */}
              <div className="vo-panel">
                <div className="vo-panel-titre"><FaMoneyBillWave /> Vente et paiement</div>
                <div className="vo-statuts">
                  <button type="button" className={`vo-statut ${form.statut === "reserve" ? "actif reserve" : ""}`} onClick={() => set("statut", "reserve")}>
                    <strong>Réservé</strong><span>reste chez nous, paie en tranches</span>
                  </button>
                  <button type="button" className={`vo-statut ${form.statut === "vendu" ? "actif vendu" : ""}`} onClick={() => set("statut", "vendu")}>
                    <strong>Vendu</strong><span>le client prend l'appareil</span>
                  </button>
                </div>

                <div className="vo-3col">
                  <div>
                    <div className="vo-lbl">Prix (TND) *</div>
                    <input type="number" min="0" step="0.001" className="form-control-modern" value={form.prix} onChange={(e) => set("prix", e.target.value)} />
                  </div>
                  {edition ? (
                    <div>
                      <div className="vo-lbl">Déjà payé</div>
                      <input className="form-control-modern" value={tnd(vente.paye)} readOnly disabled />
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="vo-lbl">Acompte</div>
                        <input type="number" min="0" step="0.001" className="form-control-modern" value={form.acompte} placeholder="0"
                          onChange={(e) => set("acompte", e.target.value)} />
                      </div>
                      <div>
                        <div className="vo-lbl">Payé en</div>
                        <select className="form-control-modern" value={form.modePaiement} onChange={(e) => set("modePaiement", e.target.value)}
                          disabled={!(Number(form.acompte) > 0)}>
                          {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {!edition && !appareil && admin && (
                  <div className="vo-2col">
                    <div>
                      <div className="vo-lbl" title="Pour calculer le bénéfice (visible par l'administrateur seulement)">Prix d'achat (bénéfice)</div>
                      <input type="number" min="0" step="0.001" className="form-control-modern" value={form.prixAchat} placeholder="Facultatif"
                        onChange={(e) => set("prixAchat", e.target.value)} />
                    </div>
                    <div className="vo-hint" style={{ alignSelf: "end" }}>Appareil acheté pour la revente ? Passez plutôt par « Appareils en stock » : coût exact.</div>
                  </div>
                )}
                {admin && appareil && Number(form.prix) > 0 && (
                  <div className="vo-hint">Marge prévue : <strong>{tnd(fromM(toM(form.prix) - toM(appareil.cout)))}</strong></div>
                )}

                <div className={`vo-reste-bandeau ${resteM > 0 ? "" : "solde"}`}>
                  {resteM > 0 ? <>Reste à payer <strong>{tnd(fromM(resteM))}</strong></> : (Number(form.prix) > 0 ? "Tout est payé" : "Saisissez le prix")}
                </div>

                {resteM > 0 && !manuel && (
                  <>
                    <div className="vo-2col vo-tranches">
                      <div>
                        <div className="vo-lbl">Nombre de tranches</div>
                        <div className="vo-nb">
                          {[1, 2, 3, 4, 6].map((n) => (
                            <button key={n} type="button" className={`vo-chip ${Number(nbTranches) === n ? "actif" : ""}`} onClick={() => setNbTranches(n)}>{n}</button>
                          ))}
                          <input type="number" min="1" max="36" className="form-control-modern vo-nb-input" value={nbTranches}
                            onChange={(e) => setNbTranches(e.target.value)} aria-label="Autre nombre de tranches" />
                        </div>
                      </div>
                      <div>
                        <div className="vo-lbl" title="Les tranches suivantes tombent chaque mois">1re échéance · mensuel</div>
                        <input type="date" className="form-control-modern" value={premiere} onChange={(e) => setPremiere(e.target.value)} />
                      </div>
                    </div>
                    <div className="vo-apercu">
                      {tranches.map((e, i) => (
                        <span key={i} className="vo-apercu-item"><b>{i + 1}</b> {dateCourte(e.date)} · {tnd(e.montant)}</span>
                      ))}
                    </div>
                    <button type="button" className="vo-lien" onClick={passerEnManuel}>Modifier les dates ou les montants</button>
                  </>
                )}

                {resteM > 0 && manuel && (
                  <>
                    <div className="vo-echeances">
                      {echeances.map((e, i) => {
                        const payee = toM(e.montantPaye) > 0;
                        const duM = toM(e.montant) - toM(e.montantPaye);
                        const peutEncaisser = edition && vente.statut !== "annule" && duM > 0;
                        return (
                          <div key={e._id || `n${i}`}>
                            <div className="vo-ech">
                              <span className="vo-ech-num">{i + 1}</span>
                              <input type="date" className="form-control-modern" value={e.date} onChange={(x) => majEch(i, "date", x.target.value)} required />
                              <input type="number" min="0" step="0.001" className="form-control-modern" value={e.montant}
                                onChange={(x) => majMontant(i, x.target.value)} required
                                title="Baisser ce montant reporte la différence sur la tranche suivante (créée si besoin)" />
                              <span className="vo-ech-actions">
                                {payee && <span className={`badge-modern badge-modern-success vo-ech-paye`}
                                  title={e.encaisseLe ? `Encaissé le ${new Date(e.encaisseLe).toLocaleString("fr-FR")}` : undefined}>
                                  payé {tnd(e.montantPaye)}{e.encaisseLe ? ` le ${dateCourte(isoDay(new Date(e.encaisseLe)))}` : ""}
                                </span>}
                                {peutEncaisser && (
                                  <button type="button" className="vo-ech-encaisser" disabled={encBusy}
                                    title={enregistree(e) ? "Encaisser cette tranche maintenant" : "Enregistrer la modification et encaisser cette tranche maintenant"}
                                    onClick={() => { setEncMsg(""); setEnc({ i, montant: fromM(duM), mode: "ESPECES" }); }}>
                                    <FaMoneyBillWave size={11} /> Encaisser
                                  </button>
                                )}
                                {!payee && (
                                  <button type="button" className="at-icon-btn danger" title="Supprimer la tranche (son montant s'ajoute à la tranche précédente non encaissée)" aria-label="Supprimer la tranche"
                                    onClick={() => { setEnc(null); supprimerTranche(i); }}><FaTrash /></button>
                                )}
                              </span>
                            </div>
                            {enc?.i === i && (
                              <div className="vo-ech-enc">
                                <input type="number" min="0" step="0.001" className="form-control-modern" value={enc.montant} autoFocus
                                  aria-label="Montant encaissé" onChange={(x) => setEnc({ ...enc, montant: x.target.value })}
                                  onKeyDown={(x) => { if (x.key === "Enter") { x.preventDefault(); encaisserTranche(); } }} />
                                <select className="form-control-modern" value={enc.mode} aria-label="Mode de paiement" onChange={(x) => setEnc({ ...enc, mode: x.target.value })}>
                                  {MODES_OCCASION.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                                </select>
                                <button type="button" className="at-icon-btn success" title="Valider l'encaissement" disabled={encBusy} onClick={encaisserTranche}><FaCheck /></button>
                                <button type="button" className="at-icon-btn" title="Annuler" onClick={() => setEnc(null)}><FaTimes /></button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {encMsg && <div className="vo-hint vo-ech-ok">✓ {encMsg}</div>}
                    <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mt-2">
                      <button type="button" className="vo-lien" onClick={() => setEcheances((l) => [...l, {
                        date: l.length ? ajouterMois(l[l.length - 1].date, 1) : premiere, montant: ecartM > 0 ? fromM(ecartM) : "", montantPaye: 0,
                      }])}>
                        <FaPlus size={9} /> Ajouter une tranche
                      </button>
                      <span className={`vo-controle ${ecartM === 0 ? "ok" : "ko"}`}>
                        {ecartM === 0 ? "Tranches = reste ✓" : `${ecartM > 0 ? "Manque" : "Trop"} ${tnd(fromM(Math.abs(ecartM)))}`}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn-modern btn-modern-outline" onClick={onClose}>Fermer</button>
            <button type="submit" className="btn-modern btn-modern-primary" disabled={busy}>{busy ? "Enregistrement…" : "Enregistrer"}</button>
          </Modal.Footer>
        </form>
      </Modal>

      <QuickCreateMarqueModal show={quickMarque} onClose={() => setQuickMarque(false)} objets={objets} defaultObjetId={form.objet}
        onCreated={async (m) => {
          await reloadMarques?.();
          if (m?._id) setForm((f) => ({ ...f, objet: idOf(m.objet) || f.objet, marque: m._id, modele: "" }));
        }} />
      <QuickCreateModeleModal show={quickModele} onClose={() => setQuickModele(false)} marques={marquesFiltrees} defaultMarqueId={form.marque}
        onCreated={async (m) => {
          await reloadModeles?.();
          if (m?._id) setForm((f) => ({ ...f, marque: idOf(m.marque) || f.marque, modele: m._id }));
        }} />
    </>
  );
};

export default VenteOccasionModal;
