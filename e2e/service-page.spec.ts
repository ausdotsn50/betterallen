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

test('the report links send the address of the page', async ({ page }) => {
  for (const path of [PERMIT, `/fil${PERMIT}`]) {
    await page.goto(path);
    const href = async (name: string) =>
      new URL((await page.getByRole('link', { name }).getAttribute('href'))!);
    const form = await href('Report a problem with this page');
    expect(form.hostname).toBe('docs.google.com');
    expect(form.searchParams.get('entry.598639187')).toBe(
      `https://betterallen.org${path}`
    );
    const issue = await href('Report on GitHub');
    expect(issue.searchParams.get('page')).toBe(
      `https://betterallen.org${path}`
    );
  }
});
