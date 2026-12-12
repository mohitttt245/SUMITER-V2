import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      injectRegister: 'script',
      manifest: {
        name: 'SUMITR Enterprises',
        short_name: 'SUMITR',
        start_url: '/',
        display: 'standalone',
        theme_color: '#0B1930',
        background_color: '#F8FAFC',
        icons: [{ src: '/sumitr.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['assets/*.{js,css}'],
        navigateFallback: null,
        runtimeCaching: [],
      },
    }),
  ],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api/v1': { target: 'http://127.0.0.1:5000' } },
  },
});
