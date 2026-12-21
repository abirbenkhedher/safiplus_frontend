import { useEffect, useState } from "react";
import { FaSlidersH, FaBoxes, FaPercent, FaHistory, FaSave, FaClone, FaFileInvoiceDollar, FaBell, FaStore, FaTrash } from "react-icons/fa";
import { getParametresAtelier, updateParametresAtelier } from "../../api/atelier";
import { getUsers } from "../../api/users";
import { getParametresVente } from "../../api/ventes";
import { useAuth } from "../../context/AuthContext";
import { Page, PageHeader, Card, Alert, Field, Tabs } from "../../components/atelier/ui";
import { useSearchParams } from "react-router-dom";
import { errMsg, dateFr } from "../../utils/atelier";
import { confirmer, demander } from "../../utils/dialog";
import RaccourcisClavier from "../../components/atelier/RaccourcisClavier";
import ParametresSms from "../../components/sms/ParametresSms";
import { SCOPES } from "../../utils/raccourcis";
const LABELS = {
  modeStock: { desactive: "Désactivé — dépenses et coûts déclarés", simplifie: "Simplifié — entrées / consommations, solde théorique", detaille: "Détaillé — mouvements, transferts, inventaires" },
  methodeValorisation: { CMP: "Coût moyen pondéré (recommandé)", FIFO: "FIFO — premier entré, premier sorti", MANUEL: "Coût manuel" },
};

const ROLE_LABEL = { ADMIN: "Admin", COMMERCIAL: "Commercial", REPARATEUR: "Réparateur" };
const RAPPEL_DEFAUT = { actif: true, intervalleMinutes: 5, tous: true, utilisateurs: [] };
const idDe = (u) => String(u?._id || u);

const Toggle = ({ id, label, hint, checked, disabled, onChange }) => (
  <div className="form-check form-switch mb-3">
    <input id={id} type="checkbox" role="switch" className="form-check-input" checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <label htmlFor={id} className="form-check-label" style={{ fontSize: 13.5 }}>{label}</label>
    {hint && <div className="at-hint" style={{ fontStyle: "normal" }}>{hint}</div>}
  </div>
);

