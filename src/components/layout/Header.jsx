import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FaSun, FaMoon, FaDesktop, FaChevronDown, 
  FaSignOutAlt, FaKeyboard, FaCloudSun, FaPlayCircle,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';
import GroupeNotifications from "./GroupeNotifications";
import BoutiqueSelector from "./BoutiqueSelector";
import GlobalViewNotice from "./GlobalViewNotice";
import NouveauMenu from "./NouveauMenu";
import AideVideo from "./AideVideo";
import ChoixLangue from "../../i18n/ChoixLangue";

const Header = ({ onToggleSidebar }) => {
  const { user, logout, isSuperAdmin, activeBoutique, isAdmin } = useAuth();
  const navigate = useNavigate();

  const [showShortcutsMenu, setShowShortcutsMenu] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  const userRef = useRef(null);

  // ============================================
  // RACCOURCIS CLAVIER
  // ============================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const key = e.key.toLowerCase();
        
        const shortcuts = {
          'd': '/dashboard',
          'c': '/clients',
          'r': '/reparations',
          'u': '/users',
          'f': '/familles',
          'g': '/categories',
          'o': '/objets',
          's': '/statuses',
          'h': '/history',
        };

        if (shortcuts[key]) {
          e.preventDefault();
          navigate(shortcuts[key]);
        }
      }

      if (e.key === 'Escape') {
        setShowShortcutsMenu(false);
        setShowUserMenu(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userRef.current && !userRef.current.contains(e.target)) {
        setShowShortcutsMenu(false);
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ============================================
  // GESTION DU THÈME
  // ============================================
  function applyTheme(newTheme) {
    const root = document.documentElement;
    
    if (newTheme === 'system') {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.setAttribute('data-theme', prefersDark ? 'dark' : 'light');
    } else {
      root.setAttribute('data-theme', newTheme);
    }
    
    localStorage.setItem('theme', newTheme);
  }

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const handleThemeChange = (newTheme) => {
    setTheme(newTheme);
  };

  // ============================================
  // RACCOURCIS (pour le menu)
  // ============================================
  const shortcuts = [
    { keys: ['Alt', 'D'], label: 'Tableau de bord', action: () => navigate('/dashboard') },
    { keys: ['Alt', 'C'], label: 'Clients', action: () => navigate('/clients') },
    { keys: ['Alt', 'R'], label: 'Réparations', action: () => navigate('/reparations') },
    { keys: ['Alt', 'F'], label: 'Familles', action: () => navigate('/familles') },
    { keys: ['Alt', 'G'], label: 'Catégories', action: () => navigate('/categories') },
    { keys: ['Alt', 'O'], label: 'Objets', action: () => navigate('/objets') },
    { keys: ['Alt', 'S'], label: 'Statuts', action: () => navigate('/statuses') },
    { keys: ['Alt', 'U'], label: 'Utilisateurs', action: () => navigate('/users') },
    { keys: ['Alt', 'H'], label: 'Historique', action: () => navigate('/history') },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleLabel = (role) => {
    if (role === 'ADMIN' && user?.isOwner) return 'Propriétaire';
    const labels = {
      SUPER_ADMIN: 'Super admin',
      ADMIN: 'Administrateur',
      COMMERCIAL: 'Commercial',
      REPARATEUR: 'Réparateur'
    };
    return labels[role] || role;
  };

  const getRoleColor = (role) => {
    const colors = {
      SUPER_ADMIN: '#7c3aed',
      ADMIN: '#ef4444',
      COMMERCIAL: '#3b82f6',
      REPARATEUR: '#f59e0b'
    };
    return colors[role] || '#6b7280';
  };

  return (
    <header className="app-header">
      {/* Bouton menu mobile */}
      <button 
        className="header-menu-btn d-lg-none"
        onClick={onToggleSidebar}
      >
        ☰
      </button>

      {/* ✅ MULTI-TENANT : boutique active */}
      <BoutiqueSelector />
      <GlobalViewNotice />

      {/* ACTIONS */}
      <div className="header-actions">
        {/* ✅ Créer depuis n'importe quel écran */}
        <NouveauMenu />
        
        {/* ✅ Retards, stock, messages d'équipe (une seule cloche sur téléphone) */}
        {(!isSuperAdmin() || activeBoutique) && <GroupeNotifications />}

        {/* Divider */}
        <div className="header-divider"></div>

        {/* Menu utilisateur : compte, briefing, aide, raccourcis, apparence, langue */}
        <div ref={userRef} style={{ position: 'relative' }}>
          <button 
            className={`header-user-btn ${showUserMenu ? 'active' : ''}`}
            onClick={() => {
              setShowUserMenu(!showUserMenu);
              setShowShortcutsMenu(false);
            }}
          >
            <div className="header-user-avatar">
              {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
            </div>
            <div className="header-user-info d-none d-md-flex">
              <span className="header-user-name">
                {user?.firstName} {user?.lastName}
              </span>
              <span 
                className="header-user-role"
                style={{ color: getRoleColor(user?.role) }}
              >
                {getRoleLabel(user?.role)}
              </span>
            </div>
            <FaChevronDown 
              size={10} 
              className={`header-user-chevron ${showUserMenu ? 'rotated' : ''}`}
            />
          </button>

          {showUserMenu && (
            <div className="header-dropdown-menu" style={{ minWidth: '270px' }}>
              <div className="header-user-dropdown-header">
                <div className="header-user-avatar-large">
                  {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="header-user-name-large">
                    {user?.firstName} {user?.lastName}
                  </div>
                  <div className="header-user-email">{user?.email}</div>
                  <span 
                    className="badge-modern"
                    style={{ 
                      background: `${getRoleColor(user?.role)}20`,
                      color: getRoleColor(user?.role),
                      marginTop: '6px',
                    }}
                  >
                    {getRoleLabel(user?.role)}
                  </span>
                </div>
              </div>

              <div className="header-dropdown-list header-menu-outils">
                {/* ✅ Briefing du matin (administrateurs) : rouvrir à tout moment */}
                {!isSuperAdmin() && activeBoutique && isAdmin?.() && (
                  <button type="button" className="header-dropdown-item"
                    onClick={() => { setShowUserMenu(false); window.dispatchEvent(new Event('briefing-ouvrir')); }}>
                    <FaCloudSun /> <span>Briefing du matin</span>
                  </button>
                )}
                {/* ✅ Vidéos d'aide de la page affichée */}
                {(!isSuperAdmin() || activeBoutique) && (
                  <button type="button" className="header-dropdown-item"
                    onClick={() => { setShowUserMenu(false); window.dispatchEvent(new Event('aide-video-ouvrir')); }}>
                    <FaPlayCircle /> <span>Vidéos d'aide</span>
                  </button>
                )}
                <button type="button" className="header-dropdown-item header-item-raccourcis"
                  onClick={() => { setShowUserMenu(false); setShowShortcutsMenu(true); }}>
                  <FaKeyboard /> <span>Raccourcis clavier</span>
                </button>
              </div>

              {/* Apparence */}
              <div className="header-langue header-apparence">
                <span>🎨 Apparence</span>
                <div className="header-theme-choix" role="group" aria-label="Apparence">
                  {[
                    { value: 'light', label: 'Clair', icon: <FaSun /> },
                    { value: 'dark', label: 'Sombre', icon: <FaMoon /> },
                    { value: 'system', label: 'Système', icon: <FaDesktop /> },
                  ].map((option) => (
                    <button key={option.value} type="button" title={option.label} aria-label={option.label}
                      aria-pressed={theme === option.value} className={theme === option.value ? 'actif' : ''}
                      onClick={() => handleThemeChange(option.value)}>
                      {option.icon}
                    </button>
                  ))}
                </div>
              </div>

              {/* ✅ Langue de l'interface (gardée sur le compte) */}
              <div className="header-langue">
                <span>🌐 Langue</span>
                <ChoixLangue />
              </div>

              <div className="header-dropdown-list">
                <div
                  className="header-dropdown-item header-dropdown-item-danger"
                  onClick={handleLogout}
                >
                  <FaSignOutAlt size={13} />
                  <span>Déconnexion</span>
                </div>
              </div>
            </div>
          )}

          {showShortcutsMenu && (
            <div className="header-dropdown-menu" style={{ minWidth: '280px' }}>
              <div className="header-dropdown-header">
                <strong>⌨️ Raccourcis clavier</strong>
              </div>
              <div className="header-dropdown-list">
                {shortcuts.map((shortcut, i) => (
                  <div 
                    key={i}
                    className="header-shortcut-item"
                    onClick={() => {
                      shortcut.action();
                      setShowShortcutsMenu(false);
                    }}
                  >
                    <span>{shortcut.label}</span>
                    <div className="header-shortcut-keys">
                      {shortcut.keys.map((key, j) => (
                        <React.Fragment key={j}>
                          <kbd>{key}</kbd>
                          {j < shortcut.keys.length - 1 && <span>+</span>}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(!isSuperAdmin() || activeBoutique) && <AideVideo />}
        </div>
      </div>

      <style>{`
        .app-header {
          height: var(--header-height);
          position: fixed;
          top: 0;
          left: var(--sidebar-width);
          right: 0;
          background: var(--surface);
          border-bottom: 1px solid var(--gray-200);
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 0 24px;
          z-index: 998;
          transition: left 250ms ease, background 250ms ease, border-color 250ms ease;
        }

        .header-menu-btn {
          width: 40px;
          height: 40px;
          border: none;
          background: transparent;
          border-radius: 10px;
          align-items: center;
          justify-content: center;
          color: var(--gray-600);
          cursor: pointer;
          font-size: 18px;
          transition: all 150ms ease;
          display: none;
        }

        .header-menu-btn:hover {
          background: var(--gray-100);
          color: var(--primary);
        }

        .header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-left: auto;
        }

        .header-icon-btn {
          width: 40px;
          height: 40px;
          border: none;
          background: transparent;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--gray-600);
          cursor: pointer;
          position: relative;
          transition: all 150ms ease;
          font-size: 16px;
        }

        .header-icon-btn:hover,
        .header-icon-btn.active {
          background: var(--primary-light);
          color: var(--primary);
        }

        .header-divider {
          width: 1px;
          height: 24px;
          background: var(--gray-200);
          margin: 0 8px;
        }

        .header-user-btn {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 5px 10px 5px 5px;
          background: transparent;
          border: 1px solid transparent;
          border-radius: 12px;
          cursor: pointer;
          transition: all 150ms ease;
        }

        .header-user-btn:hover,
        .header-user-btn.active {
          background: var(--gray-50);
          border-color: var(--gray-200);
        }

        .header-user-avatar {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: linear-gradient(135deg, var(--primary), var(--primary-dark));
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 700;
          font-size: 13px;
          flex-shrink: 0;
          box-shadow: 0 2px 8px rgba(var(--primary-rgb), 0.25);
        }

        .header-user-info {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          line-height: 1.2;
        }

        .header-user-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--gray-800);
        }

        .header-user-role {
          font-size: 10.5px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.3px;
        }

        .header-user-chevron {
          color: var(--gray-400);
          transition: transform 200ms ease;
        }

        .header-user-chevron.rotated {
          transform: rotate(180deg);
        }

        .header-dropdown-menu {
          position: absolute;
          top: calc(100% + 8px);
          right: 0;
          background: var(--surface);
          border: 1px solid var(--gray-200);
          border-radius: 12px;
          box-shadow: 0 10px 40px rgba(0, 0, 0, 0.1);
          z-index: 1100;
          overflow: hidden;
          animation: dropdownIn 0.15s ease-out;
        }

        @keyframes dropdownIn {
          from {
            opacity: 0;
            transform: translateY(-6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .header-dropdown-header {
          padding: 12px 16px;
          border-bottom: 1px solid var(--gray-100);
          background: var(--gray-50);
          font-size: 12px;
          color: var(--gray-700);
        }

        .header-dropdown-list {
          padding: 6px;
        }

        .header-dropdown-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 12px;
          border-radius: 8px;
          font-size: 13.5px;
          color: var(--gray-700);
          cursor: pointer;
          transition: all 150ms ease;
          font-weight: 500;
        }

        .header-dropdown-item:hover {
          background: var(--primary-light);
          color: var(--primary);
        }

        .header-dropdown-item-danger:hover {
          background: var(--danger-light);
          color: var(--danger);
        }

        .header-shortcut-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 13px;
          color: var(--gray-700);
          cursor: pointer;
          transition: all 150ms ease;
        }

        .header-shortcut-item:hover {
          background: var(--gray-100);
        }

        .header-shortcut-keys {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 10px;
          color: var(--gray-400);
        }

        .header-shortcut-keys kbd {
          background: var(--gray-100);
          border: 1px solid var(--gray-200);
          border-radius: 4px;
          padding: 2px 6px;
          font-family: monospace;
          font-size: 10px;
          color: var(--gray-700);
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }

        .header-menu-outils { border-bottom: 1px solid var(--gray-100); }
        .header-menu-outils .header-dropdown-item {
          width: 100%;
          border: none;
          background: transparent;
          text-align: start;
        }
        .header-menu-outils .header-dropdown-item:hover { background: var(--primary-light); }

        .header-langue > span { white-space: nowrap; }
        .header-theme-choix { display: inline-flex; gap: 4px; }
        .header-theme-choix button {
          width: 38px;
          height: 28px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid var(--gray-200);
          border-radius: 8px;
          background: var(--surface);
          color: var(--gray-600);
          cursor: pointer;
        }
        .header-theme-choix button:hover { border-color: var(--primary); }
        .header-theme-choix button.actif { background: var(--primary); border-color: var(--primary); color: #fff; }

        @media (max-width: 767.98px) {
          .header-item-raccourcis { display: none; }
        }

        .header-user-dropdown-header {
          padding: 16px;
          display: flex;
          gap: 12px;
          align-items: flex-start;
          border-bottom: 1px solid var(--gray-100);
        }

        .header-user-avatar-large {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          background: linear-gradient(135deg, var(--primary), var(--primary-dark));
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-weight: 700;
          font-size: 16px;
          flex-shrink: 0;
          box-shadow: 0 4px 12px rgba(var(--primary-rgb), 0.3);
        }

        .header-user-name-large {
          font-size: 14px;
          font-weight: 700;
          color: var(--gray-900);
          margin-bottom: 2px;
        }

        .header-user-email {
          font-size: 11.5px;
          color: var(--gray-500);
          word-break: break-all;
        }

        @media (max-width: 992px) {
          .app-header {
            left: 0;
            padding: 0 16px;
          }

          .header-menu-btn {
            display: flex;
          }
        }

        @media (max-width: 576px) {
          .header-divider {
            display: none;
          }

          /* ✅ Une seule ligne : ☰, boutique, +, cloche, compte */
          .app-header {
            gap: 8px;
            padding: 0 12px;
          }
          .header-actions {
            gap: 6px;
            flex-shrink: 0;
          }
          .header-menu-btn {
            width: 36px;
            height: 36px;
            flex-shrink: 0;
          }
          .header-nouveau-btn {
            width: 36px;
            height: 36px;
            padding: 0;
            justify-content: center;
          }
          .header-user-btn { padding: 0; border: none; }
          .header-user-chevron { display: none; }
          .header-icon-btn {
            width: 36px;
            height: 36px;
          }
        }

        @media (max-width: 360px) {
          .app-header {
            padding: 8px 8px;
          }
        }
      `}</style>
    </header>
  );
};

export default Header;