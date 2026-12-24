import { expect, test } from '@playwright/test';

const PERMIT = '/services/business/secure-a-business-permit';

for (const [device, width, height] of [
  ['phone', 390, 844],
  ['small phone', 320, 640],
  ['laptop', 1024, 768],
  ['desktop', 1440, 900],
] as const) {
  test(`summary box is in its place on a ${device}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(PERMIT);
    const box = async (selector: string) =>
      (await page.locator(selector).first().boundingBox())!;
    const summary = await box('aside dl');
    const text = await box('#who-can-apply');
    const title = await box('h1');
    if (width >= 1024) {
      expect(summary.x).toBeGreaterThan(text.x + text.width);
      // The box starts beside the title, not below it.
      expect((await box('main aside')).y).toBeLessThanOrEqual(title.y);
    } else {
      expect(summary.y + summary.height).toBeLessThan(text.y);
    }
    // The title and the text share one left edge.
    expect(text.x).toBe(title.x);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(width);
  });
}

test('related services fill the width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 680 });
  await page.goto(PERMIT);
  const section = page.locator('section[aria-labelledby="more-services"]');
  expect((await section.boundingBox())!.width).toBe(1232);
});

for (const [device, width, height] of [
  ['phone', 390, 844],
  ['laptop', 1280, 680],
] as const) {
  test(`"On This Page" links scroll smoothly to their section on a ${device}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(PERMIT);
    const links = page
      .getByRole('navigation', { name: 'On This Page' })
      .getByRole('link');
    await expect(links).toHaveCount(3);
    const headerEdge = () =>
      page
        .locator('header')
        .first()
        .evaluate(el => el.getBoundingClientRect().bottom);

    for (const link of await links.all()) {
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      // The scroll positions of each frame after the click.
      const frames = await link.evaluate(async el => {
        const seen = new Set<number>();
        (el as HTMLElement).click();
        const start = performance.now();
        while (performance.now() - start < 1_500) {
          await new Promise(requestAnimationFrame);
          seen.add(window.scrollY);
        }
        return seen.size;
      });
      expect(frames).toBeGreaterThan(5);

      const name = (await link.textContent())!.trim();
      const heading = page.getByRole('heading', { name, exact: true });
      const gap = (await heading.boundingBox())!.y - (await headerEdge());
      expect(gap, name).toBeGreaterThanOrEqual(16);
      expect(gap, name).toBeLessThanOrEqual(32);
    }

    if (width >= 1024) {
      // The summary box is beside the last section, below the header.
      const box = (await page.locator('main aside > *').boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(await headerEdge());
      expect(box.y + box.height).toBeLessThanOrEqual(height);
    }
  });
}

test('with reduced motion, "On This Page" links jump at once', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(PERMIT);
  await expect(page.locator('html')).toHaveCSS('scroll-behavior', 'auto');
});

test('service lists have a centered banner', async ({ page }) => {
  for (const path of ['/services', '/services/business']) {
    await page.goto(path);
    await expect(page.locator('h1')).toHaveCSS('text-align', 'center');
  }
});

test('requirements come before the steps, with checkboxes to tick', async ({
  page,
}) => {
  await page.goto(PERMIT);
  await expect(page.locator('main section h2')).toHaveText([
    'Who Can Apply',
    'What to Bring',
    'How to Apply',
    'More in Business and Livelihood',
  ]);
  const clearance = page.getByRole('checkbox', { name: /Barangay Clearance/ });
  await clearance.check();
  await expect(clearance).toBeChecked();
});

test('an office with a phone number has a call link', async ({ page }) => {
  await page.goto(
    '/services/disaster-preparedness/request-emergency-response-team-assistance'
  );
  await expect(
    page.getByRole('link', { name: 'Call', exact: true })
  ).toHaveAttribute('href', 'tel:09516161397');
});

test('the Filipino page marks service text as English, and links stay in /fil', async ({
  page,
}) => {
  await page.goto(`/fil${PERMIT}`);
  await expect(page.locator('main div[lang="en"]')).toHaveCount(1);
  await expect(page.locator('main div[lang="en"] h1')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'How to get a sanitary permit' })
  ).toHaveAttribute('href', /^\/fil\/services\/health-services\//);
});

