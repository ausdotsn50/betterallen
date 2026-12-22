import { expect, test, type Page } from '@playwright/test';

/**
 * T8 (#34) acceptance against the built site: Islands ship JS only
 * where interactivity is real (search on home/services, design-system
 * demos), content pages ship only the tiny vanilla header script
 * (header widgets, menus, Hotlines, and page motion — ~10.6 KiB,
 * zero React runtime), and colocated images are responsive
 * with explicit dimensions (no layout shift).
 */

// No live feeds: a slow reply would keep the network from going idle.
test.beforeEach(({ page }) =>
  page.route(/open-meteo|exchangerate-api/, route => route.abort())
);

async function trackJsBytes(
  page: Page
): Promise<{ bytes: () => Promise<number>; urls: string[] }> {
  const bodies: Promise<number>[] = [];
  const urls: string[] = [];
  page.on('response', response => {
    if (!response.url().endsWith('.js')) return;
    urls.push(new URL(response.url()).pathname);
    // The preview server sends no content-length, so measure bodies.
    bodies.push(
      response
        .body()
        .then(body => body.length)
        .catch(() => 0)
    );
  });
  return {
    urls,
    bytes: async () => (await Promise.all(bodies)).reduce((a, b) => a + b, 0),
  };
}

async function typeUntilVisible(
  page: Page,
  query: string,
  resultPattern: RegExp
) {
  const input = page.getByPlaceholder('Search services...').first();
  await expect(input).toBeVisible();
  // The search Island hydrates lazily (client:visible); typing before
  // hydration is lost, so re-fill until results appear.
  await expect
    .poll(
      async () => {
        await input.fill(query);
        await page.waitForTimeout(150);
        return page
          .getByText(resultPattern)
          .first()
          .isVisible()
          .catch(() => false);
      },
      { timeout: 15_000 }
    )
    .toBe(true);
}

test('content pages ship only the tiny vanilla header script (no React)', async ({
  page,
}) => {
  const tracked = await trackJsBytes(page);

  let total = 0;
  for (const path of ['/tourism/beaches-resorts/caba-beach', '/contact']) {
    tracked.urls.length = 0;
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    // Exactly one small shared chunk: the vanilla SiteHeader script.
    // No Astro client runtime, no React, no Island chunks.
    expect(tracked.urls).toHaveLength(1);
    expect(tracked.urls[0]).toContain('SiteHeader');
    const pageBytes = (await tracked.bytes()) - total;
    total += pageBytes;
    expect(pageBytes).toBeGreaterThan(0);
    expect(pageBytes).toBeLessThan(16 * 1024);
  }
});

