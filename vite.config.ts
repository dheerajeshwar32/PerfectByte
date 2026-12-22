import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'og-image.png', 'sw-share-target.js'],
      manifest: {
        name: 'PerfectByte | Zero Compromise Compression',
        short_name: 'PerfectByte',
        description: 'Local file compression and conversion with optional Gemini planning',
        theme_color: '#080A12',
        background_color: '#080A12',
        display: 'standalone',
        orientation: 'any',
        start_url: '/target-size',
        shortcuts: [
          { name: 'All tools', url: '/' },
          { name: 'Bulk Compression', url: '/bulk-compress' },
          { name: 'PDF Studio', url: '/pdf-tools' },
          { name: 'Image workflow', url: '/workflow' },
        ],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ],
        share_target: {
          action: '/target-size',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            files: [
              {
                name: 'file',
                accept: ['image/*', 'application/pdf']
              }
            ]
          }
        }
      },
      workbox: {
        importScripts: ['/sw-share-target.js'],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,pdf,wasm,mjs}', '**/*-latin-*.woff2'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024
      }
    })
  ],
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/pdf-lib') || id.includes('node_modules/@pdf-lib')) {
            return 'pdf-lib';
          }
          if (id.includes('node_modules/lucide-react')) {
            return 'lucide-icons';
          }
        }
      }
    }
  }
});
