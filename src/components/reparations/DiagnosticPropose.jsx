import { useEffect, useState } from 'react';
import { FaLightbulb, FaTimes } from 'react-icons/fa';
import { getDiagnosticPropose } from '../../api/reparations';

/**
 * ✅ Diagnostic et prix proposés à la réception
 * D'après l'historique des réparations terminées semblables (même modèle, sinon même marque,
 * sinon même objet ; mêmes pannes) : prix habituel, délai, taux de réussite, pièces habituelles
 * et quantité en stock. Calculé par le serveur, sans IA externe (gratuit, illimité).
 *
 * formData : objet, marque, modele, panneType, prix, prixADefinir, prixEstime
 * onChange : setFormData du formulaire (bouton « Utiliser ce prix »)
 * exclure  : id du dossier modifié (ne pas se compter soi-même)
 */
const fmtPrix = (v) => `${Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 3 })} DT`;
const fmtDelai = (j) => {
  if (j == null) return null;
  if (j < 1) return 'le jour même';
  const n = Math.round(j * 10) / 10;
  return `${String(n).replace('.', ',')} jour${n >= 2 ? 's' : ''}`;
};

const chip = {
  display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8,
  background: 'var(--white, #fff)', border: '1px solid var(--gray-200)', fontSize: 12.5, color: 'var(--gray-700)',
};

const DiagnosticPropose = ({ formData, onChange, exclure }) => {
  const { objet, marque, modele } = formData;
  const pannes = Array.isArray(formData.panneType) ? formData.panneType : [];
  const clePannes = pannes.join('|');
  const cle = [objet, marque, modele, clePannes].join('#');
  const [etat, setEtat] = useState({ cle: '', data: null });
  const [masque, setMasque] = useState('');

  useEffect(() => {
    if (!objet || !clePannes) return undefined;
    const ctrl = new AbortController();
    // Petite attente : pas de requête à chaque frappe / choix intermédiaire
    const t = setTimeout(() => {
      getDiagnosticPropose({ objet, marque, modele, pannes: clePannes.split('|'), exclure }, { signal: ctrl.signal })
        .then((r) => setEtat({ cle, data: r?.data || null }))
        .catch(() => { /* indicatif : une erreur n'empêche pas la saisie */ });
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [cle, objet, marque, modele, clePannes, exclure]);

  const d = etat.cle === cle ? etat.data : null;
  if (!objet || !clePannes || !d || masque === cle) return null;

  const prixADefinir = formData.prixADefinir === true;
  const prixActuel = Number(prixADefinir ? formData.prixEstime : formData.prix) || 0;
  const utiliserPrix = () => onChange((prev) => (prev.prixADefinir
    ? { ...prev, prixEstime: d.prix.habituel }
    : { ...prev, prix: d.prix.habituel }));

  const source = d.niveau === 'modele'
    ? d.libelle
    : `aucun historique pour ce modèle — autres modèles ${d.libelle}`;
  const delai = fmtDelai(d.delaiJours);

  return (
    <div
      style={{
        marginTop: 12, padding: '10px 12px', borderRadius: 10,
        background: 'var(--info-light, rgba(59,130,246,0.08))', border: '1px solid rgba(59,130,246,0.25)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <FaLightbulb size={13} style={{ color: 'var(--info)', marginTop: 2, flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: 'var(--gray-700)' }}>
          <strong style={{ color: 'var(--info)' }}>Diagnostic proposé</strong>
          {' — '}
          d'après {d.nbCas} réparation{d.nbCas > 1 ? 's' : ''} semblable{d.nbCas > 1 ? 's' : ''} ({source})
          {d.portee === 'organisation' && ', dans vos boutiques'}
          {!d.pannesExactes && ', avec d\'autres pannes en plus'}
        </div>
        <button
          type="button"
          onClick={() => setMasque(cle)}
          title="Masquer"
          aria-label="Masquer le diagnostic proposé"
          style={{ border: 'none', background: 'none', color: 'var(--gray-400)', cursor: 'pointer', padding: 2, lineHeight: 1 }}
        >
          <FaTimes size={11} />
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
        {d.prix && (
          <span style={chip}>
            Prix habituel <strong style={{ color: 'var(--gray-900)' }}>{fmtPrix(d.prix.habituel)}</strong>
            {d.prix.min !== d.prix.max && (
              <span style={{ color: 'var(--gray-500)' }}>({fmtPrix(d.prix.min)} – {fmtPrix(d.prix.max)})</span>
            )}
            {prixActuel !== d.prix.habituel && (
              <button
                type="button"
                onClick={utiliserPrix}
                className="btn btn-sm"
                style={{ padding: '1px 8px', fontSize: 11.5, fontWeight: 600, background: 'var(--info)', color: '#fff', borderRadius: 6, border: 'none' }}
              >
                {prixADefinir ? 'Mettre en estimation' : 'Utiliser ce prix'}
              </button>
            )}
          </span>
        )}
        {delai && <span style={chip}>Délai habituel <strong style={{ color: 'var(--gray-900)' }}>{delai}</strong></span>}
        {d.tauxReussite != null && (
          <span style={chip}>
            Réparés <strong style={{ color: d.tauxReussite >= 70 ? 'var(--success)' : 'var(--warning)' }}>{d.tauxReussite} %</strong>
          </span>
        )}
      </div>

      {d.pieces?.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--gray-700)' }}>
          <span style={{ color: 'var(--gray-500)' }}>Pièce habituelle :</span>
          {d.pieces.map((p) => (
            <div key={`${p.typeArticle}|${p.qualite}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginTop: 3 }}>
              <strong>{p.typeArticle}{p.qualite ? ` ${p.qualite}` : ''}</strong>
              <span style={{ color: 'var(--gray-500)' }}>dans {p.pourcentage} % des cas</span>
              {p.enStock != null && (
                <span
                  style={{
                    fontSize: 11.5, fontWeight: 600, padding: '1px 7px', borderRadius: 6,
                    background: p.enStock > 0 ? 'var(--success-light, rgba(16,185,129,0.12))' : 'var(--danger-light)',
                    color: p.enStock > 0 ? 'var(--success)' : 'var(--danger)',
                  }}
                >
                  {p.enStock > 0 ? `${p.enStock} en stock` : 'épuisé'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {!d.fiable && (
        <div style={{ marginTop: 6, fontSize: 11.5, color: 'var(--gray-500)' }}>
          Peu de cas : à prendre comme une indication.
        </div>
      )}
    </div>
  );
};

export default DiagnosticPropose;
