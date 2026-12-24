import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import postcssRtl from 'postcss-rtlcss'
import { Mode } from 'postcss-rtlcss/options'
import traductionVite from './scripts/i18n/vite-plugin.js'

export default defineConfig({
  // ✅ Langues (FR / AR / EN) : messages JSX préparés avant la compilation, puis chaque
  //    élément affiché passe par src/i18n/jsx (traduction + miroir de droite à gauche en arabe)
  plugins: [traductionVite(), react({ jsxImportSource: '/src/i18n/jsx' })],
  css: {
    // ✅ Arabe : chaque règle gauche/droite de nos feuilles reçoit sa version [dir="rtl"]
    //    (le français et l'anglais ne changent pas)
    postcss: { plugins: [postcssRtl({ mode: Mode.override })] },
  },
  resolve: {
    // Une seule copie de React, quoi qu'importent les dépendances
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    // Pré-optimiser tout dès le démarrage : évite une ré-optimisation en cours
    // de session qui mélange deux versions de React dans le navigateur
    // ("Invalid hook call" / "reading 'useContext'" → page blanche).
    include: [
      'react', 'react-dom', 'react-dom/client',
      'react/jsx-runtime', 'react/jsx-dev-runtime',
      'react-router-dom', 'react-bootstrap', 'react-icons/fa',
      'react-data-table-component', 'recharts', 'qrcode.react',
      'axios', '@zxing/browser',
    ],
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      }
    }
  }
})