import { useState, useEffect, Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import ChargementPage from '../common/ChargementPage';
import AbonnementBanner from './AbonnementBanner';
import Sidebar from './Sidebar';
import Header from './Header';
import useAutoLogout from '../../hooks/useAutoLogout'; // ✅ AJOUT
import EssaiTermine from './EssaiTermine';
import RappelRetards from './RappelRetards';
import RappelEcheancesOccasion from './RappelEcheancesOccasion';
import AlerteCreditEmploye from './AlerteCreditEmploye';
import BriefingMatin from './BriefingMatin';
import NotificationsPush from './NotificationsPush';
import AssistantChat from '../assistant/AssistantChat';
import { useAuth } from '../../context/AuthContext';

const Layout = () => {
  const { user, isSuperAdmin } = useAuth();
  // ✅ Essai gratuit terminé : seul l'écran « Passer à un abonnement » est accessible
  const essaiTermine = user?.organisation?.abonnement?.statut === 'essai_termine' && !isSuperAdmin();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (window.innerWidth <= 992) return false;
    return localStorage.getItem('sidebarCollapsed') === 'true';
  });
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 992);

  // ✅ Déconnexion auto pour les COMMERCIAUX (10 min d'inactivité)
  useAutoLogout();

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 992;
      setIsMobile(mobile);

      if (mobile) {
        setSidebarCollapsed(false);
        setSidebarOpen(false);
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!isMobile) {
      localStorage.setItem('sidebarCollapsed', sidebarCollapsed);
    }
  }, [sidebarCollapsed, isMobile]);

  // ✅ Mode caisse tactile (plein écran) : le bouton « Menu » de la caisse ouvre le menu en tiroir, déplié
  const [menuCaisse, setMenuCaisse] = useState(false);
  useEffect(() => {
    const ouvrir = () => { setMenuCaisse(true); setSidebarOpen(true); };
    const fermer = () => { setMenuCaisse(false); setSidebarOpen(false); };
    window.addEventListener('caisse:ouvrir-menu', ouvrir);
    window.addEventListener('caisse:fermer-menu', fermer);
    return () => {
      window.removeEventListener('caisse:ouvrir-menu', ouvrir);
      window.removeEventListener('caisse:fermer-menu', fermer);
    };
  }, []);

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);
  const closeSidebar = () => { setSidebarOpen(false); setMenuCaisse(false); };
  const toggleCollapse = () => setSidebarCollapsed(!sidebarCollapsed);

  if (essaiTermine) return <EssaiTermine />;

  return (
    <div className="app-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        isCollapsed={sidebarCollapsed && !menuCaisse}
        onToggleCollapse={toggleCollapse}
      />

      <div className={`app-main ${sidebarCollapsed && !isMobile ? 'collapsed' : ''}`}>
        <Header onToggleSidebar={toggleSidebar} />
        {/* ✅ Rappel sonore des réparations en retard (commercial + réparateur) */}
        <RappelRetards />
        {/* ✅ Échéances de vente occasion : popup sonore, une fois par personne */}
        <RappelEcheancesOccasion />
        {/* ✅ Limite de crédit client atteinte par un employé : popup admin, une fois */}
        <AlerteCreditEmploye />
        {/* ✅ Briefing du matin : administrateurs, une fois par jour (bouton de l'en-tête pour le rouvrir) */}
        <BriefingMatin />

        <main className="app-content">
          <div className="fade-in-up">
            <AbonnementBanner />
            {/* ✅ Activation des notifications push (rappel des retards, application fermée) */}
            <NotificationsPush />
            {/* Le menu et l'en-tête restent affichés pendant le chargement d'une page */}
            <Suspense fallback={<ChargementPage />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {/* ✅ Assistant IA : aide à l'utilisation (masqué si non configuré sur le serveur) */}
      <AssistantChat />

      <style>{`
        .app-layout {
          min-height: 100vh;
          background: var(--gray-50);
          transition: background 250ms ease;
        }

        .app-main {
          margin-left: var(--sidebar-width);
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        .app-main.collapsed {
          margin-left: var(--sidebar-collapsed-width);
        }

        .app-content {
          margin-top: var(--header-height);
          padding: 24px;
          flex: 1;
          min-width: 0;
          /* ✅ Mots très longs (sans espace) : retour à la ligne au lieu de déborder.
             « break-word » et non « anywhere » : « anywhere » laissait les tableaux réduire
             leurs colonnes à une seule lettre (N° « F/A/-/2/0… » vertical sur téléphone). */
          overflow-wrap: break-word;
        }

        /* ✅ Mode sombre */
        [data-theme="dark"] .app-layout {
          background: #0f1117;
        }

        [data-theme="dark"] .app-main,
        [data-theme="dark"] .app-content {
          background: #0f1117;
          color: #e5e7eb;
        }

        @media (max-width: 992px) {
          .app-main,
          .app-main.collapsed {
            margin-left: 0;
          }

          .app-content {
            padding: 16px;
          }
        }

        @media (max-width: 360px) {
          .app-content {
            padding: 12px;
          }
        }
      `}</style>
    </div>
  );
};

export default Layout;