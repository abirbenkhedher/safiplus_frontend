import { useEffect, useMemo, useRef, useState } from "react";
import { FaMobileAlt, FaQrcode, FaUnlink, FaCommentDots, FaHistory, FaRedo, FaUndo, FaPaperPlane, FaSave, FaCopy, FaBolt } from "react-icons/fa";
import { Card, Alert, Field, Table, FormModal } from "../atelier/ui";
import { useAuth } from "../../context/AuthContext";
import { errMsg } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";
import { rendreSms, infosSms, versGsm, resumeSms } from "../../utils/sms";
import {
  getEtatSms, lierTelephoneSms, delierTelephoneSms, getMessagesSms, renvoyerSms,
  getModelesSms, enregistrerModeleSms, essaiSms,
} from "../../api/sms";

// ============================================================
// ✅ Paramètres → SMS (option SMS de la société, administrateur)
//  1. Téléphone SMS de la boutique (QR code, voyant, batterie)
//  2. Modèles de SMS par statut (variables, aperçu, compteur, essai)
//  3. Historique des SMS (filtres, renvoi des échecs)
// ============================================================

const depuis = (d) => {
  if (!d) return "jamais";
  const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} j`;
};
const dateHeure = (d) => (d ? new Date(d).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");

const STATUTS_SMS = {
  en_attente: ["warning", "⏳ En attente"],
  reserve: ["warning", "⏳ En cours"],
  envoye: ["primary", "📤 Envoyé"],
  delivre: ["success", "✅ Délivré"],
  echec: ["danger", "❌ Échec"],
};
const ORIGINES = { reparation: "Réparation", manuel: "Message", test: "Essai" };

// ------------------------------------------------------------
// 1. Téléphone(s)
// ------------------------------------------------------------
const Telephones = ({ etat, recharger, setMsg }) => {
  const { currentBoutique } = useAuth();
  const [lien, setLien] = useState(null); // { qr, config, remplace }
  const [nom, setNom] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [busy, setBusy] = useState(false);
  const tels = etat?.telephones || [];
  const telBoutique = tels.find((t) => String(t.boutique?._id || t.boutique) === String(currentBoutique?._id));

  const lier = async () => {
    setBusy(true);
    try {
      const r = await lierTelephoneSms(nom.trim());
      setLien(r.data.data);
      recharger();
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); setOuvert(false); }
    finally { setBusy(false); }
  };
  const delier = async (t) => {
    if (!(await confirmer({ title: "Délier le téléphone", message: `« ${t.nom} » ne pourra plus envoyer de SMS. Les SMS en attente partiront quand un autre téléphone sera lié.`, confirmText: "Délier", variant: "danger" }))) return;
    try { await delierTelephoneSms(t._id); setMsg({ type: "success", text: "Téléphone délié." }); recharger(); }
    catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };
  const copier = async (texte) => {
    try { await navigator.clipboard.writeText(texte); setMsg({ type: "success", text: "Copié." }); } catch { /* presse-papiers refusé */ }
  };
  const fermer = () => { setOuvert(false); setLien(null); setNom(""); };

  return (
    <Card title="Téléphone SMS" icon={<FaMobileAlt />}
      actions={currentBoutique && (
        <button type="button" className="btn-modern btn-modern-primary" onClick={() => { setNom(telBoutique?.nom || ""); setOuvert(true); }}>
          <FaQrcode /> {telBoutique ? "Remplacer le téléphone" : "Lier un téléphone"}
        </button>
      )}>
      <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
        Les SMS partent du téléphone Android de chaque boutique, avec sa carte SIM : le client voit le numéro de la boutique.
        Gardez ce téléphone allumé, branché et connecté à internet.
      </p>
      <div style={{ fontSize: 13.5, marginBottom: 10 }}>
        <b>{etat?.utilises ?? "…"}</b> SMS ce mois{etat?.quota ? <> sur <b>{etat.quota}</b> autorisés</> : ""}
        {etat?.quota > 0 && etat.utilises >= etat.quota && <span className="badge-modern badge-modern-danger" style={{ marginLeft: 8 }}>Limite atteinte</span>}
      </div>
      {!currentBoutique && <div className="at-hint" style={{ fontStyle: "normal" }}>Choisissez une boutique (en haut de l'écran) pour lier son téléphone.</div>}
      {tels.length === 0 ? (
        <div className="at-muted">Aucun téléphone lié : les SMS ne partent pas.</div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {tels.map((t) => (
            <div key={t._id} className="d-flex align-items-center gap-3 flex-wrap" style={{ padding: "10px 12px", border: "1px solid var(--border)", borderRadius: 10, background: "var(--surface)" }}>
              <span title={t.connecte ? "Connecté" : "Déconnecté"} style={{ fontSize: 16 }}>{t.connecte ? "🟢" : "🔴"}</span>
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontWeight: 600 }}>{t.nom} <span className="at-muted">· {t.boutique?.nom || ""}</span></div>
                <div className="at-muted">
                  {t.connecte ? "Connecté" : `Déconnecté — dernier signal ${depuis(t.dernierSignal)}`}
                  {t.batterie !== null && t.batterie !== undefined && <> · 🔋 {t.batterie} %{t.enCharge ? <FaBolt size={10} title="En charge" /> : null}</>}
                  {t.reseau && <> · {t.reseau}</>}
                  {t.modele && <> · {t.modele}</>}
                </div>
              </div>
              <button type="button" className="btn-modern btn-modern-outline" onClick={() => delier(t)} title="Délier ce téléphone">
                <FaUnlink /> Délier
              </button>
            </div>
          ))}
        </div>
      )}

      <FormModal show={ouvert} title={lien ? "Scannez ce QR code avec le téléphone" : "Lier un téléphone"} onClose={fermer}
        onSubmit={lien ? undefined : lier} submitLabel="Créer le QR code" busy={busy}>
        {!lien ? (
          <>
            {telBoutique && <Alert type="warning" msg={`« ${telBoutique.nom} » sera remplacé : il ne pourra plus envoyer de SMS.`} />}
            <Field label="Nom du téléphone (pour le reconnaître)" hint={`Boutique : ${currentBoutique?.nom || ""}`}>
              <input className="form-control-modern" maxLength={60} value={nom} placeholder="Ex. Samsung du comptoir" autoFocus
                onChange={(e) => setNom(e.target.value)} />
            </Field>
          </>
        ) : (
          <div className="text-center">
            <img src={lien.qr} alt="QR code de liaison du téléphone SMS" style={{ width: 260, maxWidth: "100%", background: "#fff", padding: 8, borderRadius: 8 }} />
            <ol className="text-start" style={{ fontSize: 13.5, marginTop: 14, paddingLeft: 20 }}>
              <li>Installez l'application <b>Safiteck SMS</b> sur le téléphone Android de la boutique.</li>
              <li>Ouvrez-la et scannez ce QR code.</li>
              <li>Le voyant passe au vert ici : les SMS partent.</li>
            </ol>
            <div className="at-hint" style={{ fontStyle: "normal" }}>
              Ce QR code ne s'affiche qu'une fois. Perdu ? Cliquez de nouveau sur « Remplacer le téléphone ».
            </div>
            <details className="text-start" style={{ marginTop: 10, fontSize: 12.5 }}>
              <summary>Code de liaison (saisie manuelle)</summary>
              <div className="d-flex gap-2 align-items-center mt-2">
                <code style={{ wordBreak: "break-all", flex: 1 }}>{lien.config.jeton}</code>
                <button type="button" className="btn-modern btn-modern-outline" onClick={() => copier(lien.config.jeton)}><FaCopy /></button>
              </div>
              <div className="at-muted mt-1">Adresse : {lien.config.url}</div>
            </details>
          </div>
        )}
      </FormModal>
    </Card>
  );
};

// ------------------------------------------------------------
// 2. Modèles par statut
// ------------------------------------------------------------
const Compteur = ({ texte, onCorriger }) => {
  const i = infosSms(texte);
  const corrige = versGsm(texte);
  return (
    <div className="at-muted" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
      <span style={{ color: i.parties > 1 ? "var(--warning, #d97706)" : undefined, fontWeight: i.parties > 1 ? 600 : 400 }}>{resumeSms(i)}</span>
      {i.unicode && (
        <span style={{ color: "var(--warning, #d97706)" }}>
          · « {i.horsGsm.slice(0, 5).join(" ")} » : 70 caractères par SMS au lieu de 160
          {onCorriger && corrige !== texte && (
            <button type="button" className="btn-link" style={{ border: "none", background: "none", color: "var(--primary)", padding: "0 4px", fontSize: 12.5 }}
              onClick={() => onCorriger(corrige)}>Remplacer (ê → e, ç → c…)</button>
          )}
        </span>
      )}
    </div>
  );
};

const Modeles = ({ setMsg }) => {
  const { currentBoutique, user } = useAuth();
  const [data, setData] = useState(null);
  const [brouillons, setBrouillons] = useState({}); // statusId → { texte, actif }
  const [busy, setBusy] = useState(null);
  const champs = useRef({});
  const dernier = useRef(null);

  const charger = async () => {
    try {
      const r = await getModelesSms();
      setData(r.data.data);
      setBrouillons({});
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };
  useEffect(() => { charger(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const exemple = useMemo(() => {
    const ex = Object.fromEntries((data?.variables || []).map((v) => [v.cle, v.exemple]));
    if (currentBoutique?.nom) ex.boutique = currentBoutique.nom;
    return ex;
  }, [data, currentBoutique]);

  const valeur = (s) => ({ texte: brouillons[s._id]?.texte ?? s.texte, actif: brouillons[s._id]?.actif ?? s.actif });
  const modifier = (s, champ, v) => setBrouillons((b) => ({ ...b, [s._id]: { ...valeur(s), ...(b[s._id] || {}), [champ]: v } }));
  const modifie = (s) => !!brouillons[s._id] && (valeur(s).texte !== s.texte || valeur(s).actif !== s.actif);

  const inserer = (cle) => {
    const id = dernier.current;
    const s = data?.statuts.find((x) => x._id === id);
    if (!s) { setMsg({ type: "info", text: "Cliquez d'abord dans un message, puis sur la variable à insérer." }); return; }
    const el = champs.current[id];
    const t = valeur(s).texte;
    const pos = el ? el.selectionStart ?? t.length : t.length;
    const nouveau = `${t.slice(0, pos)}{${cle}}${t.slice(el ? el.selectionEnd ?? pos : pos)}`;
    modifier(s, "texte", nouveau);
    requestAnimationFrame(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = pos + cle.length + 2; } });
  };

  const enregistrer = async (s, corps) => {
    setBusy(s._id);
    try {
      const r = await enregistrerModeleSms(s._id, corps || valeur(s));
      setData((d) => ({ ...d, statuts: d.statuts.map((x) => (x._id === s._id ? r.data.data : x)) }));
      setBrouillons((b) => { const n = { ...b }; delete n[s._id]; return n; });
      setMsg({ type: "success", text: `Modèle « ${s.label} » enregistré.` });
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
    finally { setBusy(null); }
  };
  const essayer = async (s) => {
    const tel = await demander({ title: "SMS d'essai", message: `Le message « ${s.label} » sera envoyé avec des valeurs d'exemple.`, label: "Numéro de téléphone", type: "tel", defaultValue: user?.phone || "", confirmText: "Envoyer", variant: "info" });
    if (!tel) return;
    try { const r = await essaiSms(valeur(s).texte, tel); setMsg({ type: "success", text: r.data.message }); }
    catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };

  if (!data) return null;
  return (
    <Card title="Modèles de SMS par statut" icon={<FaCommentDots />}>
      <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
        Quand une réparation passe à un statut <b>activé</b>, la case « 📱 Envoyer un SMS au client » apparaît. Les modèles servent à toutes les boutiques de la société.
      </p>
      <div className="d-flex flex-wrap gap-2 align-items-center" style={{ marginBottom: 12 }}>
        <span className="at-muted">Insérer :</span>
        {data.variables.map((v) => (
          <button key={v.cle} type="button" className="btn-modern btn-modern-outline" style={{ padding: "3px 9px", fontSize: 12 }}
            title={`${v.libelle} — ex. ${v.exemple}`} onMouseDown={(e) => e.preventDefault()} onClick={() => inserer(v.cle)}>
            {`{${v.cle}}`}
          </button>
        ))}
      </div>
      <div className="d-flex flex-column gap-3">
        {data.statuts.map((s) => {
          const v = valeur(s);
          const apercu = rendreSms(v.texte, exemple);
          return (
            <div key={s._id} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: 12, opacity: v.actif ? 1 : 0.75, background: "var(--surface)" }}>
              <div className="d-flex align-items-center gap-2 flex-wrap" style={{ marginBottom: 8 }}>
                <span style={{ width: 10, height: 10, borderRadius: "50%", background: s.color || "var(--gray-400)", display: "inline-block" }} />
                <b style={{ flex: 1 }}>{s.label}</b>
                <div className="form-check form-switch m-0">
                  <input id={`sms-${s._id}`} type="checkbox" role="switch" className="form-check-input" checked={!!v.actif}
                    onChange={(e) => modifier(s, "actif", e.target.checked)} />
                  <label htmlFor={`sms-${s._id}`} className="form-check-label" style={{ fontSize: 13 }}>{v.actif ? "SMS activé" : "Pas de SMS"}</label>
                </div>
              </div>
              <textarea
                ref={(el) => { champs.current[s._id] = el; }}
                className="form-control-modern" rows={2} maxLength={640} style={{ width: "100%", resize: "vertical" }}
                value={v.texte} placeholder="Écrivez le message (ex. Bonjour {client}, …)"
                onFocus={() => { dernier.current = s._id; }}
                onChange={(e) => modifier(s, "texte", e.target.value)} />
              <Compteur texte={apercu} onCorriger={() => modifier(s, "texte", versGsm(v.texte))} />
              {v.texte && (
                <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: "var(--primary-light, #eef2ff)", fontSize: 13, whiteSpace: "pre-wrap" }}>
                  <span className="at-muted" style={{ display: "block", fontSize: 11 }}>Aperçu (exemple)</span>
                  {apercu}
                </div>
              )}
              <div className="d-flex gap-2 flex-wrap justify-content-end" style={{ marginTop: 8 }}>
                {!s.parDefaut && s.texteDefaut && (
                  <button type="button" className="btn-modern btn-modern-outline" disabled={busy === s._id}
                    onClick={() => enregistrer(s, { texte: "", actif: null })} title="Revenir au texte proposé par Safiteck">
                    <FaUndo /> Texte par défaut
                  </button>
                )}
                {v.texte && (
                  <button type="button" className="btn-modern btn-modern-outline" onClick={() => essayer(s)}>
                    <FaPaperPlane /> M'envoyer un essai
                  </button>
                )}
                {modifie(s) && (
                  <button type="button" className="btn-modern btn-modern-primary" disabled={busy === s._id} onClick={() => enregistrer(s)}>
                    <FaSave /> {busy === s._id ? "Enregistrement…" : "Enregistrer"}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
};

// ------------------------------------------------------------
// 3. Historique
// ------------------------------------------------------------
const Historique = ({ setMsg, version }) => {
  const [filtres, setFiltres] = useState({ statut: "", du: "", au: "", q: "" });
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ data: [], total: 0, pages: 1 });

  const charger = async () => {
    try {
      const r = await getMessagesSms({ ...filtres, page });
      setRes(r.data);
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };
  useEffect(() => {
    const t = setTimeout(charger, 250);
    return () => clearTimeout(t);
  }, [filtres, page, version]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => { setFiltres((f) => ({ ...f, [k]: v })); setPage(1); };
  const renvoyer = async (m) => {
    try { const r = await renvoyerSms(m._id); setMsg({ type: "success", text: r.data.message }); charger(); }
    catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };

  return (
    <Card title="Historique des SMS" icon={<FaHistory />}
      actions={<button type="button" className="btn-modern btn-modern-outline" onClick={charger} title="Actualiser"><FaRedo /></button>}>
      <div className="row g-2" style={{ marginBottom: 10 }}>
        <div className="col-6 col-md-3">
          <select className="form-control-modern" style={{ width: "100%" }} value={filtres.statut} onChange={(e) => set("statut", e.target.value)}>
            <option value="">Tous les statuts</option>
            <option value="en_cours">En attente</option>
            <option value="envoye">Envoyés / délivrés</option>
            <option value="echec">Échecs</option>
          </select>
        </div>
        <div className="col-6 col-md-2"><input type="date" className="form-control-modern" style={{ width: "100%" }} value={filtres.du} onChange={(e) => set("du", e.target.value)} title="Du" /></div>
        <div className="col-6 col-md-2"><input type="date" className="form-control-modern" style={{ width: "100%" }} value={filtres.au} onChange={(e) => set("au", e.target.value)} title="Au" /></div>
        <div className="col-6 col-md-5"><input type="search" className="form-control-modern" style={{ width: "100%" }} placeholder="Client, téléphone, n° de réparation, texte…" value={filtres.q} onChange={(e) => set("q", e.target.value)} /></div>
      </div>
      <Table tableId="sms-historique" rows={res.data} empty="Aucun SMS pour ces filtres"
        cols={[
          { label: "Date", render: (m) => <span style={{ whiteSpace: "nowrap" }}>{dateHeure(m.createdAt)}</span> },
          { label: "Client", render: (m) => <div style={{ minWidth: 110 }}><div>{m.clientNom || "—"}</div><div className="at-muted">{m.telephone}</div></div> },
          { label: "Message", render: (m) => <div style={{ minWidth: 220, maxWidth: 380, fontSize: 12.5, whiteSpace: "pre-wrap" }}>{m.message}{m.erreur && m.statut !== "delivre" && m.statut !== "envoye" ? <div style={{ color: "var(--danger)", marginTop: 2 }}>⚠️ {m.erreur}</div> : null}</div> },
          { label: "Origine", render: (m) => <div className="at-muted">{ORIGINES[m.origine?.type] || "—"}{m.origine?.numero ? ` ${m.origine.numero}` : ""}{m.origine?.statut && m.origine.type === "reparation" ? ` · ${m.origine.statut}` : ""}</div> },
          { label: "Boutique", render: (m) => <span className="at-muted">{m.boutique?.nom || ""}</span> },
          { label: "Statut", render: (m) => { const [c, l] = STATUTS_SMS[m.statut] || ["gray", m.statut]; return <span className={`badge-modern badge-modern-${c}`} style={{ whiteSpace: "nowrap" }}>{l}</span>; } },
          { label: "", render: (m) => (m.statut === "echec" ? <button type="button" className="btn-modern btn-modern-outline" style={{ whiteSpace: "nowrap" }} onClick={() => renvoyer(m)}><FaRedo /> Renvoyer</button> : null) },
        ]} />
      {res.pages > 1 && (
        <div className="d-flex justify-content-between align-items-center" style={{ marginTop: 8 }}>
          <span className="at-muted">{res.total} SMS</span>
          <div className="d-flex gap-2 align-items-center">
            <button type="button" className="btn-modern btn-modern-outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>‹</button>
            <span className="at-muted">{page} / {res.pages}</span>
            <button type="button" className="btn-modern btn-modern-outline" disabled={page >= res.pages} onClick={() => setPage((p) => p + 1)}>›</button>
          </div>
        </div>
      )}
    </Card>
  );
};

// ------------------------------------------------------------
const ParametresSms = () => {
  const [msg, setMsg] = useState(null);
  const [etat, setEtat] = useState(null);
  const [version, setVersion] = useState(0);
  const recharger = async () => {
    try { setEtat((await getEtatSms()).data.data); setVersion((v) => v + 1); }
    catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };
  useEffect(() => {
    recharger();
    // Voyant du téléphone : actualisé toutes les 30 s
    const t = setInterval(() => { getEtatSms().then((r) => setEtat(r.data.data)).catch(() => {}); }, 30000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="col-12"><Alert msg={msg?.text} type={msg?.type} onClose={() => setMsg(null)} /></div>
      <div className="col-12">
        {etat?.passerelle === 'plateforme' ? (
          <Card title="Envoi des SMS" icon={<FaMobileAlt />}>
            <p className="at-hint" style={{ fontStyle: 'normal', marginTop: 0 }}>Les SMS sont envoyés par Safiteck : aucun téléphone à installer.</p>
            <div style={{ fontSize: 13.5 }}><b>{etat.utilises}</b> SMS ce mois{etat.quota ? <> sur <b>{etat.quota}</b> autorisés</> : ''}</div>
          </Card>
        ) : <Telephones etat={etat} recharger={recharger} setMsg={setMsg} />}
      </div>
      <div className="col-12"><Modeles setMsg={setMsg} /></div>
      <div className="col-12"><Historique setMsg={setMsg} version={version} /></div>
    </>
  );
};

export default ParametresSms;
