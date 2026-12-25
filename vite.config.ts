import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

/**
 * Lists each page's own files in index.html. The server (worker/ssr/page-data.ts) turns the entry for the
 * requested page into modulepreload links and removes the list.
 */
function routeChunks(): Plugin {
  return {
    name: 'bnb-route-chunks',
    transformIndexHtml: {
      order: 'post',
      handler(html, {bundle}) {
        if (!bundle) return html;
        const chunks = Object.values(bundle).filter((item) => item.type === 'chunk');
        const byFile = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
        const collect = (fileName: string, seen = new Set<string>()): Set<string> => {
          if (seen.has(fileName)) return seen;
          seen.add(fileName);
          for (const child of byFile.get(fileName)?.imports ?? []) collect(child, seen);
          return seen;
        };
        const entry = chunks.find((chunk) => chunk.isEntry);
        const alreadyLoaded = entry ? collect(entry.fileName) : new Set<string>();
        const routes: Record<string, string[]> = {};
        for (const chunk of chunks) {
          const page = chunk.facadeModuleId?.replaceAll('\\', '/').match(/\/src\/pages\/(\w+)\.tsx$/)?.[1];
          if (page) routes[page] = [...collect(chunk.fileName)].filter((file) => !alreadyLoaded.has(file)).map((file) => `/${file}`);
        }
        return html.replace('</head>', `  <script type="application/json" id="bnb-route-chunks">${JSON.stringify(routes)}</script>\n  </head>`);
      },
    },
  };
}

/**
 * Writes the analytics IDs into index.html. The production GTM container is the default; setting it
 * to an empty value disables it.
 */
function analyticsIds(env: Record<string, string>): Plugin {
  const containerId = (env.VITE_GTM_CONTAINER_ID ?? 'GTM-KBSQNSSX').trim();
  const measurementId = (env.VITE_GA_MEASUREMENT_ID || '').trim();
  const clarityId = (env.VITE_CLARITY_PROJECT_ID || '').trim();
  if (containerId && !/^GTM-[A-Z0-9]{4,12}$/.test(containerId)) throw new Error('VITE_GTM_CONTAINER_ID should look like GTM-XXXXXXX.');
  if (measurementId && !/^G-[A-Z0-9]{4,20}$/.test(measurementId)) throw new Error('VITE_GA_MEASUREMENT_ID should look like G-XXXXXXXXXX.');
  if (clarityId && !/^[a-z0-9]{6,20}$/.test(clarityId)) throw new Error('VITE_CLARITY_PROJECT_ID should be the short project code from Microsoft Clarity.');
  return {
    name: 'bnb-analytics-ids',
    transformIndexHtml: (html) => html
      .replace('name="bnb-gtm-id" content=""', `name="bnb-gtm-id" content="${containerId}"`)
      .replace('name="bnb-ga-id" content=""', `name="bnb-ga-id" content="${measurementId}"`)
      .replace('name="bnb-clarity-id" content=""', `name="bnb-clarity-id" content="${clarityId}"`),
  };
}

export default defineConfig(({mode}) => {
  return {
    plugins: [react(), tailwindcss(), routeChunks(), analyticsIds(loadEnv(mode, import.meta.dirname, 'VITE_'))],
    resolve: {
      alias: {
        '@': import.meta.dirname || path.resolve('.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/leaflet')) {
              return 'vendor-leaflet';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/react-router-dom/')
            ) {
              return 'vendor-react';
            }
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true,
        },
        '/media': {
          target: 'http://127.0.0.1:8787',
          changeOrigin: true,
        },
      },
    },
  };
});
