import { useState, useRef, useEffect, useMemo } from 'react';
import { FaSearch, FaTimes, FaPlus, FaExclamationTriangle } from 'react-icons/fa';

/**
 * ✅ Pannes : recherche + choix multiple + création (même principe que Marque / Modèle)
 * - Taper pour filtrer les pannes de la catégorie, clic ou Entrée pour ajouter
 * - Après un choix, le champ se vide et reste ouvert : on peut en ajouter une autre
 * - Bouton + (création rapide) ; si la recherche ne trouve rien : « Créer la panne … »
 * - Retour arrière dans le champ vide : retire la dernière panne
 *
 * value    : noms des pannes choisies (tableau de chaînes, comme Reparation.panneType)
 * onCreate : (nom) => Promise — crée la panne et l'ajoute (géré par le parent)
 * onCreateClick : (texteSaisi) => void — ouvre la création rapide (bouton +)
 */
const norm = (s) => String(s || '').trim().toLowerCase();

const PannesSearchSelect = ({
  options = [],
  value = [],
  onChange,
  onCreate,
  onCreateClick,
  disabled = false,
  placeholder = 'Rechercher une panne...',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const [creating, setCreating] = useState(false);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const choisies = useMemo(() => new Set(value.map(norm)), [value]);
  const connues = useMemo(() => new Set(options.map((o) => norm(o.nom))), [options]);

  // Pannes non encore choisies, filtrées par la recherche
  const filtrees = useMemo(() => {
    const t = norm(search);
    return options.filter((o) => !choisies.has(norm(o.nom)) && (!t || norm(o.nom).includes(t)));
  }, [options, search, choisies]);

  const texte = search.trim();
  // « Créer » proposé si le texte ne correspond à aucune panne existante ni déjà choisie
  const proposerCreation = Boolean(texte) && !connues.has(norm(texte)) && !choisies.has(norm(texte));
  const lignes = proposerCreation ? [...filtrees, { __creer: true, nom: texte }] : filtrees;

  const ajouter = (nom) => {
    if (!nom || choisies.has(norm(nom))) return;
    onChange([...value, nom]);
    setSearch('');
    setHighlighted(0);
    setIsOpen(true);
    inputRef.current?.focus();
  };

  const creer = async (nom) => {
    if (!nom || creating) return;
    setCreating(true);
    try {
      await onCreate?.(nom);
      setSearch('');
      setHighlighted(0);
      inputRef.current?.focus();
    } finally {
      setCreating(false);
    }
  };

  const choisirLigne = (l) => (l.__creer ? creer(l.nom) : ajouter(l.nom));

  const retirer = (nom, e) => {
    e?.stopPropagation();
    if (disabled) return;
    onChange(value.filter((v) => v !== nom));
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setHighlighted((h) => Math.min(h + 1, Math.max(lignes.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Nom exact d'une panne existante → ajout direct
      const exact = options.find((o) => norm(o.nom) === norm(texte));
      if (exact) ajouter(exact.nom);
      else if (lignes[highlighted]) choisirLigne(lignes[highlighted]);
    } else if (e.key === 'Backspace' && !search && value.length) {
      onChange(value.slice(0, -1));
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      {/* Pannes choisies */}
      {value.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {value.map((nom) => {
            const perso = !connues.has(norm(nom));
            return (
              <span
                key={nom}
                title={perso ? 'Panne ajoutée à la main — enregistrée avec la réparation' : 'Panne'}
                style={{
                  fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '4px 8px', borderRadius: 7, fontWeight: 600,
                  background: 'var(--warning-light)', color: 'var(--warning)',
                  border: perso ? '1px dashed var(--warning)' : '1px solid transparent',
                }}
              >
                <FaExclamationTriangle size={10} />
                {nom}
                {!disabled && (
                  <button
                    type="button"
                    onClick={(e) => retirer(nom, e)}
                    aria-label={`Retirer ${nom}`}
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, marginLeft: 2, display: 'flex' }}
                  >
                    <FaTimes size={10} />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Champ de recherche */}
      <div style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          type="text"
          value={search}
          disabled={disabled}
          onChange={(e) => { setSearch(e.target.value); setIsOpen(true); setHighlighted(0); }}
          onFocus={() => { setIsOpen(true); setHighlighted(0); }}
          onKeyDown={onKeyDown}
          placeholder={disabled ? "Choisissez d'abord une catégorie" : value.length ? 'Ajouter une autre panne...' : placeholder}
          className="form-control-modern"
          style={{ width: '100%', paddingRight: onCreateClick ? 68 : 36, cursor: disabled ? 'not-allowed' : 'text' }}
        />
        {onCreateClick && !disabled && (
          <button
            type="button"
            title="Créer une nouvelle panne"
            aria-label="Créer une nouvelle panne"
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => { e.stopPropagation(); setIsOpen(false); onCreateClick(texte); }}
            style={{
              position: 'absolute', right: 34, top: '50%', transform: 'translateY(-50%)',
              width: 22, height: 22, borderRadius: 6, border: 'none',
              background: 'var(--primary-light, #e7ecff)', color: 'var(--primary, #4361ee)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, zIndex: 2,
            }}
          >
            <FaPlus size={9} />
          </button>
        )}
        {search && !disabled ? (
          <button
            type="button"
            aria-label="Effacer la recherche"
            onClick={() => { setSearch(''); inputRef.current?.focus(); }}
            style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--gray-400)', cursor: 'pointer', padding: 4, display: 'flex' }}
          >
            <FaTimes size={12} />
          </button>
        ) : (
          <FaSearch style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)', fontSize: 12, pointerEvents: 'none' }} />
        )}
      </div>

      {/* Liste */}
      {isOpen && !disabled && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
          background: 'var(--surface)', border: '1px solid var(--gray-200)', borderRadius: 10,
          boxShadow: '0 8px 24px rgba(0,0,0,0.1)', maxHeight: 240, overflowY: 'auto', zIndex: 1000,
        }}>
          {lignes.length === 0 ? (
            <div style={{ padding: '12px 14px', fontSize: 12.5, color: 'var(--gray-500)', textAlign: 'center' }}>
              {options.length === 0 ? 'Aucune panne pour cette catégorie : tapez son nom pour la créer' : 'Toutes les pannes sont déjà choisies'}
            </div>
          ) : lignes.map((l, i) => (
            <div
              key={l.__creer ? '__creer' : (l._id || l.nom)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choisirLigne(l)}
              onMouseEnter={() => setHighlighted(i)}
              style={{
                padding: '10px 14px', cursor: creating ? 'wait' : 'pointer', fontSize: 13,
                background: i === highlighted ? 'var(--primary-light)' : 'var(--surface)',
                color: l.__creer ? 'var(--primary)' : i === highlighted ? 'var(--primary)' : 'var(--gray-700)',
                fontWeight: l.__creer ? 700 : 400,
                borderBottom: i < lignes.length - 1 ? '1px solid var(--gray-100)' : 'none',
                display: 'flex', alignItems: 'center', gap: 8,
              }}
            >
              {l.__creer ? (
                <><FaPlus size={10} /> {creating ? 'Création...' : <>Créer la panne « {l.nom} »</>}</>
              ) : l.nom}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PannesSearchSelect;
