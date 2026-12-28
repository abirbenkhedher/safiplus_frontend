import { useState, useRef, useEffect, useMemo } from 'react';
import { FaSearch, FaTimes, FaPlus, FaPen } from 'react-icons/fa';
import { ScanButton } from '../common/ScanCode';
import { scoreRecherche, estExact } from '../../utils/recherche';
import { rechercheTolerante } from '../../utils/rechercheTolerante';

/**
 * ✅ Select avec recherche optimisée
 * - Recherche instantanée
 * - Navigation clavier
 * - Bouton + optionnel pour création rapide (onCreate)
 * - Affiche une option "fantôme" si la valeur existe mais pas dans options
 */
const SearchSelect = ({
  options = [],
  value = '',
  onChange,
  placeholder = 'Rechercher...',
  labelField = 'label',
  valueField = 'value',
  icon,
  disabled = false,
  onCreate = null,
  creerSurEntree = false, // ✅ §3.1 Entrée sans résultat = créer (seulement les grilles qui le demandent)
  createLabel = 'Créer',
  // ✅ Bouton crayon optionnel : modifier l'élément choisi sans quitter le formulaire
  onEdit = null,
  editLabel = 'Modifier',
  // ✅ Articles : bouton caméra + code exact prioritaire (douchette / caméra)
  scannable = false,
  codeField = 'code',
  // ✅ Saisie au clavier : -1 = boutons (effacer, +, caméra) hors de la tabulation
  tabBoutons,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // ✅ Filtrer les options (§2.2) : code / référence exact en tête, puis tous les mots
  //    dans n'importe quel ordre, sans accents ; espaces et tirets ignorés en second choix
  //    ✅ 2026-12-23 : rien trouvé → recherche qui tolère les fautes (« ayfoun » → iPhone)
  const resultatRecherche = useMemo(() => {
    if (!search) return { liste: options, correction: null };
    const champs = (opt) => ({ code: opt[codeField] || '', reference: opt.reference || '', texte: String(opt[labelField] ?? '') });
    const liste = options
      .map((opt, i) => ({ opt, i, s: scoreRecherche(champs(opt), search) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map((x) => x.opt);
    if (liste.length || search.trim().length < 3) return { liste, correction: null };
    const r = rechercheTolerante(options, search, champs);
    return { liste: r.resultats, correction: r.resultats.length ? (r.correction || search.trim()) : null };
  }, [options, search, labelField, codeField]);
  const filteredOptions = resultatRecherche.liste;
  const approchant = !!resultatRecherche.correction;

  // ✅ Option sélectionnée (avec fallback "fantôme")
  const selectedOption = useMemo(() => {
    const found = options.find(opt => opt[valueField] === value);
    if (found) return found;

    // ✅ Fallback : valeur sélectionnée mais absente de la liste
    // (ex : modèle tout juste créé, liste pas encore rechargée)
    if (value) {
      return {
        [valueField]: value,
        [labelField]: 'Chargement...',
        __isGhost: true,
      };
    }
    return null;
  }, [options, value, valueField, labelField]);

  // ✅ Sync search avec la sélection
  useEffect(() => {
    if (isOpen) return; // ne pas écraser pendant la saisie

    if (selectedOption && !selectedOption.__isGhost) {
      setSearch(selectedOption.affichage ?? selectedOption[labelField]); // ✅ affichage : texte court une fois choisi (ex. la référence)
    } else if (!selectedOption) {
      setSearch('');
    }
    // Si ghost : on garde "Chargement..." jusqu'à ce que la liste arrive
  }, [selectedOption, isOpen, labelField]);

  // ✅ Fermer au clic extérieur
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Code-barres OU référence exacte (§2.2) : « CH-045 », « ch045 » ou le code scanné
  const codeExact = (texte) => {
    if (!String(texte || '').trim()) return null;
    return options.find((opt) => estExact({ code: opt[codeField] || '', reference: opt.reference || '' }, texte)) || null;
  };

  // Code lu par la caméra : sélection directe si connu, sinon recherche avec ce texte
  const handleScan = (code) => {
    const exact = codeExact(code);
    if (exact) { handleSelect(exact); return; }
    setSearch(code);
    setIsOpen(true);
    setHighlightedIndex(0);
    inputRef.current?.focus();
  };

  // ✅ Navigation clavier
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.min(prev + 1, filteredOptions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex(prev => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Douchette : le code exact gagne sur la ligne surlignée
      const exact = scannable && codeExact(search);
      if (exact) handleSelect(exact);
      else if (approchant && creerSurEntree && onCreate && !disabled && search.trim()) {
        // Résultats seulement approchants : Entrée garde son sens « créer » (on clique la suggestion sinon)
        setIsOpen(false);
        onCreate(search);
      } else if (filteredOptions[highlightedIndex]) {
        handleSelect(filteredOptions[highlightedIndex]);
      } else if (creerSurEntree && onCreate && !disabled && search.trim()) {
        // ✅ §3.1 Rien trouvé : Entrée = créer avec le texte tapé
        setIsOpen(false);
        onCreate(search);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelect = (option) => {
    onChange(option[valueField], option);
    setSearch(option.affichage ?? option[labelField]);
    setIsOpen(false);
  };

  const handleClear = () => {
    onChange('', null);
    setSearch('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  // ✅ Bouton + : visible seulement si onCreate fourni et non disabled
  const showCreateBtn = Boolean(onCreate) && !disabled;
  const showEditBtn = Boolean(onEdit) && !disabled && Boolean(value);
  const nbBoutons = (showCreateBtn ? 1 : 0) + (showEditBtn ? 1 : 0);
  const paddingRight = `${36 + nbBoutons * 28}px`;

  if (scannable) {
    return (
      <div className="scan-group">
        <div className="scan-grow">{renderSelect()}</div>
        <ScanButton disabled={disabled} onScan={handleScan} tabIndex={tabBoutons} />
      </div>
    );
  }
  return renderSelect();

  function renderSelect() {
  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <div style={{ position: 'relative' }}>
        {icon && (
          <span style={{
            position: 'absolute', left: '14px', top: '50%',
            transform: 'translateY(-50%)', color: 'var(--gray-400)',
            fontSize: '13px', pointerEvents: 'none', zIndex: 1,
          }}>
            {icon}
          </span>
        )}
        <input
          ref={inputRef}
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onFocus={() => {
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          // ✅ Tab vers le champ suivant : la liste se ferme (délai : laisse passer un clic sur une option)
          onBlur={() => setTimeout(() => {
            if (!containerRef.current?.contains(document.activeElement)) setIsOpen(false);
          }, 150)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          className="form-control-modern"
          style={{
            width: '100%',
            paddingLeft: icon ? '38px' : '14px',
            paddingRight,
            cursor: disabled ? 'not-allowed' : 'text',
          }}
        />

        {/* ✅ Bouton crayon : modifier l'élément choisi */}
        {showEditBtn && (
          <button
            type="button"
            title={editLabel}
            aria-label={editLabel}
            tabIndex={tabBoutons}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              onEdit(value);
            }}
            style={{
              position: 'absolute',
              right: showCreateBtn ? '62px' : '34px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '6px',
              border: 'none',
              background: 'var(--warning-light, #fff4e5)',
              color: 'var(--warning, #b45309)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              zIndex: 2,
            }}
          >
            <FaPen size={9} />
          </button>
        )}

        {/* ✅ Bouton "+" création rapide */}
        {showCreateBtn && (
          <button
            type="button"
            title={createLabel}
            tabIndex={tabBoutons}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
              onCreate(search); // ✅ texte tapé transmis (création préremplie)
            }}
            style={{
              position: 'absolute',
              right: '34px',
              top: '50%',
              transform: 'translateY(-50%)',
              width: '22px',
              height: '22px',
              borderRadius: '6px',
              border: 'none',
              background: 'var(--primary-light, #e7ecff)',
              color: 'var(--primary, #4361ee)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              zIndex: 2,
            }}
          >
            <FaPlus size={9} />
          </button>
        )}

        {/* Bouton effacer OU icône recherche */}
        {search && !disabled ? (
          <button
            type="button"
            tabIndex={tabBoutons}
            aria-label="Effacer"
            onClick={handleClear}
            style={{
              position: 'absolute', right: '12px', top: '50%',
              transform: 'translateY(-50%)', background: 'transparent',
              border: 'none', color: 'var(--gray-400)', cursor: 'pointer',
              padding: '4px', display: 'flex', alignItems: 'center',
            }}
          >
            <FaTimes size={12} />
          </button>
        ) : (
          <FaSearch style={{
            position: 'absolute', right: '14px', top: '50%',
            transform: 'translateY(-50%)', color: 'var(--gray-400)',
            fontSize: '12px', pointerEvents: 'none',
          }} />
        )}
      </div>

      {isOpen && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
          background: 'var(--surface)', border: '1px solid var(--gray-200)',
          borderRadius: '10px', boxShadow: '0 8px 24px rgba(0,0,0,0.1)',
          maxHeight: '220px', overflowY: 'auto', zIndex: 1000,
        }}>
          {filteredOptions.length === 0 ? (
            <div style={{
              padding: '12px 14px', fontSize: '12.5px',
              color: 'var(--gray-500)', textAlign: 'center',
            }}>
              Aucun résultat
              {/* ✅ §3.1 Création rapide sans quitter la saisie */}
              {onCreate && !disabled && search.trim() && (
                <div>
                  <button type="button" className="at-link" style={{ marginTop: 6 }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => { e.stopPropagation(); setIsOpen(false); onCreate(search); }}>
                    + {createLabel} « {search.trim()} » (Entrée)
                  </button>
                </div>
              )}
            </div>
          ) : (<>
            {approchant && (
              <div style={{ padding: '7px 14px', fontSize: '12px', color: 'var(--gray-500)', borderBottom: '1px solid var(--gray-100)', background: 'var(--gray-50)' }}>
                Aucun résultat exact — résultats pour « <b>{resultatRecherche.correction}</b> »
                {onCreate && !disabled && (
                  <button type="button" className="at-link" style={{ marginLeft: 8 }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={(e) => { e.stopPropagation(); setIsOpen(false); onCreate(search); }}>
                    + {createLabel} « {search.trim()} »{creerSurEntree ? ' (Entrée)' : ''}
                  </button>
                )}
              </div>
            )}
            {filteredOptions.map((option, index) => (
              <div
                key={option[valueField]}
                onClick={() => handleSelect(option)}
                onMouseEnter={() => setHighlightedIndex(index)}
                style={{
                  padding: '10px 14px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  background: index === highlightedIndex ? 'var(--primary-light)' : 'var(--surface)',
                  color: index === highlightedIndex ? 'var(--primary)' : 'var(--gray-700)',
                  borderBottom: index < filteredOptions.length - 1 ? '1px solid var(--gray-100)' : 'none',
                  transition: 'background 100ms ease',
                  fontWeight: option[valueField] === value ? '600' : '400',
                }}
              >
                {option.icon && (
                  <span style={{ marginRight: '8px' }}>{option.icon}</span>
                )}
                {option[labelField]}
              </div>
            ))}
          </>)}
        </div>
      )}
    </div>
  );
  }
};

export default SearchSelect;