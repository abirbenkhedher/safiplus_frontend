import React from 'react'
import ReactDOM from 'react-dom/client'
import { ThemeProvider } from 'react-bootstrap'
import App from './App.jsx'
// ✅ Langues : Bootstrap (normal ou arabe de droite à gauche) est choisi dans index.html
import { INFOS_LANGUE } from './i18n/langue'
import { chargerTraductions } from './i18n/moteur'
import '@fontsource/ibm-plex-sans-arabic/arabic-400.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-500.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-600.css'
import '@fontsource/ibm-plex-sans-arabic/arabic-700.css'
import './index.css'
import './styles/theme.css';
import './styles/design-system.css';
import './i18n/rtl.css';
import { APP_NAME } from './utils/contact';
import { sauverAvantRechargementAuto } from './utils/filtresMemoire';

document.title = APP_NAME; // ✅ nom commercial (VITE_APP_NAME)

// ✅ Nouvelle version mise en ligne pendant qu'un onglet était ouvert : les anciens fichiers
//    de pages n'existent plus → on recharge une fois pour récupérer la nouvelle version.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const deja = Number(sessionStorage.getItem('rechargementVersion') || 0);
    if (Date.now() - deja < 10000) return; // évite une boucle si le serveur est vraiment en panne
    sessionStorage.setItem('rechargementVersion', String(Date.now()));
  } catch { /* stockage indisponible : on recharge quand même */ }
  event.preventDefault();
  sauverAvantRechargementAuto(); // ✅ recherches et filtres gardés malgré la mise à jour
  window.location.reload();
});

// ✅ Prix et montants : ni la molette ni les touches ↑ ↓ ne changent la valeur (90 → 90,001 par erreur).
//    Les quantités (step="1") gardent ↑ ↓.
const champDecimal = (el) => el?.tagName === 'INPUT' && el.type === 'number' && el.getAttribute('step') !== '1';
document.addEventListener('wheel', (e) => { if (champDecimal(e.target) && document.activeElement === e.target) e.target.blur(); }, { passive: true });
document.addEventListener('keydown', (e) => { if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && champDecimal(e.target)) e.preventDefault(); }, true);

// ✅ Arabe / anglais : le dictionnaire est chargé avant le premier affichage (français : immédiat)
chargerTraductions().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ThemeProvider dir={INFOS_LANGUE.dir}>
        <App />
      </ThemeProvider>
    </React.StrictMode>,
  )
})