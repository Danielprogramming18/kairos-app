import {mkdir, readFile, writeFile} from 'node:fs/promises';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import manifest from './package.json' with {type:'json'};
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const androidFiles = mode === 'android';
  return {
    // Relative base path so the built app works on any GitHub Pages subdirectory URL
    base: './',
    plugins: [
      {
        name: 'kairos-production-csp',
        apply: 'build',
        transformIndexHtml: {
          order: 'post',
          handler: () => [
            {tag:'meta', attrs:{name:'kairos-version', content:manifest.version}},
            {tag:'meta', attrs:{name:'kairos-build', content:process.env.GITHUB_SHA || 'local'}},
            { tag: 'meta', attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: "default-src 'self'; script-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' blob: data:; frame-src 'self' https://www.goftino.com/c/Tb6bAt; object-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'self'" + (mode === 'desktop' ? ' ipc: http://ipc.localhost' : ''),
          }, injectTo: 'head-prepend' as const }],
        },
      },
      mode === 'production' && {
        name: 'valorost-fresh-entry',
        // Older offline workers exempt this directory from their navigation fallback.
        async writeBundle({dir}) {
          if (!dir) return;
          const html = await readFile(path.join(dir, 'index.html'), 'utf8');
          const folder = path.join(dir, 'kairos-intro');
          await mkdir(folder, {recursive:true});
          await writeFile(path.join(folder, 'latest.html'), html.replace(/(src|href)="\.\//g, '$1="../'));
        },
      },
      react(),
      tailwindcss(),
      androidFiles && {
        name: 'kairos-local-file-entry',
        transformIndexHtml: {
          order: 'post',
          handler(html) {
            // A file: WebView cannot fetch an external ES module from its opaque origin.
            return html.replace(/<script type="module" crossorigin src=/g, '<script defer src=')
              .replace(/<link rel="stylesheet" crossorigin /g, '<link rel="stylesheet" ')
              .replace(/<link rel="manifest"[^>]*>/g, '');
          },
        },
      },
      !androidFiles && VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: './',
          name: 'والو روست | دستیار هوشمند تمرکز',
          short_name: 'VALOROST',
          description: 'والو روست؛ دستیار شخصی و آفلاین-محور برای مدیریت کارها، برنامه‌ریزی روزانه، پیگیری عادت‌ها، یادداشت‌ها و تمرکز عمیق.',
          theme_color: '#9472d5',
          background_color: '#0f172a',
          display: 'standalone',
          start_url: './',
          scope: './',
          shortcuts: [
            {name:'امروز',url:'./#/today',icons:[{src:'pwa-192x192.png',sizes:'192x192'}]},
            {name:'کارها',url:'./#/tasks',icons:[{src:'pwa-192x192.png',sizes:'192x192'}]},
            {name:'تمرکز',url:'./#/focus',icons:[{src:'pwa-192x192.png',sizes:'192x192'}]},
          ],
          dir: 'rtl',
          lang: 'fa',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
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
          globPatterns: ['**/*.{js,css,html,ico,png,jpg,webp,mp4,svg,woff,woff2}'],
          globIgnores: ['فرانت.html', 'kairos-intro/latest.html'],
          // The introduction is a separate HTML document, even inside the app iframe.
          navigateFallbackDenylist: [/\/kairos-intro\//],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      ...(androidFiles && {
        outDir: 'build/android',
        modulePreload: false,
        assetsInlineLimit: (name: string) => name.endsWith('.woff2') || undefined,
        rolldownOptions: {
          transform: { define: { 'import.meta.url': 'document.baseURI', 'import.meta.resolve': 'undefined' } },
          output: { format: 'iife' as const, codeSplitting: false },
        },
      }),
      chunkSizeWarningLimit: 1200,
    },
    server: {
      hmr: false,
    },
  };
});
