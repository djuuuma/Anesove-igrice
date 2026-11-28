import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      // Font (Baloo 2) mora biti u kešu da radi bez interneta; dovoljni su latinični podskupovi (š, č, ć, ž, đ).
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*latin*.woff2'],
      },
      manifest: {
        name: 'Anesove igrice',
        short_name: 'Igrice',
        description: 'Kolekcija mobilnih igrica',
        lang: 'bs',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1c1822',
        theme_color: '#1c1822',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
