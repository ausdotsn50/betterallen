import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { ALL_REDIRECTS } from './src/lib/redirects';
import { isSitemapUrl } from './src/lib/sitemap';

export default defineConfig({
  site: 'https://betterallen.org',
  output: 'static',
  // Single definition in `src/lib/redirects.ts` (en + /fil/ twins).
  redirects: ALL_REDIRECTS,
  integrations: [react(), sitemap({ filter: isSitemapUrl })],
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'fil'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  },
});
