import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { site } from './site.config.mjs';
import { prepareAssets } from './src/lib/vault.mjs';

export default defineConfig({
  site: site.url,
  base: site.base,
  output: 'static',
  trailingSlash: 'always',
  integrations: [react()],
  vite: {
    resolve: {
      alias: {
        '@': path.resolve('./src'),
      },
    },
    server: { watch: { ignored: ['**/.cache/vault-images/**'] } },
    plugins: [
      tailwindcss(),
      {
        name: 'vault-watch',
        configureServer(server) {
          server.watcher.add(site.vaultDir);
          let timer;
          let active = false;
          let pending = false;
          const rebuild = async () => {
            if (active) { pending = true; return; }
            active = true;
            try {
              do {
                pending = false;
                try {
                  await prepareAssets();
                  server.moduleGraph.invalidateAll();
                  server.ws.send({ type: 'full-reload' });
                } catch (error) { console.error('[vault]', error.message); }
              } while (pending);
            } finally { active = false; }
          };
          server.watcher.on('all', (event, file) => {
            if (!path.resolve(file).startsWith(site.vaultDir + path.sep)) return;
            clearTimeout(timer);
            timer = setTimeout(rebuild, 200);
          });
        },
      },
    ],
  },
});
