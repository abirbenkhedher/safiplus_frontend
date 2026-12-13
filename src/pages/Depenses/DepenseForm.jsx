import { useEffect, useState } from "react";
import { FaTimes } from "react-icons/fa";
import { createDepense, updateDepense, getCategoriesOccasion } from "../../api/depenses";
import { useAuth } from "../../context/AuthContext";
import { useFamilles } from "../../hooks/useFamilles";
import { getReparations } from "../../api/reparations";
import { ScanButton } from "../../components/common/ScanCode";
import { AFFECTATIONS, affectationDe, affectationParDefaut, choixAffectationUtile } from "../../utils/affectationDepense";

const CATEGORIES_DIVERSE = ["Transport", "Nettoyage", "Fourniture", "Loyer", "Salaire", "Autre"];
const MODES_PAIEMENT = [
  { value: "ESPECES", label: "Espèces" },
  { value: "CHEQUE", label: "Chèque" },
  { value: "TRAITE", label: "Traite" },
  { value: "VIREMENT", label: "Virement" },
  { value: "CARTE", label: "Carte" },
];

const DepenseForm = ({ depense, onClose, onSaved, reparationInitiale = null }) => {
  const isEdit = !!depense;
  // ✅ Vue globale = consultation : on n'y saisit que des dépenses ADMINISTRATIVES
  // (les dépenses d'une boutique se saisissent dans la boutique)
  const { isAllBoutiques, hasModule, espaceActif } = useAuth();
  const familles = useFamilles();
  // ✅ Activité qui supporte la dépense ; choix masqué si la société n'a qu'un module
  const atelierDispo = hasModule("atelier");
  const choixActivite = choixAffectationUtile(hasModule);
  const affectationInitiale = depense
    ? affectationDe(depense)
    : !choixActivite ? affectationParDefaut(hasModule) : espaceActif === "commerce" ? "COMMERCE" : "ATELIER";

  const [form, setForm] = useState({
    type: depense?.type || (atelierDispo && affectationInitiale === "ATELIER" ? "REPARATION" : "DIVERSE"),
    affectation: affectationInitiale || "ATELIER",
    montant: depense?.montant ?? "",
    categorieDiverse: depense?.categorieDiverse || "",
    motifDiverse: depense?.motifDiverse || "",
    fournisseur: depense?.fournisseur || "",
    factureNumero: depense?.factureNumero || "",
    designation: depense?.designation || "",
    dateDepense: depense?.dateDepense
      ? new Date(depense.dateDepense).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10),
    modePaiement: depense?.modePaiement || "ESPECES",
    observation: depense?.observation || "",
    // ✅ Famille concernée ("" = générale, répartie sur toutes les familles)
    famille: depense?.famille?._id || depense?.famille || "",
    // ✅ Vente occasion : catégorie concernée (vente GSM occasion / vente PC occasion)
    categorieVente: depense?.occasion?.categorieVente?._id || depense?.occasion?.categorieVente || "",
  });
  // ✅ Dépense directe : dossier de réparation concerné (null = dépense générale)
  const [dossier, setDossier] = useState(
    depense?.reparation
      ? { ...depense.reparation, categorie: depense.categorie ? { ...depense.categorie, famille: depense.famille } : null }
      : reparationInitiale || null
  );
  const [nature, setNature] = useState(depense?.reparation || reparationInitiale ? "directe" : "generale");
  const [catsOccasion, setCatsOccasion] = useState([]);
  useEffect(() => {
    getCategoriesOccasion().then((r) => setCatsOccasion(r.data.data || [])).catch(() => {});
  }, []);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.montant || Number(form.montant) < 0) {
      setError("Montant invalide");
      return;
    }
    if (form.type === "OCCASION" && !String(form.designation || "").trim()) {
      setError("Indiquez la dépense (ex. publicité, transport pour acheter des appareils)");
      return;
    }
    if (form.type === "OCCASION" && !form.categorieVente) {
      setError("Choisissez la catégorie : vente GSM occasion ou vente PC occasion");
      return;
    }
    if (form.type === "REPARATION" && nature === "directe" && !dossier) {
      setError("Choisissez le dossier de réparation concerné (n° de dossier)");
      return;
    }
    if (form.type === "DIVERSE" && !form.categorieDiverse) {
      setError("Veuillez choisir une catégorie diverse");
      return;
    }

    try {
      setSaving(true);
      const payload = { ...form, montant: Number(form.montant) };
      if (form.type !== "OCCASION") delete payload.categorieVente;
      // ✅ Réparation = Atelier ; vente occasion = sans affectation ; hors Atelier : pas de famille
      if (form.type === "OCCASION") delete payload.affectation;
      else if (form.type === "REPARATION") payload.affectation = "ATELIER";
      if (payload.affectation && payload.affectation !== "ATELIER") payload.famille = "";
      // ✅ Directe : rattachée au dossier ("" = retirer le rattachement)
      if (form.type === "REPARATION") payload.reparation = nature === "directe" && dossier ? dossier._id : "";
      else if (isEdit && depense?.reparation) payload.reparation = "";
      if (!isEdit && !payload.reparation) delete payload.reparation;
      if (!isEdit && isAllBoutiques) payload.administrative = true;
      if (isEdit) {
        await updateDepense(depense._id, payload);
      } else {
        await createDepense(payload);
      }
      onSaved();
    } catch (err) {
      setError(err?.response?.data?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)",
        display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "var(--surface)", borderRadius: "12px", padding: "24px",
          width: "95%", maxWidth: "520px", maxHeight: "90vh", overflowY: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
          <h2 style={{ fontSize: "18px", fontWeight: "700" }}>
            {isEdit ? "Modifier dépense" : "Nouvelle dépense"}
          </h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "20px" }}>
            <FaTimes />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* ✅ Vue globale : affectation de la dépense */}
          {isAllBoutiques && (
            <p style={{
              fontSize: "12.5px", color: "#065f46", background: "#d1fae5",
              borderRadius: "8px", padding: "8px 12px", margin: "0 0 14px",
            }}>
              🏢 <strong>Dépense administrative</strong> (globale, toutes les boutiques).
              Pour une dépense d'une boutique, passez dans cette boutique.
            </p>
          )}

          {/* Type toggle */}
          <div style={{ display: "flex", gap: "10px", marginBottom: "16px" }}>
            {["REPARATION", "DIVERSE", "OCCASION"].filter((t) => t !== "REPARATION" || atelierDispo).map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setForm((f) => ({ ...f, type: t, ...(t === "REPARATION" ? { affectation: "ATELIER" } : {}) }))}
                style={{
                  flex: 1,
                  padding: "10px",
                  borderRadius: "8px",
                  border: form.type === t ? "2px solid var(--primary)" : "1px solid #d1d5db",
                  background: form.type === t ? "var(--primary-light)" : "var(--surface)",
                  fontWeight: "600",
                  fontSize: "13px",
                  cursor: "pointer",
                  color: form.type === t ? "var(--primary)" : "#6b7280",
                }}
              >
                {t === "REPARATION" ? "🔧 Réparation" : t === "OCCASION" ? "📱 Vente occasion" : "🚚 Diverse"}
              </button>
            ))}
          </div>

          {form.type === "DIVERSE" && choixActivite && (
            <Field label="Activité concernée *">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {AFFECTATIONS.map((a) => (
                  <button key={a.value} type="button" onClick={() => set("affectation", a.value)}
                    className={`btn-modern btn-sm ${form.affectation === a.value ? "btn-modern-primary" : "btn-modern-outline"}`}>
                    {a.icone} {a.label}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 4 }}>
                {AFFECTATIONS.find((a) => a.value === form.affectation)?.aide}
                {" "}La dépense est saisie une seule fois : elle compte dans les statistiques de cette activité et dans le global.
              </div>
            </Field>
          )}

          <Field label="Montant (DT) *">
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.montant}
              onChange={(e) => set("montant", e.target.value)}
              style={inputStyle}
              placeholder="4000"
            />
          </Field>

          {form.type === "OCCASION" && (
            <>
              <p style={{ fontSize: 12, color: "var(--gray-500)", margin: "0 0 10px" }}>
                Dépense générale de la vente occasion (publicité, transport…) : déduite du bénéfice occasion, pas de celui des réparations.
                L'achat d'un appareil et ses frais se saisissent dans « Vente occasion ».
              </p>
              <Field label="Catégorie *">
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {catsOccasion.map((c) => (
                    <button key={c._id} type="button" onClick={() => set("categorieVente", c._id)}
                      className={`btn-modern btn-sm ${String(form.categorieVente) === String(c._id) ? "btn-modern-primary" : "btn-modern-outline"}`}>
                      {c.nom}
                    </button>
                  ))}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 4 }}>
                  Déduite du bénéfice de cette catégorie seulement.
                </div>
              </Field>
              <Field label="Désignation *">
                <input type="text" value={form.designation} onChange={(e) => set("designation", e.target.value)} style={inputStyle}
                  maxLength={300} placeholder="Ex. : publicité Facebook, transport pour acheter des téléphones…" />
              </Field>
            </>
          )}

          {form.type === "REPARATION" && !isAllBoutiques && (
            <Field label="Nature de la dépense">
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" onClick={() => setNature("directe")}
                  className={`btn-modern btn-sm ${nature === "directe" ? "btn-modern-primary" : "btn-modern-outline"}`}>
                  🔗 Directe — un dossier
                </button>
                <button type="button" onClick={() => setNature("generale")}
                  className={`btn-modern btn-sm ${nature === "generale" ? "btn-modern-primary" : "btn-modern-outline"}`}>
                  📦 Générale
                </button>
              </div>
              <div style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 4 }}>
                {nature === "directe"
                  ? "Liée à une réparation précise (main-d'œuvre externe, pièce achetée pour ce dossier…). Elle sort de la caisse à sa date ; elle compte dans le bénéfice avec le dossier."
                  : "Pas liée à un dossier précis : comptée dans le mois de sa date (de sa famille ou répartie sur toutes)."}
              </div>
            </Field>
          )}

          {form.type === "REPARATION" && nature === "directe" && !isAllBoutiques && (
            <ChoixDossier dossier={dossier} onChange={setDossier} familles={familles} verrouille={!!reparationInitiale && !isEdit} />
          )}

          {form.type !== "OCCASION" && atelierDispo && (form.type === "REPARATION" || form.affectation === "ATELIER") && !(form.type === "REPARATION" && nature === "directe" && !isAllBoutiques) && (
          <Field label="Famille (statistiques Bénéfice)">
            <select
              value={form.famille}
              onChange={(e) => set("famille", e.target.value)}
              style={inputStyle}
            >
              <option value="">Générale — répartie sur toutes les familles</option>
              {familles.map((f) => (
                <option key={f._id} value={f._id}>{f.nom}</option>
              ))}
            </select>
          </Field>
          )}

          {form.type === "DIVERSE" && (
            <>
              <Field label="Catégorie *">
                <select
                  value={form.categorieDiverse}
                  onChange={(e) => set("categorieDiverse", e.target.value)}
                  style={inputStyle}
                >
                  <option value="">— Choisir —</option>
                  {CATEGORIES_DIVERSE.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="Motif">
                <input
                  type="text"
                  value={form.motifDiverse}
                  onChange={(e) => set("motifDiverse", e.target.value)}
                  style={inputStyle}
                  placeholder="Livraison client #1234"
                />
              </Field>
            </>
          )}

          {form.type === "REPARATION" && (
            <>
              <Field label="Fournisseur">
                <input
                  type="text"
                  value={form.fournisseur}
                  onChange={(e) => set("fournisseur", e.target.value)}
                  style={inputStyle}
                  placeholder="Tech Parts"
                />
              </Field>
              <Field label="N° Facture">
                <input
                  type="text"
                  value={form.factureNumero}
                  onChange={(e) => set("factureNumero", e.target.value)}
                  style={inputStyle}
                  placeholder="F-2024-001"
                />
              </Field>
              {/* ✅ Ce que représente la dépense */}
              <Field label="Désignation">
                <input
                  type="text"
                  value={form.designation}
                  onChange={(e) => set("designation", e.target.value)}
                  style={inputStyle}
                  maxLength={300}
                  placeholder="Ex. : écrans iPhone 11, réparation de la soudeuse…"
                />
              </Field>
            </>
          )}

          <Field label="Date">
            <input
              type="date"
              value={form.dateDepense}
              onChange={(e) => set("dateDepense", e.target.value)}
              style={inputStyle}
            />
          </Field>

          <Field label="Mode de paiement">
            <select
              value={form.modePaiement}
              onChange={(e) => set("modePaiement", e.target.value)}
              style={inputStyle}
            >
              {MODES_PAIEMENT.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </Field>

          <Field label="Observation">
            <textarea
              value={form.observation}
              onChange={(e) => set("observation", e.target.value)}
              style={{ ...inputStyle, minHeight: "60px", resize: "vertical" }}
              placeholder="Remarques éventuelles..."
            />
          </Field>

          {error && (
            <div style={{ color: "#ef4444", fontSize: "13px", marginBottom: "12px", padding: "8px", background: "var(--danger-light)", borderRadius: "6px" }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "16px" }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: "10px 18px", border: "1px solid #d1d5db", background: "var(--surface)",
                borderRadius: "8px", cursor: "pointer", fontWeight: "600", fontSize: "13px",
              }}
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: "10px 18px", background: "var(--primary)", color: "#fff",
                border: "none", borderRadius: "8px", cursor: saving ? "not-allowed" : "pointer",
                fontWeight: "600", fontSize: "13px", opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/**
 * ✅ Choix du dossier d'une dépense directe : écrire ou scanner le n° de dossier
 * (douchette, caméra), puis choisir dans la liste. Famille et catégorie suivent le dossier.
 */
const ChoixDossier = ({ dossier, onChange, familles, verrouille }) => {
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [load, setLoad] = useState(false);
  const chercher = async (texte = q) => {
    const t = String(texte || "").trim();
    if (!t) return;
    setLoad(true);
    try {
      const r = await getReparations({ search: t, limit: 8 });
      const liste = r.data || [];
      const exact = liste.find((x) => String(x.numero).toUpperCase() === t.toUpperCase());
      if (exact || liste.length === 1) { onChange(exact || liste[0]); setRes(null); setQ(""); }
      else setRes(liste);
    } catch { setRes([]); } finally { setLoad(false); }
  };
  const famNom = (id) => familles.find((f) => String(f._id) === String(id?._id || id))?.nom;
  const cat = dossier?.categorie;
  return (
    <Field label="Dossier de réparation *">
      {dossier ? (
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 8, background: "var(--primary-light)", fontSize: 13 }}>
          <div style={{ flex: 1 }}>
            <strong>{dossier.numero}</strong>
            {dossier.client?.nom ? ` · ${dossier.client.nom}` : ""}
            {cat?.nom && (
              <div style={{ fontSize: 11.5, color: "var(--gray-600)" }}>
                {[famNom(cat.famille), cat.nom].filter(Boolean).join(" › ")}
              </div>
            )}
          </div>
          {!verrouille && (
            <button type="button" className="btn-modern btn-sm btn-modern-outline" onClick={() => onChange(null)}>Changer</button>
          )}
        </div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 6 }}>
            <input type="text" value={q} onChange={(e) => setQ(e.target.value)} style={inputStyle}
              placeholder="Écrire ou scanner le n° de dossier (ex. R20260012)"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); chercher(); } }} />
            <ScanButton onScan={(c) => { setQ(c); chercher(c); }} />
            <button type="button" className="btn-modern btn-sm btn-modern-primary" onClick={() => chercher()} disabled={load}>
              {load ? "…" : "Chercher"}
            </button>
          </div>
          {res && (
            <div style={{ marginTop: 6, border: "1px solid var(--gray-200)", borderRadius: 8, maxHeight: 200, overflowY: "auto" }}>
              {res.length === 0 && <div style={{ padding: 8, fontSize: 12.5, color: "var(--gray-500)" }}>Aucun dossier trouvé dans cette boutique.</div>}
              {res.map((r) => (
                <button key={r._id} type="button" onClick={() => { onChange(r); setRes(null); setQ(""); }}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: "7px 10px", border: "none", borderBottom: "1px solid var(--gray-100)", background: "none", cursor: "pointer", fontSize: 12.5 }}>
                  <strong>{r.numero}</strong> · {r.client?.nom || "—"} · {r.categorie?.nom || ""} · <span style={{ color: "var(--gray-500)" }}>{r.status?.label || ""}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div style={{ fontSize: 11.5, color: "var(--gray-500)", marginTop: 4 }}>
        La famille et la catégorie sont reprises du dossier. Plusieurs dépenses peuvent viser le même dossier.
      </div>
    </Field>
  );
};

const inputStyle = {
  width: "100%",
  padding: "9px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "8px",
  fontSize: "13px",
  outline: "none",
  boxSizing: "border-box",
};

const Field = ({ label, children }) => (
  <div style={{ marginBottom: "12px" }}>
    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>
      {label}
    </label>
    {children}
  </div>
);

export default DepenseForm;