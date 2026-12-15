import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    // host: true = appen kan åbnes fra en telefon på samme wifi (til test af QR-koder).
    // Vite viser adressen som "Network: http://192.168.x.x:5173".
    host: true,
    // Under udvikling sendes /api/... videre til vores backend (npm run server).
    proxy: {
      '/api': {
        target: process.env.API_TARGET || 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