const ELGU = 'https://elgu-allen-northern-samar.e.gov.ph';
const ONLINE = {
  business: [
    'secure-a-business-permit',
    'renew-your-business-permit',
    'amend-business-information-and-change-ownership-or-location',
    'retire-or-close-a-business-operation',
  ],
  'tax-revenue': [
    'pay-your-mayors-business-permit',
    'get-a-community-tax-certificate',
  ],
  'civil-registry': [
    'get-a-certificate-or-transcription-of-birth-death-or-marriage',
  ],
};

for (const [category, slugs] of Object.entries(ONLINE)) {
  test(`online services in ${category} have a label and a button`, async ({
    page,
  }) => {
    await page.goto(`/services/${category}`);
    const labeled = page.locator('main a', { hasText: 'Apply online' });
    const hrefs = await labeled.evaluateAll(links =>
      links.map(link => link.getAttribute('href'))
    );
    expect(hrefs.sort()).toEqual(
      slugs.map(slug => `/services/${category}/${slug}`).sort()
    );
    for (const slug of slugs) {
      await page.goto(`/services/${category}/${slug}`);
      const steps = page.locator('main section', {
        has: page.locator('#apply-online'),
      });
      await expect(steps.locator('h3')).toHaveText([
        'At the Municipal Hall',
        'Online',
      ]);
      await expect(steps.locator('.service-steps')).toHaveCount(2);
      await expect(
        steps.getByRole('link', { name: 'Apply online' })
      ).toHaveAttribute('href', ELGU);
      await expect(steps).toContainText('You need an eLGU account');
      await expect(steps).toContainText('Look for "');
      await expect(page.locator('main aside')).not.toContainText(/online/i);
    }
  });
}

test('the reminder fits the service', async ({ page }) => {
  const steps = page.locator('main section:has(#apply-online)');
  await page.goto('/services/business/renew-your-business-permit');
  await expect(steps).toContainText('Renewal ends on January 20.');
  // This office has no contact yet, so the steps start at the login.
  await expect(steps.locator('.service-steps').last().locator('h4')).toHaveText(
    [
      "Log in to Allen's eLGU site",
      'Choose the service',
      'Send your application',
    ]
  );
  await page.goto(`/services/civil-registry/${ONLINE['civil-registry'][0]}`);
  await expect(steps).toContainText('not the PSA copy');
  await expect(steps).toContainText('Call the office first');
  await expect(
    steps.getByRole('link', { name: '0995-074-0903' })
  ).toHaveAttribute('href', 'tel:09950740903');
});

test('a walk-in service has no online steps', async ({ page }) => {
  await page.goto('/services/business/secure-an-occupational-permit');
  await expect(page.locator('#apply-online, #walk-in')).toHaveCount(0);
});

test('the Filipino page has a Filipino online button', async ({ page }) => {
  await page.goto(`/fil${PERMIT}`);
  const button = page
    .locator('main section:has(#apply-online)')
    .getByRole('link', { name: 'Mag-apply online' });
  await expect(button).toHaveAttribute('href', ELGU);
  await expect(button).toHaveAttribute('lang', 'fil');
});

for (const width of [390, 768, 1280]) {
  test(`service cards have one height at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ['/services/business', '/services/tax-revenue']) {
      await page.goto(path);
      const heights = await page
        .locator('main a:has(h2)')
        .evaluateAll(cards =>
          cards.map(card => Math.round(card.getBoundingClientRect().height))
        );
      expect(heights.length).toBeGreaterThan(1);
      expect(new Set(heights).size, `${path}: ${heights}`).toBe(1);
    }
  });
}

for (const width of [390, 1280]) {
  test(`service cards match in height, and cut text fills them (${width} px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/services/tax-revenue');
    const cards = await page.locator('main a:has(h2)').evaluateAll(links =>
      links.map(link => {
        const text = link.querySelector('h2')!.parentElement!;
        const last = link.querySelector('[data-slot="badge"]') ?? text;
        const { bottom, height } = link.getBoundingClientRect();
        return {
          height,
          cut: text.scrollHeight > text.clientHeight + 2,
          below: bottom - last.getBoundingClientRect().bottom,
        };
      })
    );
    const heights = cards.map(card => card.height);
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(1);
    const below = cards.filter(card => card.cut).map(card => card.below);
    expect(below.length).toBeGreaterThan(1);
    // Less than half a line of difference.
    expect(Math.max(...below) - Math.min(...below)).toBeLessThan(10);
  });
}
