import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, type Plugin } from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Ensures GitHub Pages NEVER serves a blank page due to:
 * 1. Stale hashed JS/CSS filenames in docs/index.html vs docs/assets/
 * 2. Missing .nojekyll or broken nested-route 404.html
 * 3. Leaked temporary public/assets/aistudio uploads
 */
function githubPagesSafePlugin(): Plugin {
  const buildVersion = Date.now().toString(36);

  return {
    name: 'emoneyo-github-pages-safe',
    apply: 'build',
    transformIndexHtml(html) {
      // Append cache-busting query string to stable asset filenames so CDN/browsers always refresh
      return html
        .replace(/(\.\/assets\/[a-zA-Z0-9._-]+\.js)(["'])/g, `$1?v=${buildVersion}$2`)
        .replace(/(\.\/assets\/[a-zA-Z0-9._-]+\.css)(["'])/g, `$1?v=${buildVersion}$2`)
        // Remove the raw-root dev redirect snippet from the already-built HTML
        .replace(/<!-- RAW_ROOT_REDIRECT_START -->[\s\S]*?<!-- RAW_ROOT_REDIRECT_END -->\s*/g, '');
    },
    closeBundle() {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      const docsDir = path.resolve(ROOT_DIR, 'docs');

      // 1. Strip temporary private attachment folder if present
      const distAistudio = path.join(distDir, 'assets', 'aistudio');
      if (fs.existsSync(distAistudio)) {
        fs.rmSync(distAistudio, { recursive: true, force: true });
      }

      // 2. Ensure .nojekyll in dist
      fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

      // 3. Build smart 404.html that redirects nested unknown paths back to the app root cleanly
      const indexHtmlPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtmlPath)) {
        const indexHtml = fs.readFileSync(indexHtmlPath, 'utf8');
        const spaRedirectScript = `<script>
      (function(){
        try {
          var p = window.location.pathname || '/';
          var parts = p.split('/').filter(Boolean);
          // On user site (emoneyo.github.io/deep/path) redirect to /; keep query & hash
          var host = window.location.hostname || '';
          var isUserRoot = host.endsWith('.github.io') && host.split('.')[0].toLowerCase() === (parts[0] || '').toLowerCase();
          if (parts.length >= 2 && !isUserRoot && !p.endsWith('/docs/') && p !== '/docs') {
            var base = host.endsWith('.github.io') ? '/' + parts[0] + '/' : '/';
            fetch(base + 'assets/app.js', { method: 'HEAD' }).then(function(r){
              window.location.replace((r.ok ? base : '/') + window.location.search + window.location.hash);
            }).catch(function(){
              window.location.replace('/' + window.location.search + window.location.hash);
            });
          } else if (parts.length === 1 && !p.endsWith('/') && p.indexOf('.') === -1) {
            fetch('./assets/app.js', { method: 'HEAD' }).then(function(r){
              if (!r.ok) window.location.replace('/' + window.location.search + window.location.hash);
            }).catch(function(){});
          }
        } catch (e) {}
      })();
    </script>`;
        const notFoundHtml = indexHtml.replace('</head>', `    ${spaRedirectScript}\n  </head>`);
        fs.writeFileSync(path.join(distDir, '404.html'), notFoundHtml, 'utf8');

        // 4. Verify every referenced local ./assets/* file actually exists
        const refs = [...indexHtml.matchAll(/["'](\.\/assets\/[^"'?#]+)/g)].map((m) => m[1]);
        for (const rel of refs) {
          const abs = path.join(distDir, rel.replace(/^\.\//, ''));
          if (!fs.existsSync(abs)) {
            throw new Error(`[githubPagesSafePlugin] Missing built asset referenced in index.html: ${rel}`);
          }
        }
      }

      // 5. Mirror clean dist/ -> docs/ so branch-based GitHub Pages (/docs) stays 100% synced
      fs.rmSync(docsDir, { recursive: true, force: true });
      fs.cpSync(distDir, docsDir, { recursive: true });
    },
  };
}

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), githubPagesSafePlugin()],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: ['es2020', 'chrome87', 'safari14', 'firefox78', 'edge88'],
      cssCodeSplit: false,
      sourcemap: false,
      rollupOptions: {
        output: {
          entryFileNames: 'assets/app.js',
          chunkFileNames: 'assets/chunk-[name].js',
          assetFileNames: (assetInfo) => {
            const name = assetInfo.names?.[0] || assetInfo.name || '';
            if (name.endsWith('.css')) {
              return 'assets/app.css';
            }
            return 'assets/[name][extname]';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
