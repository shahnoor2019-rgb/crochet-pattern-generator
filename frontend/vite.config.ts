/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    // Makes the app installable ("Add to Home Screen") and caches it for offline use.
    // The open pattern and row counter live in localStorage, so with the app files
    // cached, Crochet mode keeps working without a connection.
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Crochet Pattern Builder',
        short_name: 'Crochet',
        description: 'Design an amigurumi from simple parts and get a full crochet pattern with a row counter.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#fff8f3',
        theme_color: '#f4a6b8',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Every built file, so the whole app opens offline. Modern browsers only need woff2.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The 3D preview bundle (three.js) is larger than Workbox's 2 MB default
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        // API calls go to the backend's own origin and are never cached: patterns must be fresh
      },
    }),
  ],
  // the contrast test reads theme.css as text
  test: { css: { include: [/theme\.css/] } },
})
