import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import path from 'node:path';
import { site } from './site.config.mjs';
import { prepareAssets } from './src/lib/vault.mjs';

export default defineConfig({
  site: site.url,
  output: 'static',
  trailingSlash: 'always',
  integrations: [react()],
  vite: { plugins: [{
    name: 'vault-watch',
    configureServer(server) {
      server.watcher.add(site.vaultDir);
      let timer;
      server.watcher.on('all', (event, file) => {
        if (!path.resolve(file).startsWith(site.vaultDir + path.sep)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          try { prepareAssets(); server.moduleGraph.invalidateAll(); server.ws.send({ type: 'full-reload' }); }
          catch (error) { console.error('[vault]', error.message); }
        }, 200);
      });
    },
  }] },
});
