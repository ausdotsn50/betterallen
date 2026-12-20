import { writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { ALL_REDIRECTS, cloudflareRedirects } from './src/lib/redirects';
import { isSitemapUrl } from './src/lib/sitemap';

const cloudflareRedirectsFile: AstroIntegration = {
  name: 'cloudflare-redirects-file',
  hooks: {
    'astro:build:done': ({ dir }) =>
      writeFile(new URL('_redirects', dir), cloudflareRedirects()),
  },
};

export default defineConfig({
  site: 'https://betterallen.org',
  output: 'static',
  // Page addresses have no trailing slash (ADR-0007). Keep in step
  // with `html_handling` in `wrangler.jsonc`.
  trailingSlash: 'never',
  // Single definition in `src/lib/redirects.ts` (en + /fil/ twins).
  redirects: ALL_REDIRECTS,
  integrations: [
    react(),
    sitemap({ filter: isSitemapUrl }),
    cloudflareRedirectsFile,
  ],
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