test('home ships only the search Island JS within budget', async ({ page }) => {
  const tracked = await trackJsBytes(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Header script (~10 KiB) + search Island (Astro client runtime +
  // SearchBar chunk, ~220 KiB raw in the budget report); still far
  // below the 350 KiB per-page cap.
  expect(await tracked.bytes()).toBeGreaterThan(0);
  expect(await tracked.bytes()).toBeLessThan(350 * 1024);
});

test('search Island on home finds a Service Document', async ({ page }) => {
  await page.goto('/');

  await typeUntilVisible(page, 'business permit', /Secure a Business Permit/);

  const result = page
    .getByRole('link', { name: /Secure a Business Permit/ })
    .first();
  await expect(result).toHaveAttribute(
    'href',
    '/services/business/secure-a-business-permit'
  );
});

test('search Island on /services finds a Service Document', async ({
  page,
}) => {
  await page.goto('/services');

  await typeUntilVisible(page, 'business permit', /Secure a Business Permit/);

  await page
    .getByRole('link', { name: /Secure a Business Permit/ })
    .first()
    .click();
  await expect(page).toHaveURL(
    /\/services\/business\/secure-a-business-permit/
  );
});

test('search Island shows the no-results label', async ({ page }) => {
  await page.goto('/services');

  await typeUntilVisible(page, 'zzz-no-such-service', /No results found/);
});

test('search Island shows results for text typed before it loads', async ({
  page,
}) => {
  let release = () => {};
  const released = new Promise<void>(resolve => (release = resolve));
  await page.route(/SearchBar.*\.js/, async route => {
    await released;
    await route.continue();
  });
  await page.goto('/services', { waitUntil: 'domcontentloaded' });
  const input = page.getByPlaceholder('Search services...');
  await input.fill('business permit');
  release();

  await expect(
    page.getByRole('link', { name: /Secure a Business Permit/ }).first()
  ).toBeVisible();
  await expect(input).toHaveValue('business permit');
});

for (const [path, placeholder, prefix] of [
  ['/', 'Search services...', ''],
  ['/services', 'Search services...', ''],
  ['/fil', 'Maghanap ng mga serbisyo...', '/fil'],
  ['/fil/services', 'Maghanap ng mga serbisyo...', '/fil'],
]) {
  test(`a keyboard user can open a search result on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByPlaceholder(placeholder).fill('secure a business permit');
    const results = page.getByTestId('search-results').getByRole('link');
    await expect(results.first()).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(results.first()).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(
      new RegExp(`:\\d+${prefix}/services/business/secure-a-business-permit$`)
    );
  });
}

test('search results close when focus leaves them', async ({ page }) => {
  await page.goto('/services');
  await page.getByPlaceholder('Search services...').fill('business permit');
  const panel = page.getByTestId('search-results');
  await expect(panel).toBeVisible();
  const count = await panel.getByRole('link').count();
  for (let i = 0; i < count; i++) {
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('link').nth(i)).toBeFocused();
  }
  await page.keyboard.press('Tab');
  await expect(panel).toBeHidden();
});

test('the search index loads on focus, once', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    if (request.url().includes('search-index')) requests.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(requests).toHaveLength(0);

  const input = page.getByPlaceholder('Search services...');
  await input.fill('permit');
  await expect(page.getByTestId('search-results')).toBeVisible();
  await input.blur();
  await input.fill('business');
  await expect(page.getByTestId('search-results')).toBeVisible();
  expect(requests).toHaveLength(1);
});

test('the search index loads for a box focused before the Island', async ({
  page,
}) => {
  let release = () => {};
  const released = new Promise<void>(resolve => (release = resolve));
  await page.route(/SearchBar.*\.js/, async route => {
    await released;
    await route.continue();
  });
  await page.goto('/services', { waitUntil: 'domcontentloaded' });
  await page.getByPlaceholder('Search services...').focus();
  const requested = page.waitForRequest('**/search-index.json');
  release();
  await requested;
});

test('a slow search index shows no message until it loads', async ({
  page,
}) => {
  let release = () => {};
  const released = new Promise<void>(resolve => (release = resolve));
  await page.route('**/search-index.json', async route => {
    await released;
    await route.continue();
  });
  await page.goto('/services');
  const requested = page.waitForRequest('**/search-index.json');
  await page.getByPlaceholder('Search services...').fill('zzz-no-such-service');
  await requested;
  await page.waitForTimeout(300);
  await expect(page.getByTestId('search-results')).toBeHidden();

  release();
  await expect(page.getByText('No results found')).toBeVisible();
});

for (const [path, placeholder, message, services] of [
  [
    '/',
    'Search services...',
    'Search is not available right now. Browse all services.',
    '/services',
  ],
  [
    '/fil',
    'Maghanap ng mga serbisyo...',
    'Hindi available ang paghahanap sa ngayon. Tingnan ang lahat ng serbisyo.',
    '/fil/services',
  ],
]) {
  test(`a failed search index links to Services and retries on ${path}`, async ({
    page,
  }) => {
    let fail = true;
    await page.route('**/search-index.json', route =>
      fail ? route.fulfill({ status: 503 }) : route.continue()
    );
    await page.goto(path);
    const input = page.getByPlaceholder(placeholder);
    await input.fill('business permi');
    const panel = page.getByTestId('search-results');
    await expect(panel).toHaveText(message);
    await expect(panel.getByRole('link')).toHaveAttribute('href', services);

    // A keystroke retries, and so does the next focus.
    const retried = page.waitForResponse('**/search-index.json');
    await input.press('t');
    await retried;
    await expect(panel).toHaveText(message);
    await input.blur();
    fail = false;
    await input.focus();
    await expect(
      panel.getByRole('link', { name: /Secure a Business Permit/ })
    ).toBeVisible();
  });
}

for (const [width, height] of [
  [320, 568],
  [390, 664],
  [390, 844],
  [844, 390],
  [820, 1180],
  [1024, 768],
  [1366, 650],
  [1440, 900],
]) {
  test(`search results on home are fully on the first screen (${width}x${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    for (const path of ['/', '/fil']) {
      await page.goto(path);
      await page.getByRole('searchbox').fill('permit');
      const list = page.getByTestId('search-results');
      await expect(list).toBeVisible();
      expect(await page.evaluate(() => window.scrollY), path).toBe(0);
      const box = (await list.boundingBox())!;
      const header = (await page.locator('header').first().boundingBox())!;
      expect(box.y, path).toBeGreaterThanOrEqual(header.y + header.height);
      expect(box.y + box.height, path).toBeLessThanOrEqual(height);
      expect(box.height, path).toBeGreaterThan(120);
    }
  });
}

test('listing images are responsive with explicit dimensions', async ({
  request,
}) => {
  const html = await (await request.get('/tourism/beaches-resorts')).text();

  const cardImg = html.match(/<img[^>]*Caba Beach[^>]*>/)?.[0] ?? '';
  expect(cardImg).toContain('srcset="');
  expect(cardImg).toContain('400w');
  expect(cardImg).toContain('680w');
  expect(cardImg).toContain('800w');
  expect(cardImg).toMatch(/\bwidth="\d+"/);
  expect(cardImg).toMatch(/\bheight="\d+"/);
  expect(cardImg).toContain('loading="lazy"');
});

test('Place cards download an image that fits their slot', async ({ page }) => {
  for (const width of [1366, 1024, 820, 412]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/tourism/beaches-resorts']) {
      await page.goto(path);
      const image = page.locator('img[srcset*="680w"]').first();
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
        .not.toBe('');
      const [source, slot] = await image.evaluate((img: HTMLImageElement) => {
        const chosen = new URL(img.currentSrc).pathname;
        const entry = img.srcset.split(', ').find(s => s.startsWith(chosen))!;
        return [parseInt(entry.split(' ')[1]), img.clientWidth];
      });
      expect(source, `${path} at ${width}`).toBe(400);
      expect(source).toBeGreaterThanOrEqual(slot);
    }
  }
});

test('Place detail image is responsive, eager, and dimensioned', async ({
  request,
}) => {
  const html = await (
    await request.get('/tourism/beaches-resorts/caba-beach')
  ).text();

  const heroImg = html.match(/<img[^>]*Caba Beach in[^>]*>/)?.[0] ?? '';
  expect(heroImg).toContain('srcset="');
  expect(heroImg).toContain('640w');
  expect(heroImg).toContain('sizes="(max-width: 896px) 100vw, 896px"');
  expect(heroImg).toMatch(/\bwidth="\d+"/);
  expect(heroImg).toMatch(/\bheight="\d+"/);
  expect(heroImg).toContain('fetchpriority="high"');
});

test('tourism hero and header/footer logos are dimensioned', async ({
  request,
}) => {
  const heroHtml = await (await request.get('/tourism')).text();
  const heroImg = heroHtml.match(/<img[^>]*ba-tonying[^>]*>/)?.[0] ?? '';
  expect(heroImg).toContain('828w');
  expect(heroImg).toContain('sizes="100vw"');
  expect(heroImg).toMatch(/\bwidth="\d+"/);
  expect(heroImg).toMatch(/\bheight="\d+"/);

  // Public-folder logos cannot go through astro:assets, so they carry
  // explicit intrinsic dimensions to reserve their box (zero CLS).
  const homeHtml = await (await request.get('/')).text();
  expect(homeHtml).toContain(
    'src="/betterallen_navbar.webp" alt="BetterAllen" width="644" height="120"'
  );
  expect(homeHtml).toContain('width="773" height="144"');
});
