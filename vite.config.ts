import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const isGitHubPages = process.env.GITHUB_PAGES === 'true';
const appBase = isGitHubPages ? '/Camellia-Ai/' : './';
const swScope = isGitHubPages ? '/Camellia-Ai/' : './';

export default defineConfig({
  base: appBase,
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'disable-hmr-client-websocket',
      apply: 'serve',
      enforce: 'post',
      transform(code, id) {
        if (id.includes('vite/dist/client/client.mjs') || id.endsWith('/@vite/client')) {
          return code.replace(
            /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
            'let wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
          );
        }
        return null;
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: [
        'camellia-profile.svg',
        'camellia-logo.png',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
        'monetag-loader.js',
      ],
      manifest: {
        name: 'Camellia AI — Assistant of M R S',
        short_name: 'Camellia AI',
        description:
          'Personal AI assistant of M R S — multi-provider SSE streaming, live web search, math, code execution guidance, document reading, and voice.',
        theme_color: '#e11d48',
        background_color: '#0b0e14',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: swScope,
        start_url: swScope,
        categories: ['productivity', 'utilities', 'education'],
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['monetag-loader.js'],
        globPatterns: ['**/*.{js,mjs,css,html,ico,png,svg,woff,woff2,ttf}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'camellia-google-fonts',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/api\/(?:models|voice\/config|health)(?:\?.*)?$/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'camellia-api-metadata',
              networkTimeoutSeconds: 5,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'lucide-react'],
          markdown: [
            'react-markdown',
            'remark-gfm',
            'remark-math',
            'rehype-katex',
            'rehype-highlight',
            'highlight.js',
            'katex',
          ],
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
    ws: false,
    hmr: false,
  },
});
