import { useEffect, useRef, useState } from "react";
import { FaTrash, FaUndo, FaExchangeAlt, FaMoneyBillWave, FaKeyboard } from "react-icons/fa";
import { getArticlesComptoir, retourRapide, echangeComptoir, apercuEchange, nouvelleCleVente, MODES_REGLEMENT, typeDocDe } from "../../api/ventes";
import { FormModal, Alert, IconBtn } from "../atelier/ui";
import { errMsg, tnd } from "../../utils/atelier";
import { ClientPicker } from "./commun";
import { imprimerDocument } from "./imprimer";
import { ScanButton } from "../common/ScanCode";
import { prixVersBase } from "./calculs";
import { raccourcisDe, toucheDe, libelleTouche } from "../../utils/raccourcis";

// ============================================================
// ✅ RETOUR / ÉCHANGE — une seule fenêtre (comptoir, ticket, facture)
// 1. Ce qui revient : quantité, prix repris, état (bon → stock ; défectueux → Stock → Défectueux)
// 2. Article donné (facultatif) : s'il y en a un, c'est un échange (prix modifiable)
// 3. Règlement : calculé par le serveur (prix réellement payé) : rendre / le client paie
// Clavier : F3 article rapporté · F4 article donné · F6 règlement · F2 ou Ctrl+Entrée valider ·
//           Entrée = champ suivant · ↑ ↓ dans les résultats · Échap fermer
// ============================================================
// Raccourcis réglables dans Paramètres > Raccourcis clavier (« Fenêtre Retour / Échange »)
const LIBELLES_TOUCHES = [["bon", "bon"], ["defectueux", "défectueux"], ["articleRapporte", "article rapporté"], ["articleDonne", "article donné"], ["reglement", "règlement"], ["valider", "valider"]];
const ETATS = [["bon", "Bon → en stock"], ["defectueux", "Défectueux ⚠"]];
const MODES = MODES_REGLEMENT.filter(([v]) => v !== "TRAITE");
const r3 = (v) => Math.round((Number(v) || 0) * 1000) / 1000;
/** Prix payé TTC par unité sur une ligne vendue (remises comprises). */
const payeDe = (l) => (l.quantite ? r3(Number(l.montantTTC || 0) / l.quantite) : 0);

const st = {
  section: { border: "1px solid var(--gray-200, #e5e7eb)", borderRadius: 12, padding: "10px 12px", marginBottom: 10 },
  titre: { display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14, marginBottom: 8 },
  num: { width: 22, height: 22, borderRadius: 11, background: "var(--primary, #0f766e)", color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12 },
  kbd: { fontSize: 11, fontWeight: 600, padding: "1px 6px", borderRadius: 5, border: "1px solid var(--gray-300, #d1d5db)", background: "var(--surface, #fff)", color: "var(--gray-600, #4b5563)" },
  entete: { fontSize: 11, textTransform: "uppercase", color: "var(--gray-500, #6b7280)", fontWeight: 600 },
};
const Kbd = ({ children }) => <span style={st.kbd}>{children}</span>;
const Titre = ({ n, icone, children, touche }) => (
  <div style={st.titre}><span style={st.num}>{n}</span>{icone} {children}{touche && <span style={{ marginLeft: "auto" }}><Kbd>{touche}</Kbd></span>}</div>
);

