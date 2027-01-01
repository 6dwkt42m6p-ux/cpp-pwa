import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages liefert unter /<repo-name>/ aus.
const base = process.env.GITHUB_ACTIONS ? '/cpp-pwa/' : '/'

export default defineConfig({
  base,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'C++ Trainer',
        short_name: 'C++ Trainer',
        description: 'Lernpfad und Karteikarten für C++',
        lang: 'de',
        theme_color: '#0D151A',
        background_color: '#0D151A',
        display: 'standalone',
        orientation: 'any',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          { src: 'icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      // mac-*: Editor und Ausführen gibt es nur am lokalen Server; das iPhone lädt und speichert sie nie.
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'], globIgnores: ['**/mac-*.{js,css}'] },
    }),
  ],
})
