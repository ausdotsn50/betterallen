/**
 * Sitemap inclusion filter (T9, #35).
 *
 * `@astrojs/sitemap` feeds every built page URL through this filter.
 * Published pages (including Place detail pages and their `/fil/`
 * twins) pass; the internal `/design-system` check page, the 404
 * page, and the `/government` + `/about` redirect sources never
 * enter the sitemap. Unpublished draft Categories have no built
 * page at all (ADR-0005), so they cannot appear here either — the
 * Playwright sitemap spec proves that against the built site.
 */
import { REDIRECT_SOURCES } from './redirects';

const EXCLUDED_PATHS = new Set(['/design-system', '/404', ...REDIRECT_SOURCES]);

export function isSitemapUrl(url: string): boolean {
  let pathname: string;
  try {
    pathname = new URL(url).pathname;
  } catch {
    pathname = url;
  }
  const bare = pathname.replace(/\/$/, '') || '/';
  return !EXCLUDED_PATHS.has(bare);
}
