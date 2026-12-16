import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'
import './styles/theme.css';
import './styles/design-system.css';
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)