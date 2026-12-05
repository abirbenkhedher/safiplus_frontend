import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaPlus, FaCashRegister, FaFileInvoiceDollar, FaFileAlt, FaTools, FaUser, FaBox, FaMobileAlt } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import { useReparationModal } from '../../context/ReparationModalContext';

// ============================================================
// ✅ « + Nouveau » (en-tête) : créer n'importe quoi depuis n'importe quel écran.
// Entrées filtrées par module souscrit et permission ; l'espace actif passe en premier.
// ============================================================
const NouveauMenu = () => {
  const { hasModule, hasPermission, espaceActif, isAllBoutiques, isSuperAdmin, activeBoutique } = useAuth();
  const { openNewReparation } = useReparationModal();
  const navigate = useNavigate();
  const [ouvert, setOuvert] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!ouvert) return undefined;
    const clic = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); };
    const touche = (e) => { if (e.key === 'Escape') setOuvert(false); };
    document.addEventListener('mousedown', clic);
    window.addEventListener('keydown', touche);
    return () => { document.removeEventListener('mousedown', clic); window.removeEventListener('keydown', touche); };
  }, [ouvert]);

  // Vue « toutes les boutiques » ou super admin hors boutique : rien à créer ici
  if (isAllBoutiques || (isSuperAdmin() && !activeBoutique)) return null;

  const ventes = hasModule('commercial');
  const commerce = [
    ventes && (hasPermission('comptoir') || hasPermission('ventes')) && { key: 'vente', label: 'Vente comptoir', icon: <FaCashRegister />, go: () => navigate('/comptoir') },
    ventes && hasPermission('ventes') && { key: 'facture', label: 'Facture', icon: <FaFileInvoiceDollar />, go: () => navigate('/ventes?nouveau=FACTURE') },
    ventes && hasPermission('ventes') && { key: 'devis', label: 'Devis', icon: <FaFileAlt />, go: () => navigate('/ventes?nouveau=DEVIS') },
  ];
  const atelier = [
    hasModule('atelier') && hasPermission('reparations') && { key: 'reparation', label: 'Réparation', icon: <FaTools />, go: () => openNewReparation() },
    hasModule('atelier') && (hasPermission('ventes_occasion') || hasPermission('reparations')) && { key: 'occasion', label: 'Vente occasion', icon: <FaMobileAlt />, go: () => navigate('/ventes-occasion?nouvelle=1') },
    hasModule('atelier') && hasPermission('stock') && { key: 'achat-occasion', label: 'Achat appareil occasion', icon: <FaMobileAlt />, go: () => navigate('/stock?nouveau=occasion') },
  ];
  const communs = [
    hasPermission('clients') && { key: 'client', label: 'Client', icon: <FaUser />, go: () => navigate('/clients?nouveau=1') },
    hasPermission('stock') && { key: 'produit', label: espaceActif === 'commerce' ? 'Produit' : 'Pièce / produit', icon: <FaBox />, go: () => navigate('/stock?nouveau=1') },
  ];
  const items = (espaceActif === 'commerce' ? [...commerce, ...atelier, ...communs] : [...atelier, ...commerce, ...communs]).filter(Boolean);
  if (!items.length) return null;

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" className="btn-modern btn-modern-primary btn-sm header-nouveau-btn" aria-haspopup="menu" aria-expanded={ouvert}
        onClick={() => setOuvert((v) => !v)} title="Créer : vente, facture, client, produit…">
        <FaPlus /> <span className="d-none d-sm-inline">Nouveau</span>
      </button>
      {ouvert && (
        <div className="header-dropdown-menu" role="menu" style={{ minWidth: 210 }}>
          <div className="header-dropdown-list">
            {items.map((it) => (
              <button key={it.key} type="button" role="menuitem" className="header-dropdown-item"
                style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left' }}
                onClick={() => { setOuvert(false); it.go(); }}>
                {it.icon} <span>{it.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default NouveauMenu;
