import { expect, test } from '@playwright/test';

/**
 * T7 (#33) i18n acceptance, against the built site: `/` stays English
 * (unprefixed default locale) and `/fil/…` twins of every
 * chrome-bearing page prerender with `<html lang="fil">` and
 * translated chrome, while content itself remains English-only.
 */

const FIL_CHROME_PAGES = [
  '/fil/',
  '/fil/services',
  '/fil/services/business',
  '/fil/services/business/secure-a-business-permit',
  '/fil/tourism',
  '/fil/tourism/beaches-resorts',
  '/fil/tourism/beaches-resorts/caba-beach',
  '/fil/government/elected-officials',
  '/fil/government/elected-officials/committees',
  '/fil/government/municipal-offices',
  '/fil/government/barangays',
  '/fil/government/hotlines',
  '/fil/about/allen',
  '/fil/about/bettergov',
  '/fil/contact',
];

test('en stays the unprefixed default locale with English chrome', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();

  expect(html).toContain('<html lang="en"');
  expect(html).toContain('>Home</a>');
  expect(html).toContain('All content is public domain');
  // Language switcher offers the Filipino twin of this page.
  expect(html).toContain('data-testid="language-switcher"');
  expect(html).toContain('data-locale="fil"');
  expect(html).toContain('href="/fil/"');
  expect(html).toContain('hreflang="fil"');
});

test('every chrome-bearing page has a prerendered /fil/ twin', async ({
  request,
}) => {
  for (const path of FIL_CHROME_PAGES) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();

    expect(html, path).toContain('<html lang="fil"');
    // Translated navbar + footer chrome.
    expect(html, path).toContain('>Tahanan</a>');
    expect(html, path).toContain('Mga Serbisyo');
    expect(html, path).toContain('pampublikong domain');
    // Canonical / hreflang point at the fil URL.
    expect(html, path).toContain(
      `<link rel="canonical" href="https://betterallen.org${path}"`
    );
    expect(html, path).toContain('hreflang="en"');
    expect(html, path).toContain('hreflang="fil"');
  }
});

test('/fil/ home renders Filipino hero chrome over English content', async ({
  page,
}) => {
  await page.goto('/fil/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');
  await expect(
    page.getByRole('heading', { name: 'Maligayang pagdating' })
  ).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Mga Sikat na Serbisyo' })
  ).toBeVisible();
  // Content is not translated.
  await expect(page.getByText('Caba Beach').first()).toBeVisible();
  await expect(page.getByText(/Katrina Mae E\. Suan/).first()).toBeVisible();
});

test('fil subroutes keep English content with Filipino chrome', async ({
  page,
}) => {
  await page.goto('/fil/services/business/secure-a-business-permit');
  await expect(
    page.getByRole('heading', {
      name: 'Secure a Business Permit — Municipality of Allen',
      exact: true,
    })
  ).toBeVisible();

  await page.goto('/fil/tourism/beaches-resorts/caba-beach');
  await expect(page.getByRole('heading', { name: 'Caba Beach' })).toBeVisible();
});

test('language switcher links to the same page in the other locale', async ({
  page,
}) => {
  await page.goto('/services/business');
  const toFil = page.locator(
    '[data-testid="language-switcher"] a[data-locale="fil"]'
  );
  await expect(toFil).toHaveAttribute('href', '/fil/services/business');
  await toFil.click();
  await expect(page).toHaveURL(/\/fil\/services\/business$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'fil');

  const toEn = page.locator(
    '[data-testid="language-switcher"] a[data-locale="en"]'
  );
  await expect(toEn).toHaveAttribute('href', '/services/business');
  await toEn.click();
  await expect(page).toHaveURL(/\/services\/business$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('header navigation stays inside the current locale', async ({
  request,
}) => {
  const filHtml = await (await request.get('/fil/')).text();
  expect(filHtml).toContain('href="/fil/services"');
  expect(filHtml).toContain('href="/fil/tourism"');
  expect(filHtml).toContain('href="/fil/contact"');
  expect(filHtml).toContain('href="/fil/government/elected-officials"');

  const enHtml = await (await request.get('/')).text();
  expect(enHtml).toContain('href="/services"');
  expect(enHtml).not.toContain('href="/fil/services"');
});

test('header and footer chrome labels come from the locale dictionaries', async ({
  request,
}) => {
  const enHtml = await (await request.get('/')).text();
  expect(enHtml).toContain('Emergency hotlines');
  expect(enHtml).toContain('All hotlines');
  expect(enHtml).toContain('All Services');
  expect(enHtml).toContain('Elected Officials');
  expect(enHtml).toContain('Municipal Offices');
  expect(enHtml).toContain('Contribute at GitHub');

  const filHtml = await (await request.get('/fil/')).text();
  expect(filHtml).toContain('Mga Emergency Hotline');
  expect(filHtml).toContain('Lahat ng Hotline');
  expect(filHtml).toContain('Lahat ng Mga Serbisyo');
  expect(filHtml).toContain('Mga Halal na Opisyal');
  expect(filHtml).toContain('Mga Tanggapan ng Munisipyo');
  expect(filHtml).toContain('Mag-ambag sa GitHub');
  expect(filHtml).not.toContain('Emergency hotlines');
  expect(filHtml).not.toContain('Contribute at GitHub');
});

test('/fil/government and /fil/about redirect like their en sources', async ({
  page,
}) => {
  await page.goto('/fil/government');
  await expect(page).toHaveURL(/\/fil\/government\/elected-officials$/);

  await page.goto('/fil/about');
  await expect(page).toHaveURL(/\/fil\/about\/allen$/);
});
