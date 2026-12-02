import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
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