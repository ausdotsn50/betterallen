import { expect, test } from '@playwright/test';

test('home page ships SEO meta in raw built HTML', async ({ request }) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);

  // Raw HTML from the request context: no JavaScript execution, so these
  // assertions only pass when meta is rendered at build time.
  const html = await response.text();

  expect(html).toContain('<html lang="en"');
  // T6: the real home page sets its own title (as the old SPA did).
  expect(html).toContain('<title>Home | Municipality of Allen</title>');
  expect(html).toContain('name="description"');
  expect(html).toContain('property="og:title"');
  expect(html).toContain('property="og:description"');
  expect(html).toContain(
    'property="og:image" content="https://betterallen.org/og-image.png"'
  );
  expect(html).toContain(
    'property="og:url" content="https://betterallen.org/"'
  );
  expect(html).toContain(
    '<link rel="canonical" href="https://betterallen.org/"'
  );
});

test('unknown route renders the built 404 page', async ({ request }) => {
  const response = await request.get('/no-such-page');

  expect(response.status()).toBe(404);
  expect(await response.text()).toContain('Page not found');
});
