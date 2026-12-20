/**
 * Single definition of the layout redirects (former `/government`
 * and `/about` URLs), shared by `astro.config.mts`,
 * `src/lib/routes.ts`, `src/lib/sitemap.ts`, and
 * `scripts/url-parity.mjs`.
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
