/**
 * Single definition of the layout redirects (former `/government`
 * and `/about` URLs), shared by `astro.config.mts`,
 * `src/lib/routes.ts`, `src/lib/sitemap.ts`, and
 * `scripts/url-parity.mjs`. The build also writes them to
 * `dist/_redirects`, so Cloudflare answers with real 301s.
 */

export interface RouteRedirect {
  from: string;
  to: string;
}

export const ROUTE_REDIRECTS: RouteRedirect[] = [
  { from: '/government', to: '/government/elected-officials' },
  { from: '/about', to: '/about/allen' },
];

/** Every redirect (en + derived `/fil/` twins) as an Astro map. */
export const ALL_REDIRECTS: Record<string, string> = Object.fromEntries([
  ...ROUTE_REDIRECTS.map(r => [r.from, r.to] as const),
  ...ROUTE_REDIRECTS.map(r => [`/fil${r.from}`, `/fil${r.to}`] as const),
]);

export const REDIRECT_SOURCES: ReadonlySet<string> = new Set(
  Object.keys(ALL_REDIRECTS)
);

/** The pre-Astro sitemap address, which crawlers may still request. */
const SITEMAP_REDIRECT: RouteRedirect = {
  from: '/sitemap.xml',
  to: '/sitemap-index.xml',
};

/**
 * Contents of Cloudflare's `_redirects` file. Pages get a rule for
 * the trailing-slash form too, so it takes one redirect, not two.
 */
export function cloudflareRedirects(): string {
  const pageRules = Object.entries(ALL_REDIRECTS).flatMap(([from, to]) => [
    `${from} ${to} 301`,
    `${from}/ ${to} 301`,
  ]);
  const { from, to } = SITEMAP_REDIRECT;
  return [...pageRules, `${from} ${to} 301`, ''].join('\n');
}