const ParametresAtelier = () => {
  const { hasPermission, currentBoutique, boutiques, isAdmin, hasModule, smsDispo } = useAuth();
  // ✅ Onglet SMS : option SMS de la société + administrateur
  const ongletSms = smsDispo && isAdmin();
  const canEdit = hasPermission("parametres_atelier");
  // ✅ Admin : appliquer aussi ces paramètres à d'autres boutiques (copie ponctuelle)
  const autres = (boutiques || []).filter((b) => b._id !== currentBoutique?._id);
  const canPropager = canEdit && isAdmin() && autres.length > 0;
  const [cibles, setCibles] = useState([]);
  const [avecModeStock, setAvecModeStock] = useState(false);
  const toggleCible = (id) =>
    setCibles((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const [form, setForm] = useState(null);
  const [initialMode, setInitialMode] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  // ✅ Onglets : Atelier & stock · Ventes & documents · Autres boutiques (lien direct : ?onglet=ventes)
  const [sp] = useSearchParams();
  const [onglet, setOnglet] = useState(["atelier", "ventes", "raccourcis", "boutiques", "sms"].includes(sp.get("onglet")) ? sp.get("onglet") : "atelier");

  const load = async () => {
    try {
      const r = await getParametresAtelier();
      const data = r.data.data;
      // ✅ Mode complet jamais réglé : valeur effective (complet si la boutique a déjà des BC / BL)
      if (hasModule("commercial") && typeof data.commerce?.modeComplet !== "boolean") {
        try {
          const v = await getParametresVente();
          data.commerce = { ...(data.commerce || {}), modeComplet: !!v.data.data?.commerce?.modeComplet };
        } catch { /* valeur par défaut : simple */ }
      }
      // ✅ TVA par défaut actuelle placée en tête de liste (le 1er taux = défaut) : rien ne change à l'enregistrement
      if (Array.isArray(data.tauxTVAAutorises) && data.tauxTVA !== undefined && data.tauxTVA !== null) {
        const d = Number(data.tauxTVA);
        data.tauxTVAAutorises = [d, ...data.tauxTVAAutorises.map(Number).filter((t) => t !== d)];
      }
      setForm(data);
      setInitialMode(data.modeStock);
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
  };
  useEffect(() => { load(); }, []);

  // ✅ Employés de la boutique (choix des destinataires du rappel des retards)
  const [employes, setEmployes] = useState([]);
  useEffect(() => {
    if (!canEdit || !hasPermission("users")) return;
    getUsers()
      .then((r) => setEmployes((r?.data || []).filter((u) => u.isActive !== false && u.role !== "SUPER_ADMIN"
        && (!currentBoutique?._id || u.isOwner || (u.boutiques || []).some((b) => idDe(b) === String(currentBoutique._id))))))
      .catch(() => setEmployes([]));
  }, [canEdit, currentBoutique?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const rappel = { ...RAPPEL_DEFAUT, ...(form?.rappelRetard || {}) };
  const setRappel = (patch) => setForm((f) => ({ ...f, rappelRetard: { ...RAPPEL_DEFAUT, ...(f.rappelRetard || {}), ...patch } }));
  const rappelChoisis = (rappel.utilisateurs || []).map(idDe);
  const toggleEmploye = (id) => setRappel({
    utilisateurs: rappelChoisis.includes(id) ? rappelChoisis.filter((x) => x !== id) : [...rappelChoisis, id],
  });

  const save = async () => {
    const body = { ...form };
    // ✅ Rappel des retards : délai entier ≥ 5 min ; au moins un employé si « employés choisis »
    const delai = Number(rappel.intervalleMinutes);
    if (!Number.isInteger(delai) || delai < 5 || delai > 1440) {
      setMsg({ type: "danger", text: "Rappel des retards : le délai doit être un nombre entier de minutes, au minimum 5." });
      return;
    }
    if (rappel.actif && !rappel.tous && rappelChoisis.length === 0) {
      setMsg({ type: "danger", text: "Rappel des retards : cochez au moins un employé, ou choisissez « Tous les commerciaux et réparateurs »." });
      return;
    }
    body.rappelRetard = { ...rappel, intervalleMinutes: delai, utilisateurs: rappelChoisis };
    // ✅ Raccourcis : seules les touches différentes des valeurs par défaut sont enregistrées
    body.raccourcis = Object.fromEntries(Object.entries(SCOPES).map(([scope, s]) => [scope, Object.fromEntries(
      s.actions.map(([id, def]) => [id, form.raccourcis?.[scope]?.[id] ?? def]).filter(([id, t]) => t !== s.actions.find((a) => a[0] === id)[1])
    )]));
    if (form.modeStock !== initialMode) {
      const motif = await demander({
        title: "Changer le mode de stock",
        message: `De « ${initialMode} » vers « ${form.modeStock} ». Les historiques sont conservés.`,
        label: "Motif", required: false, confirmText: "Changer",
      });
      if (motif === null) return;
      body.confirmationModeStock = true;
      body.motifModeStock = motif;
    }
    if (cibles.length > 0) {
      const noms = autres.filter((b) => cibles.includes(b._id)).map((b) => b.nom).join(", ");
      const ok = await confirmer({ title: "Appliquer à d'autres boutiques", confirmText: "Appliquer", message:
        `Appliquer aussi ces paramètres à : ${noms} ?` +
        (avecModeStock ? `\n⚠️ Le mode de stock « ${form.modeStock} » sera aussi appliqué.` : "\n(Le mode de stock de ces boutiques ne change pas.)") });
      if (!ok) return;
      body.appliquerA = cibles;
      body.appliquerModeStock = avecModeStock;
    }
    setBusy(true);
    try {
      const r = await updateParametresAtelier(body);
      setMsg({ type: "success", text: r?.data?.message || "Paramètres enregistrés" });
      setCibles([]);
      setAvecModeStock(false);
      await load();
    } catch (e) { setMsg({ type: "danger", text: errMsg(e) }); }
    setBusy(false);
  };

  const sel = (k) => (
    <select className="form-control-modern" value={form[k]} disabled={!canEdit} onChange={(e) => set(k, e.target.value)}>
      {Object.entries(LABELS[k]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <Page>
      <PageHeader
        icon={<FaSlidersH />}
        title="Paramètres"
        subtitle={`Propres à la boutique ${currentBoutique?.nom || ""} — sans effet sur les autres boutiques`}
      >
        {canEdit && form && onglet !== "sms" && (
          <button className="btn-modern btn-modern-primary" onClick={save} disabled={busy}>
            <FaSave /> {busy ? "Enregistrement…" : "Enregistrer"}
          </button>
        )}
      </PageHeader>
      <Alert msg={msg?.text} type={msg?.type} onClose={() => setMsg(null)} />
      {!canEdit && form && <Alert type="info" msg="Lecture seule : la permission « Paramètres de l'atelier » est nécessaire pour modifier." />}

      {form && (
        <Tabs tabs={[["atelier", "Atelier & stock"], ...(hasModule("commercial") ? [["ventes", "Ventes & documents"], ["raccourcis", "Raccourcis clavier"]] : []), ["boutiques", "Autres boutiques & historique"], ...(ongletSms ? [["sms", "SMS"]] : [])]}
          value={onglet} onChange={setOnglet} />
      )}
      {form && (
        <div className="row g-3">
          {onglet === "atelier" && (<>
          <div className="col-12">
            <Card title="Identité de la boutique (tickets et factures)" icon={<FaStore />}>
              <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
                Imprimé sur les tickets de réparation, les factures{smsDispo ? " et en signature des SMS" : ""}. Champ vide : informations de la fiche boutique.
              </p>
              <div className="row g-3 align-items-start">
                {[
                  ["raisonSociale", "Nom affiché (raison sociale)", "col-12 col-md-6"],
                  ["adresse", "Adresse", "col-12 col-md-6"],
                  ["telephone", "Téléphone", "col-6 col-md-3"],
                  ["telephone2", "Téléphone 2", "col-6 col-md-3"],
                  ["email", "Email", "col-12 col-md-6"],
                ].map(([k, label, col]) => (
                  <Field key={k} label={label} col={col}>
                    <input className="form-control-modern" value={form.commerce?.[k] ?? ""} disabled={!canEdit}
                      onChange={(e) => set("commerce", { ...(form.commerce || {}), [k]: e.target.value })} />
                  </Field>
                ))}
                <Field label="Logo (ticket de réparation)" col="col-12 col-md-6">
                  <div className="d-flex align-items-center gap-3 flex-wrap">
                    {form.logo
                      ? <img src={form.logo} alt="Logo de la boutique" style={{ width: 64, height: 64, objectFit: "contain", border: "1px solid var(--border)", borderRadius: 8, background: "#fff" }} />
                      : <span className="at-muted" style={{ fontSize: 13 }}>Aucun logo</span>}
                    {canEdit && (<>
                      <label className="btn-modern btn-modern-secondary mb-0" style={{ cursor: "pointer" }}>
                        {form.logo ? "Changer" : "Choisir une image"}
                        <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          try { set("logo", await reduireLogo(file)); setMsg({ type: "info", text: "Logo prêt : cliquez sur « Enregistrer »." }); }
                          catch (err) { setMsg({ type: "danger", text: err.message }); }
                        }} />
                      </label>
                      {form.logo && (
                        <button type="button" className="btn-modern btn-modern-secondary" onClick={() => set("logo", "")}>
                          <FaTrash /> Retirer
                        </button>
                      )}
                    </>)}
                  </div>
                </Field>
              </div>
            </Card>
          </div>
          <div className="col-12 col-lg-6">
            <Card title="Stock et consommations" icon={<FaBoxes />} className="h-100">
              <div className="row g-3">
                <Field label="Gestion du stock" hint={form.modeStock !== initialMode ? "Le changement de mode sera confirmé à l'enregistrement." : undefined}>{sel("modeStock")}</Field>
                <Field label="Valorisation des pièces">{sel("methodeValorisation")}</Field>
              </div>
            </Card>
          </div>
          <div className="col-12 col-lg-6">
            <Card title="Bases de calcul et rémunération" icon={<FaPercent />} className="h-100">
              <Toggle id="ttc" label="Les prix de réparation et des articles sont saisis TTC" checked={form.prixTTC} disabled={!canEdit} onChange={(v) => set("prixTTC", v)}
                hint="Les commissions et la marge d'un dossier sont calculées sur le montant TTC." />
              <div className="row g-3 mb-3">
                {/* ✅ Le PREMIER taux de la liste = TVA par défaut (nouveaux produits, lignes libres) */}
                <Field label="Taux de TVA (%)" col="col-12"
                  hint={`Séparés par des virgules. Le premier est la TVA par défaut${(() => {
                    const premier = String(Array.isArray(form.tauxTVAAutorises) ? form.tauxTVAAutorises[0] ?? "" : form.tauxTVAAutorises ?? "").split(/[;, ]+/).filter(Boolean)[0];
                    return premier !== undefined && premier !== "" ? ` (actuellement ${premier} %)` : "";
                  })()}. Les flèches du champ TVA passent de l'un à l'autre.`}>
                  <input type="text" className="form-control-modern" placeholder="19, 7" disabled={!canEdit}
                    value={Array.isArray(form.tauxTVAAutorises) ? form.tauxTVAAutorises.join(", ") : (form.tauxTVAAutorises ?? "19, 7")}
                    onChange={(e) => set("tauxTVAAutorises", e.target.value)} />
                </Field>
              </div>
              <Toggle id="sav" label="Commissions sur les réparations SAV / garantie" checked={form.commissionSurSAV} disabled={!canEdit} onChange={(v) => set("commissionSurSAV", v)}
                hint="Désactivé par défaut pour éviter les doubles commissions." />
              <div className="at-alert at-alert-info mb-0">
                Montants arrondis au millime. Une commission validée conserve la règle appliquée : une modification ultérieure ne la recalcule jamais.
              </div>
            </Card>
          </div>
          <div className="col-12">
            <Card title="Rappel des réparations en retard" icon={<FaBell />}>
              <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
                Popup avec son qui liste les réparations « en cours » depuis plus de 48 h et oblige à écrire une observation.
                Les mêmes employés reçoivent les notifications quand Safiteck est fermé (de 9 h à 18 h).
              </p>
              <Toggle id="rappel-actif" label="Activer le rappel des réparations en retard" checked={rappel.actif} disabled={!canEdit}
                onChange={(v) => setRappel({ actif: v })} />
              {rappel.actif && (<>
                <div className="row g-3 mb-3">
                  <Field label="Afficher la popup toutes les (minutes)" col="col-12 col-sm-6 col-lg-4" hint="Minimum 5 minutes.">
                    <input type="number" min="5" max="1440" step="1" className="form-control-modern" disabled={!canEdit}
                      value={rappel.intervalleMinutes}
                      onChange={(e) => setRappel({ intervalleMinutes: e.target.value === "" ? "" : Number(e.target.value) })}
                      onBlur={() => setRappel({ intervalleMinutes: Math.min(1440, Math.max(5, Math.round(Number(rappel.intervalleMinutes) || 5))) })} />
                  </Field>
                </div>
                <label className="form-label">Employés qui reçoivent le rappel</label>
                <div className="d-flex flex-column gap-2 mb-2">
                  <div className="form-check">
                    <input id="rappel-tous" type="radio" name="rappel-qui" className="form-check-input" disabled={!canEdit}
                      checked={rappel.tous} onChange={() => setRappel({ tous: true })} />
                    <label htmlFor="rappel-tous" className="form-check-label" style={{ fontSize: 13.5 }}>Tous les commerciaux et réparateurs</label>
                  </div>
                  <div className="form-check">
                    <input id="rappel-choix" type="radio" name="rappel-qui" className="form-check-input" disabled={!canEdit}
                      checked={!rappel.tous} onChange={() => setRappel({ tous: false })} />
                    <label htmlFor="rappel-choix" className="form-check-label" style={{ fontSize: 13.5 }}>Seulement les employés choisis</label>
                  </div>
                </div>
                {!rappel.tous && (
                  employes.length === 0 ? (
                    <div className="at-muted">Aucun employé à afficher (la permission « Utilisateurs » est nécessaire pour les choisir).</div>
                  ) : (
                    <div className="rappel-employes">
                      {employes.map((u) => (
                        <div key={u._id} className="form-check">
                          <input id={`rappel-${u._id}`} type="checkbox" className="form-check-input" disabled={!canEdit}
                            checked={rappelChoisis.includes(String(u._id))} onChange={() => toggleEmploye(String(u._id))} />
                          <label htmlFor={`rappel-${u._id}`} className="form-check-label" style={{ fontSize: 13.5 }}>
                            {`${u.firstName || ""} ${u.lastName || ""}`.trim() || u.username}{" "}
                            <span className="at-chip">{ROLE_LABEL[u.role] || u.role}</span>
                          </label>
                        </div>
                      ))}
                    </div>
                  )
                )}
              </>)}
              <style>{`.rappel-employes { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px 16px; }`}</style>
            </Card>
          </div>
          </>)}
          {onglet === "sms" && ongletSms && <ParametresSms />}
          {onglet === "raccourcis" && hasModule("commercial") && (
            <RaccourcisClavier value={form.raccourcis} disabled={!canEdit} onChange={(v) => set("raccourcis", v)} />
          )}
          {onglet === "ventes" && hasModule("commercial") && <div className="col-12">
            <Card title="Documents de vente (devis, factures, avoirs)" icon={<FaFileInvoiceDollar />}>
              <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
                Mentions des documents de cette boutique (nom, adresse, téléphone et logo : onglet « Atelier & stock »). Les documents déjà validés gardent l'en-tête de leur date de validation.
              </p>
              <div className="row g-3">
                {[
                  ["matriculeFiscal", "Matricule fiscal", "col-12 col-md-3"],
                  ["registreCommerce", "Registre de commerce", "col-12 col-md-3"],
                  ["rib", "RIB (affiché sur les factures)", "col-12 col-md-6"],
                  ["piedPage", "Pied de page / mentions", "col-12 col-md-6"],
                ].map(([k, label, col]) => (
                  <Field key={k} label={label} col={col}>
                    <input className="form-control-modern" value={form.commerce?.[k] ?? ""} disabled={!canEdit}
                      onChange={(e) => set("commerce", { ...(form.commerce || {}), [k]: e.target.value })} />
                  </Field>
                ))}
                <div className="col-12">
                  <Toggle id="mode-complet" label="Mode complet : bons de commande et bons de livraison"
                    hint="Désactivé (recommandé pour une boutique) : seulement les tickets, devis, factures et retours. Rien n'est supprimé, ces documents sont juste masqués."
                    checked={form.commerce?.modeComplet} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), modeComplet: v })} />
                </div>
                <div className="col-12">
                  <Toggle id="commerce-ttc" label="Prix commerce (caisse, devis, factures) saisis TTC"
                    checked={form.commerce?.prixTTC !== false} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), prixTTC: v })} />
                </div>
                <div className="col-12">
                  <Toggle id="caisse-obl" label="Caisse obligatoire : refuser les paiements en espèces tant que la caisse n'est pas ouverte"
                    checked={form.commerce?.caisseObligatoire} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), caisseObligatoire: v })} />
                </div>
                <div className="col-12">
                  <Toggle id="titres-plafond" label="Limite de crédit des employés : compter les traites et chèques reçus tant qu'ils ne sont pas encaissés (sinon ils libèrent la limite dès leur réception)"
                    checked={!!form.commerce?.titresDansPlafond} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), titresDansPlafond: v })} />
                </div>
                <div className="col-12">
                  <Toggle id="fournisseurs-hors-caisse" label="Les paiements aux fournisseurs ne passent pas par la caisse (factures d'achat, paiements et avances fournisseur payés avec un autre argent que le tiroir)"
                    checked={!!form.commerce?.fournisseursHorsCaisse} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), fournisseursHorsCaisse: v })} />
                </div>
                {/* ✅ §2.8 Entreprise assujettie : contrôle de la TVA avant validation des factures et BL */}
                <div className="col-12">
                  <Toggle id="assujetti-tva" label="Entreprise assujettie à la TVA : une facture ou un BL ne se valide pas avec un article dont la TVA n'est pas renseignée (au comptoir : simple avertissement)"
                    checked={form.commerce?.assujettiTVA !== false} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), assujettiTVA: v })} />
                </div>
                {/* ✅ §2.5 Règles de facturation des tickets (à faire valider par le comptable) */}
                <div className="col-12">
                  <Toggle id="ft-passager" label="Facturation des tickets : regroupement sous « Client passager » autorisé (jamais à la place d'un client identifié par son matricule fiscal)"
                    checked={form.commerce?.facturationTickets?.passagerAutorise !== false} disabled={!canEdit}
                    onChange={(v) => set("commerce", { ...(form.commerce || {}), facturationTickets: { ...(form.commerce?.facturationTickets || {}), passagerAutorise: v } })} />
                </div>
                <Field label="Facturation des tickets : âge maximum d'un ticket (jours, 0 = sans limite)" col="col-12 col-md-6">
                  <input type="number" min="0" step="1" className="form-control-modern" value={form.commerce?.facturationTickets?.delaiMaxJours ?? 0} disabled={!canEdit}
                    onChange={(e) => set("commerce", { ...(form.commerce || {}), facturationTickets: { ...(form.commerce?.facturationTickets || {}), delaiMaxJours: Number(e.target.value) || 0 } })} />
                </Field>
                {[
                  ["timbreFiscal", "Timbre fiscal (TND, factures)", "0.001"],
                  ["validiteDevisJours", "Validité des devis (jours)", "1"],
                  ["delaiPaiementJours", "Délai de paiement (jours)", "1"],
                ].map(([k, label, step]) => (
                  <Field key={k} label={label} col="col-12 col-md-4">
                    <input type="number" min="0" step={step} className="form-control-modern" value={form.commerce?.[k] ?? 0} disabled={!canEdit}
                      onChange={(e) => set("commerce", { ...(form.commerce || {}), [k]: e.target.value })} />
                  </Field>
                ))}
              </div>
            </Card>
          </div>}
          {onglet === "boutiques" && !canPropager && !(form.historiqueModeStock || []).length && (
            <div className="col-12 at-muted">Rien à afficher : une seule boutique et aucun changement de mode de stock.</div>
          )}
          {onglet === "boutiques" && canPropager && (
            <div className="col-12">
              <Card title="Appliquer aussi à d'autres boutiques" icon={<FaClone />}>
                <p className="at-hint" style={{ fontStyle: "normal", marginTop: 0 }}>
                  Copie ponctuelle à l'enregistrement : chaque boutique garde ensuite ses propres paramètres.
                </p>
                <div className="d-flex flex-wrap gap-3 mb-2">
                  {autres.map((b) => (
                    <div key={b._id} className="form-check">
                      <input id={`cible-${b._id}`} type="checkbox" className="form-check-input"
                        checked={cibles.includes(b._id)} onChange={() => toggleCible(b._id)} />
                      <label htmlFor={`cible-${b._id}`} className="form-check-label" style={{ fontSize: 13.5 }}>
                        {b.nom} <span className="at-chip">{b.code}</span>
                      </label>
                    </div>
                  ))}
                </div>
                {cibles.length > 0 && (
                  <Toggle id="avec-mode" label="Appliquer aussi le mode de stock (changement historisé dans chaque boutique)"
                    checked={avecModeStock} onChange={setAvecModeStock} />
                )}
              </Card>
            </div>
          )}
          {onglet === "boutiques" && (form.historiqueModeStock || []).length > 0 && (
            <div className="col-12">
              <Card title="Historique des changements de mode de stock" icon={<FaHistory />}>
                <div className="d-flex flex-column gap-2">
                  {form.historiqueModeStock.map((h, i) => (
                    <div key={i} className="at-chip" style={{ alignSelf: "flex-start" }}>
                      {dateFr(h.date)} · <b>{h.ancien}</b> → <b>{h.nouveau}</b>{h.motif ? ` · ${h.motif}` : ""}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </Page>
  );
};

// ✅ Logo de la boutique : réduit à 300 px max dans le navigateur (PNG, sinon JPEG si trop lourd)
const LOGO_MAX_OCTETS = 150 * 1024;
const reduireLogo = (file) => new Promise((resolve, reject) => {
  if (!/^image\/(png|jpe?g|webp)$/.test(file?.type || "")) { reject(new Error("Choisissez une image PNG, JPEG ou WebP")); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 300 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let data = c.toDataURL("image/png");
    if (data.length > LOGO_MAX_OCTETS) {
      ctx.globalCompositeOperation = "destination-over"; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      data = c.toDataURL("image/jpeg", 0.85);
    }
    URL.revokeObjectURL(url);
    if (data.length > LOGO_MAX_OCTETS) reject(new Error("Logo trop lourd, même réduit : choisissez une image plus simple"));
    else resolve(data);
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image illisible")); };
  img.src = url;
});

export default ParametresAtelier;
