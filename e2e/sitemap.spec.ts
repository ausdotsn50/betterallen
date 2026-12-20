import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * T9 (#35) sitemap/SEO parity, against the built site.
 *
 * `@astrojs/sitemap` output (`dist/sitemap-*.xml`, listed by
 * `dist/sitemap-index.xml`) must contain only live, rendered URLs:
 * every entry returns HTTP 200 without a redirect, carries a
 * canonical equal to the sitemap `<loc>`, OG title/description/image/url, and a
 * `<html lang>` matching its locale (`/fil/…` → `fil`, else `en`).
 * Place detail pages are included; unpublished draft Categories
 * (`/services/environment`, `/services/housing-land-use`,
 * `/tourism/activities-recreation`) and the internal
 * `/design-system` check page are excluded.
 *
 * Expected count: 153 published pages per locale (157 pre-astro
 * URLs − 3 drafts − 2 redirect sources + `/government/hotlines`;
 * see `src/lib/routes.test.ts`) × 2 locales (`en` + `fil`) = 306.
 */

// The Playwright webServer rebuilds `dist/` before this runs.
async function readSitemapUrls(): Promise<string[]> {
  const dist = join(process.cwd(), 'dist');
  const index = await readFile(join(dist, 'sitemap-index.xml'), 'utf8');
  const members = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m =>
    m[1].replace('https://betterallen.org/', '')
  );
  expect(members.length).toBeGreaterThan(0);

  const urls: string[] = [];
  for (const name of await readdir(dist)) {
    if (!/^sitemap-\d+\.xml$/.test(name)) continue;
    const xml = await readFile(join(dist, name), 'utf8');
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      urls.push(m[1]);
    }
  }
  return urls.sort();
}

test('sitemap contains only live published URLs (en + fil twins)', async () => {
  const urls = await readSitemapUrls();

  expect(urls).toHaveLength(306);
  expect(new Set(urls).size).toBe(urls.length);

  const paths = urls.map(u => new URL(u).pathname);
  for (const excluded of [
    '/design-system',
    '/services/environment',
    '/services/housing-land-use',
    '/tourism/activities-recreation',
    '/government',
    '/about',
    '/fil/government',
    '/fil/about',
    '/404',
  ]) {
    expect(paths, excluded).not.toContain(excluded);
  }

  // Place detail pages are real sitemap entries (both locales,
  // including the category-scoped duplicate slug).
  for (const place of [
    '/tourism/beaches-resorts/caba-beach',
    '/tourism/beaches-resorts/birmingham-hotel',
    '/tourism/hotels-lodging/birmingham-hotel',
    '/fil/tourism/beaches-resorts/caba-beach',
  ]) {
    expect(paths, place).toContain(place);
  }
});

test('every sitemap URL renders 200 with canonical, OG and lang', async ({
  request,
}) => {
  const urls = await readSitemapUrls();

  for (const loc of urls) {
    const path = new URL(loc).pathname;
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), `${path} -> ${response.url()}`).toBe(200);
    const html = await response.text();

    const expectedLang =
      path === '/fil' || path.startsWith('/fil/') ? 'fil' : 'en';
    expect(html, path).toContain(`<html lang="${expectedLang}"`);
    expect(html, path).toMatch(/<title>[^<]+<\/title>/);

    expect(html, path).toContain(`<link rel="canonical" href="${loc}"`);
    expect(html, path).toContain(`property="og:url" content="${loc}"`);
    expect(html, path).toMatch(/property="og:title" content="[^"]+"/);
    expect(html, path).toMatch(/property="og:description" content="[^"]+"/);
    // Absolute og:image — site default, or a Place's external image.
    expect(html, path).toMatch(/property="og:image" content="https:\/\/[^"]+"/);
    expect(html, path).toMatch(/property="og:locale"/);

    // Every page except Home has breadcrumbs.
    const isHome = path === '/' || path === '/fil';
    expect(html.includes('aria-label="Breadcrumb"'), path).toBe(!isHome);
  }
});

test('old and trailing-slash addresses redirect to the current ones', async ({
  request,
}) => {
  for (const [from, status, to] of [
    ['/sitemap.xml', 301, '/sitemap-index.xml'],
    ['/about', 301, '/about/allen'],
    ['/about/', 301, '/about/allen'],
    ['/fil/government/', 301, '/fil/government/elected-officials'],
    ['/services/business/', 307, '/services/business'],
    ['/fil/', 307, '/fil'],
  ] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect(response.status(), from).toBe(status);
    expect(response.headers().location, from).toBe(to);
  }
});

test('robots.txt names the sitemap by its full URL', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain(
    'Sitemap: https://betterallen.org/sitemap-index.xml'
  );
});