/** Recherche d'articles par code-barres / nom (douchette, caméra, saisie) ; ↑ ↓ + Entrée au clavier. */
const ChercheArticle = ({ onAjout, placeholder, autoFocus, onErr, inputRef }) => {
  const [search, setSearch] = useState("");
  const [resultats, setResultats] = useState([]);
  const [actif, setActif] = useState(0);
  const terme = search.trim();
  useEffect(() => {
    if (!terme) return undefined;
    const t = setTimeout(() => getArticlesComptoir(terme).then((r) => { setResultats(r.data.data || []); setActif(0); }).catch(() => setResultats([])), 200);
    return () => clearTimeout(t);
  }, [terme]);
  const visibles = terme ? resultats : [];
  const ajouter = (a) => { onAjout(a); setSearch(""); setResultats([]); inputRef?.current?.focus(); };
  const chercherCode = async (code) => {
    const c = String(code || "").trim();
    if (!c) return;
    try {
      const list = (await getArticlesComptoir(c)).data.data || [];
      const exact = list.find((a) => a.code && a.code.toLowerCase() === c.toLowerCase());
      if (exact || list.length === 1) ajouter(exact || list[0]);
      else { setSearch(c); setResultats(list); setActif(0); if (!list.length) onErr(`Aucun article pour le code ${c}`); }
    } catch (er) { onErr(errMsg(er)); }
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown" && visibles.length) { e.preventDefault(); setActif((i) => Math.min(visibles.length - 1, i + 1)); return; }
    if (e.key === "ArrowUp" && visibles.length) { e.preventDefault(); setActif((i) => Math.max(0, i - 1)); return; }
    if (e.key === "Escape" && terme) { e.preventDefault(); e.stopPropagation(); setSearch(""); setResultats([]); return; }
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (!terme) return;
      // Résultat choisi aux flèches, sinon code-barres exact (douchette)
      if (visibles.length && visibles[actif] && !visibles.some((a) => a.code && a.code.toLowerCase() === terme.toLowerCase())) ajouter(visibles[actif]);
      else chercherCode(terme);
    }
  };
  return (
    <div className="at-picker mb-2">
      <div className="scan-group">
        <input ref={inputRef} autoFocus={autoFocus} className="form-control-modern" placeholder={placeholder}
          value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={onKey} data-recherche="1" />
        <ScanButton onScan={chercherCode} tabIndex={-1} />
      </div>
      {visibles.length > 0 && (
        <div className="at-picker-list" role="listbox">
          {visibles.map((a, i) => (
            <div key={a._id} role="option" aria-selected={i === actif} className="at-picker-item" onClick={() => ajouter(a)} onMouseEnter={() => setActif(i)}
              style={i === actif ? { background: "var(--primary-50, #ecfdf5)", outline: "2px solid var(--primary, #0f766e)", outlineOffset: -2 } : undefined}>
              <b>{a.designation}</b>{a.code ? ` · ${a.code}` : ""}{a.prix !== undefined ? <span className="at-muted"> · {tnd(a.prix)}</span> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * doc (facultatif) : ouverte depuis un ticket / une facture → n° et client fixés, lignes déjà listées
 *   (quantité 0 ; tout = true : toutes les quantités, « Annuler le ticket »). Les lignes qui ne sont pas
 *   des articles sortis du stock (service, réparation…) sont remboursées seulement (« argent »).
 */
const RetourClientModal = ({ params, onClose, onDone, doc = null, tout = false }) => {
  const depuisDoc = !!doc;
  const docComptoir = !!doc && (!!doc.client?.comptoir || String(doc.clientSnapshot?.nom || "").toLowerCase() === "client comptoir");
  const [client, setClient] = useState(() => (doc && !docComptoir
    ? { id: doc.client?._id || doc.client, label: doc.clientSnapshot?.nom || doc.client?.nom || "" } : null));
  const [numero, setNumero] = useState(doc?.numero || "");
  const [lignes, setLignes] = useState(() => (doc ? doc.lignes.map((l, index) => ({
    index, stock: l.stock?._id || l.stock || null, designation: l.designation, code: l.code || "",
    quantite: tout ? l.quantite : 0, max: l.quantite, prix: "", paye: payeDe(l), etat: "bon", panne: "",
    argent: !(l.type === "article" && l.stockSorti && l.stock),
  })) : []));
  const [donnes, setDonnes] = useState([]); // articles donnés (échange)
  // ✅ Choisi EN PREMIER : retour d'un article bon ou défectueux (appliqué aux articles scannés)
  const [etatRetour, setEtatRetour] = useState("bon");
  const choisirEtat = (e) => {
    setEtatRetour(e);
    setLignes((ls) => ls.map((l) => (l.argent ? l : { ...l, etat: e })));
    setTimeout(() => (depuisDoc ? zone.current?.querySelector('input[data-qte="1"]') : refRendu.current)?.focus(), 0);
  };
  const [modeRemb, setModeRemb] = useState("ESPECES");
  const [modePaie, setModePaie] = useState("ESPECES");
  const [recu, setRecu] = useState("");
  const [apercu, setApercu] = useState(null);
  const [apercuKo, setApercuKo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [cle, setCle] = useState(() => nouvelleCleVente());
  const zone = useRef(null);
  const touches = raccourcisDe(params, "retour");
  const lib = (a) => libelleTouche(touches[a]);
  const refRendu = useRef(null);
  const refDonne = useRef(null);
  const refReglement = useRef(null);
  const echange = donnes.length > 0; // ✅ sans article donné = retour ; avec = échange

  const ajouterRendu = (a) => setLignes((ls) => {
    const i = ls.findIndex((l) => l.stock === a._id && l.etat === etatRetour);
    if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, quantite: Number(l.quantite) + 1 } : l));
    return [...ls, { stock: a._id, designation: a.designation, code: a.code, quantite: 1, prix: "", etat: etatRetour, panne: "" }];
  });
  const ajouterDonne = (a) => setDonnes((ls) => {
    const i = ls.findIndex((l) => l.stock === a._id);
    if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, quantite: Number(l.quantite) + 1 } : l));
    // ✅ Prix TTC de l'article donné : prix de vente proposé, modifiable
    const ttc = prixVersBase(a.prix, params, "TTC", a.tauxTVA ?? params?.tauxTVA ?? 19);
    return [...ls, { stock: a._id, designation: a.designation, code: a.code, quantite: 1, prix: String(ttc), prixInitial: ttc, dispo: a.quantite }];
  });
  const majLigne = (i, p) => setLignes((ls) => ls.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const majDonne = (i, p) => setDonnes((ls) => ls.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const pris = (l) => Number(l.quantite) > 0;
  const corpsRendus = () => lignes.filter((l) => pris(l) && !l.argent).map((l) => ({
    stock: l.stock, quantite: Number(l.quantite),
    ...(String(l.prix).trim() !== "" ? { prix: Number(l.prix) } : {}),
    ...(l.etat === "defectueux" ? { defectueux: true, panne: l.panne } : {}),
  }));
  const corpsDonnes = () => donnes.map((l) => ({
    stock: l.stock, quantite: Number(l.quantite),
    ...(String(l.prix).trim() !== "" && Number(l.prix) !== l.prixInitial ? { prixUnitaire: Number(l.prix) } : {}),
  }));
  // Lignes « argent seulement » de la vente ouverte (service, réparation, article non sorti du stock)
  const corpsArgent = () => lignes.filter((l) => pris(l) && l.argent).map((l) => ({
    index: l.index, quantite: Number(l.quantite), ...(String(l.prix).trim() !== "" ? { prix: Number(l.prix) } : {}),
  }));
  const base = () => ({
    client: client?.id || undefined, numero: numero.trim() || undefined, prixSaisis: "TTC",
    ...(depuisDoc ? { lignesArgent: corpsArgent() } : {}),
  });
  const nbPris = lignes.filter(pris).length;

  // ✅ Montants calculés par le serveur (prix réellement payé à la vente d'origine), retour comme échange
  const signature = JSON.stringify([client?.id, numero.trim(), corpsRendus(), corpsDonnes(), corpsArgent()]);
  useEffect(() => {
    if (!nbPris) { setApercu(null); return undefined; }
    let actif = true;
    const t = setTimeout(() => {
      apercuEchange({ ...base(), rendus: corpsRendus(), lignes: corpsDonnes() })
        .then((r) => { if (actif) { setApercu(r.data.data); setApercuKo(false); setErr(null); } })
        .catch((e) => { if (actif) { setApercu(null); setApercuKo(true); setErr(errMsg(e)); } });
    }, 350);
    return () => { actif = false; clearTimeout(t); };
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  const complement = Number(apercu?.complement || 0);
  const aRendre = Number(apercu?.aRendre || 0);
  const recuNum = recu === "" ? complement : Number(recu);
  const monnaie = modePaie === "ESPECES" ? Math.max(0, recuNum - complement) : 0;
  const creditPossible = !!client && !docComptoir;

  const valider = async () => {
    if (busy) return;
    if (!nbPris) { setErr(depuisDoc ? "Indiquez la quantité qui revient sur au moins une ligne" : "Scannez ou cherchez au moins un article rapporté"); return; }
    if (depuisDoc && lignes.some((l) => Number(l.quantite) > Number(l.max))) { setErr("Quantité supérieure à la quantité vendue"); return; }
    if (!creditPossible && !modeRemb && (aRendre > 0 || !echange)) { setErr("Sans client nommé : rendez l'argent (pas de crédit anonyme)"); return; }
    setBusy(true); setErr(null);
    try {
      if (echange) {
        const r = await echangeComptoir({
          ...base(), rendus: corpsRendus(), lignes: corpsDonnes(),
          paiements: complement > 0 ? [{ mode: modePaie, montant: recuNum }] : [],
          ...(aRendre > 0 && modeRemb ? { remboursement: { mode: modeRemb } } : {}),
        }, cle);
        const d = r.data.data;
        (d.avoirs || []).forEach((a) => imprimerDocument(a, params));
        if (d.ticket) imprimerDocument(d.ticket, params);
        const parts = [`Échange ${d.ticket?.numero} enregistré`];
        if (Number(d.complement) > 0) parts.push(`complément ${tnd(d.complement)}`);
        if (Number(d.rendu) > 0) parts.push(`monnaie ${tnd(d.rendu)}`);
        if (Number(d.rembourse) > 0) parts.push(`${tnd(d.rembourse)} rendus au client`);
        if (Number(d.creditGarde) > 0) parts.push(`${tnd(d.creditGarde)} gardés en crédit`);
        onDone?.({ ...r.data, message: parts.join(" · ") });
      } else {
        const r = await retourRapide({
          ...base(), nature: "retour", lignes: corpsRendus(),
          ...(modeRemb ? { remboursement: { mode: modeRemb } } : {}),
        }, cle);
        (r.data.data || []).forEach((a) => imprimerDocument(a, params));
        onDone?.(r.data);
      }
    } catch (e) {
      setErr(errMsg(e));
      // ✅ Refus du serveur : nouvelle clé, sinon la même erreur revient après correction.
      //    (Pas de réponse = coupure réseau : on garde la clé contre le double enregistrement.)
      if (e?.response) setCle(nouvelleCleVente());
    }
    setBusy(false);
  };

  // ✅ Clavier : touches de fonction, Entrée = champ suivant (jamais de validation par erreur)
  const focusPremier = () => {
    if (!depuisDoc) { refRendu.current?.focus(); return; }
    zone.current?.querySelector('input[data-qte="1"]')?.focus();
  };
  useEffect(() => { if (depuisDoc) setTimeout(focusPremier, 150); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const onKeyDown = (e) => {
    const k = e.key;
    const t0 = toucheDe(e);
    const actions = {
      bon: () => choisirEtat("bon"), defectueux: () => choisirEtat("defectueux"),
      articleRapporte: focusPremier, articleDonne: () => refDonne.current?.focus(),
      reglement: () => refReglement.current?.focus(), valider,
    };
    const action = t0 && Object.keys(actions).find((a) => touches[a] && touches[a] === t0);
    if (action) { e.preventDefault(); e.stopPropagation(); actions[action](); return; }
    if (k === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); valider(); return; }
    if (k === "Enter" && !e.shiftKey) {
      const t = e.target;
      if (t.dataset?.recherche || t.tagName === "BUTTON" || t.tagName === "TEXTAREA") return;
      if (t.tagName === "INPUT" || t.tagName === "SELECT") {
        e.preventDefault();
        const champs = [...zone.current.querySelectorAll("input:not([disabled]), select:not([disabled])")].filter((x) => x.offsetParent !== null);
        const i = champs.indexOf(t);
        const suivant = champs[i + 1];
        if (suivant) { suivant.focus(); suivant.select?.(); }
      }
    }
  };

  const nbDefectueux = lignes.filter((l) => l.etat === "defectueux" && !l.argent && pris(l)).reduce((t, l) => t + Number(l.quantite || 0), 0);
  const grille = { display: "grid", gridTemplateColumns: "minmax(140px, 1fr) 64px 100px 180px 32px", gap: 8, alignItems: "center" };
  const grilleDonne = { display: "grid", gridTemplateColumns: "minmax(140px, 1fr) 64px 110px 90px 32px", gap: 8, alignItems: "center" };

  return (
    <FormModal show size="lg" title={depuisDoc ? `Retour / Échange — ${typeDocDe(doc).label.toLowerCase()} ${doc.numero}` : "Retour / Échange"}
      onClose={onClose} onSubmit={valider} busy={busy}
      submitLabel={`${echange ? "Valider l'échange" : "Valider le retour"}${touches.valider ? ` (${lib("valider")})` : ""}`}>
      <div ref={zone} onKeyDown={onKeyDown}>
        <Alert msg={err} onClose={() => setErr(null)} />

        {depuisDoc ? (
          <div className="at-hint mb-2" style={{ fontStyle: "normal" }}>
            Client : <b>{docComptoir ? "Client comptoir" : (doc.clientSnapshot?.nom || doc.client?.nom || "—")}</b> · {typeDocDe(doc).label} <b>{doc.numero}</b>
            {tout ? " · tout est rempli (annulation complète)" : " · mettez la quantité qui revient"}
          </div>
        ) : (
          <div className="row g-2 mb-2">
            <div className="col-12 col-md-7">
              <label className="form-label mb-1" style={st.entete}>Client (facultatif)</label>
              <ClientPicker value={client?.id} label={client?.label} onChange={(id, label) => {
                setClient(id ? { id, label } : null);
                if (!id) setModeRemb((m) => m || "ESPECES"); // pas de crédit sans client
              }} />
            </div>
            <div className="col-12 col-md-5">
              <label className="form-label mb-1" style={st.entete}>N° du ticket / de la facture (facultatif)</label>
              <input className="form-control-modern" placeholder="TK-2026-0012" value={numero} onChange={(e) => setNumero(e.target.value.toUpperCase())} />
            </div>
          </div>
        )}

        {/* 0. Retour de quoi ? (choisi en premier) */}
        <div style={{ ...st.section, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }} role="radiogroup" aria-label="Retour d'un article bon ou défectueux">
          <b style={{ fontSize: 14 }}>Le client rapporte un article :</b>
          {[["bon", "✓ Bon (revendable)", touches.bon ? lib("bon") : "", "#047857"], ["defectueux", "⚠ Défectueux", touches.defectueux ? lib("defectueux") : "", "#b45309"]].map(([v, lb, k, c]) => (
            <button key={v} type="button" role="radio" aria-checked={etatRetour === v} onClick={() => choisirEtat(v)}
              className={`btn-modern btn-sm ${etatRetour === v ? "" : "btn-modern-outline"}`}
              style={etatRetour === v ? { background: c, borderColor: c, color: "#fff", fontWeight: 700 } : { color: c, borderColor: c }}>
              {lb} <span style={{ fontSize: 10, opacity: 0.8, marginLeft: 4 }}>{k}</span>
            </button>
          ))}
          <span className="at-muted" style={{ fontSize: 12 }}>
            {etatRetour === "defectueux" ? "Ne revient pas dans le stock vendable : Stock → Défectueux (garantie fournisseur)." : "Remis dans le stock vendable."}
            {" "}Modifiable ensuite ligne par ligne.
          </span>
        </div>

        {/* 1. Ce qui revient */}
        <div style={st.section}>
          <Titre n="1" icone={<FaUndo />} touche={touches.articleRapporte && lib("articleRapporte")}>{depuisDoc ? "Ce qui revient" : "Articles rapportés par le client"}</Titre>
          {!depuisDoc && <ChercheArticle inputRef={refRendu} onAjout={ajouterRendu} autoFocus placeholder="Scanner ou écrire le code, ou chercher par nom (↑ ↓ Entrée)…" onErr={setErr} />}
          {lignes.length === 0 && <div className="at-muted">Scannez le code-barres de l'article rapporté (plusieurs scans = quantité +1).</div>}
          {lignes.length > 0 && (
            <div style={{ ...grille, ...st.entete, marginBottom: 4 }}>
              <span>Article</span><span style={{ textAlign: "center" }}>Qté</span><span style={{ textAlign: "right" }}>Prix repris TTC</span><span>État</span><span />
            </div>
          )}
          {lignes.map((l, i) => (
            <div key={`${l.stock}-${i}`} style={{ borderTop: "1px solid var(--gray-100, #f1f5f9)", padding: "6px 0" }}>
              <div style={grille}>
                <div style={{ minWidth: 0, opacity: depuisDoc && !pris(l) ? 0.6 : 1 }}>
                  <b>{l.designation}</b>{l.code ? <span className="at-muted" style={{ fontSize: 12 }}> · {l.code}</span> : null}
                  {depuisDoc && <div className="at-muted" style={{ fontSize: 11.5 }}>vendu {l.max} · payé {tnd(l.paye)}{l.argent ? " · remboursement seulement" : ""}</div>}
                </div>
                <input type="number" min={depuisDoc ? 0 : 1} max={depuisDoc ? l.max : undefined} step="1" className="form-control-modern" style={{ textAlign: "center", padding: "6px 4px" }}
                  aria-label={`Quantité : ${l.designation}`} data-qte="1"
                  value={l.quantite} onFocus={(e) => e.target.select()} onChange={(e) => majLigne(i, { quantite: e.target.value })} />
                {/* Prix repris TTC / unité : vide = prix payé à la vente ; on peut le baisser */}
                <input type="number" min="0" step="0.001" className="form-control-modern" style={{ textAlign: "right", padding: "6px 6px" }}
                  placeholder={depuisDoc ? String(l.paye) : "payé"} title="Prix repris par unité (TTC). Vide : le prix payé lors de la vente." aria-label={`Prix repris : ${l.designation}`}
                  value={l.prix} onChange={(e) => majLigne(i, { prix: e.target.value })} />
                {l.argent ? <span className="at-muted" style={{ fontSize: 12 }}>—</span> : (
                  <select className="form-control-modern" style={{ padding: "6px 6px", fontWeight: l.etat === "defectueux" ? 700 : 400, color: l.etat === "defectueux" ? "#b45309" : undefined }}
                    title="B : bon (remis en stock) · D : défectueux (Stock → Défectueux)" aria-label={`État : ${l.designation}`}
                    value={l.etat} onChange={(e) => majLigne(i, { etat: e.target.value })}
                    onKeyDown={(e) => {
                      const c = e.key.toLowerCase();
                      if (c === "b" || c === "d") { e.preventDefault(); majLigne(i, { etat: c === "d" ? "defectueux" : "bon" }); }
                    }}>
                    {ETATS.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}
                  </select>
                )}
                {!depuisDoc ? <IconBtn title="Retirer" tone="danger" tabIndex={-1} onClick={() => setLignes((ls) => ls.filter((_, j) => j !== i))}><FaTrash /></IconBtn> : <span />}
              </div>
              {!l.argent && l.etat === "defectueux" && pris(l) && (
                <input className="form-control-modern mt-1" style={{ padding: "6px 10px" }} placeholder="Défaut constaté (facultatif) : ne charge pas, faux contact…"
                  value={l.panne} onChange={(e) => majLigne(i, { panne: e.target.value })} aria-label={`Défaut : ${l.designation}`} />
              )}
            </div>
          ))}
        </div>

        {/* 2. Article donné (échange) */}
        <div style={st.section}>
          <Titre n="2" icone={<FaExchangeAlt />} touche={touches.articleDonne && lib("articleDonne")}>Le client prend un autre article ? <span className="at-muted" style={{ fontWeight: 400 }}>(échange, facultatif)</span></Titre>
          <ChercheArticle inputRef={refDonne} onAjout={ajouterDonne} placeholder="Scanner ou chercher l'article donné (même référence ou une autre)…" onErr={setErr} />
          {donnes.length === 0 && <div className="at-muted">Vide : simple retour, l'argent est rendu. Sinon scannez l'article donné : la différence se calcule toute seule.</div>}
          {donnes.length > 0 && (
            <div style={{ ...grilleDonne, ...st.entete, marginBottom: 4 }}>
              <span>Article donné</span><span style={{ textAlign: "center" }}>Qté</span><span style={{ textAlign: "right" }}>Prix TTC</span><span style={{ textAlign: "right" }}>Total</span><span />
            </div>
          )}
          {donnes.map((l, i) => (
            <div key={l.stock} style={{ ...grilleDonne, borderTop: "1px solid var(--gray-100, #f1f5f9)", padding: "6px 0" }}>
              <div style={{ minWidth: 0 }}>
                <b>{l.designation}</b>{l.code ? <span className="at-muted" style={{ fontSize: 12 }}> · {l.code}</span> : null}
                {Number(l.quantite) > Number(l.dispo) && <div style={{ color: "#ef4444", fontSize: 12 }}>Stock disponible : {l.dispo}</div>}
              </div>
              <input type="number" min="1" step="1" className="form-control-modern" style={{ textAlign: "center", padding: "6px 4px" }} aria-label={`Quantité donnée : ${l.designation}`}
                value={l.quantite} onFocus={(e) => e.target.select()} onChange={(e) => majDonne(i, { quantite: e.target.value })} />
              <input type="number" min="0" step="0.001" className="form-control-modern" style={{ textAlign: "right", fontWeight: 700, padding: "6px 6px" }}
                title="Prix de vente TTC par unité (modifiable)" aria-label={`Prix TTC donné : ${l.designation}`}
                value={l.prix} onFocus={(e) => e.target.select()} onChange={(e) => majDonne(i, { prix: e.target.value })} />
              <b style={{ textAlign: "right" }}>{tnd(Number(l.prix || 0) * Number(l.quantite || 0))}</b>
              <IconBtn title="Retirer" tone="danger" tabIndex={-1} onClick={() => setDonnes((ls) => ls.filter((_, j) => j !== i))}><FaTrash /></IconBtn>
            </div>
          ))}
        </div>

        {/* 3. Règlement */}
        <div style={{ ...st.section, background: "var(--gray-50, #f8fafc)", marginBottom: 6 }}>
          <Titre n="3" icone={<FaMoneyBillWave />} touche={touches.reglement && lib("reglement")}>Règlement</Titre>
          {!apercu ? (
            <div className="at-muted">{nbPris ? (apercuKo ? "Montant impossible à calculer : corrigez le message en haut (client ou n° du ticket)." : "Calcul…") : "Ajoutez ce qui revient : le montant se calcule tout seul (prix réellement payé)."}</div>
          ) : (
            <>
              <div className="d-flex justify-content-between"><span>Valeur reprise{apercu.ventes?.length ? ` (${apercu.ventes.join(", ")})` : ""}</span><b>{tnd(apercu.valeurRendue)}</b></div>
              {echange && <div className="d-flex justify-content-between"><span>Articles donnés</span><b>− {tnd(apercu.nouveau)}</b></div>}
              <hr className="my-2" />
              {complement > 0 ? (
                <div className="row g-2 align-items-end">
                  <div className="col-12 d-flex justify-content-between" style={{ fontSize: 18 }}><span>Le client paie</span><b style={{ color: "#047857" }}>{tnd(complement)}</b></div>
                  <div className="col-6">
                    <label className="form-label mb-1" style={st.entete}>Payé par</label>
                    <select ref={refReglement} className="form-control-modern" value={modePaie} onChange={(e) => setModePaie(e.target.value)}>
                      {MODES.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}
                    </select>
                  </div>
                  <div className="col-6">
                    <label className="form-label mb-1" style={st.entete}>Montant reçu{monnaie > 0 ? ` · monnaie ${tnd(monnaie)}` : ""}</label>
                    <input type="number" min="0" step="0.001" className="form-control-modern" placeholder={String(complement)} value={recu} onChange={(e) => setRecu(e.target.value)} />
                  </div>
                </div>
              ) : aRendre > 0 ? (
                <div className="row g-2 align-items-end">
                  <div className="col-12 d-flex justify-content-between" style={{ fontSize: 18 }}><span>À rendre au client</span><b style={{ color: "#b45309" }}>{tnd(aRendre)}</b></div>
                  <div className="col-12 col-md-7">
                    <select ref={refReglement} className="form-control-modern" value={modeRemb} onChange={(e) => setModeRemb(e.target.value)} aria-label="Mode de remboursement">
                      {MODES.map(([v, lb]) => <option key={v} value={v}>Rendre l'argent — {lb}</option>)}
                      {creditPossible && <option value="">Garder en crédit client</option>}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="d-flex justify-content-between" style={{ fontSize: 18 }}><span>Rien à payer, rien à rendre</span><b>0,000</b></div>
              )}
            </>
          )}
        </div>

        <div className="at-hint" style={{ fontStyle: "normal" }}>
          {nbDefectueux > 0 && <><b>{nbDefectueux} défectueux</b> : hors stock vendable, à suivre dans Stock → Défectueux. </>}
          Prix repris vide = prix payé (on peut le baisser, pas le dépasser).
          <div className="mt-1" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <FaKeyboard /> {LIBELLES_TOUCHES.filter(([a]) => touches[a]).map(([a, lb]) => <span key={a}><Kbd>{lib(a)}</Kbd> {lb}</span>)}
            <span><Kbd>Échap</Kbd> fermer</span>
            <span><Kbd>Entrée</Kbd> champ suivant</span><span><Kbd>B</Kbd>/<Kbd>D</Kbd> bon / défectueux</span>
          </div>
        </div>
      </div>
    </FormModal>
  );
};

export default RetourClientModal;
