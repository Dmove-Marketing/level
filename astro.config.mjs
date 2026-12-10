import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Páginas fora do sitemap (rascunhos e versões em aprovação).
const foraDoSitemap = ['/corporativo-v2/'];

export default defineConfig({
  site: 'https://leveleventos.com.br',
  output: 'static',
  prefetch: true,
  // URLs com barra no fim, iguais às do WordPress (/aniversarios/, /slug-do-post/).
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) => !foraDoSitemap.some((p) => page.endsWith(p)),
    }),
  ],
  build: {
    inlineStylesheets: 'always',
  },
  server: {
    port: 4321,
  },
});
