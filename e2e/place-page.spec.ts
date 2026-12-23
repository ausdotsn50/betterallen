import { expect, test } from '@playwright/test';

const RESORT = '/tourism/beaches-resorts/birmingham-hotel';
// Its photo is portrait.
const LOUNGE = '/tourism/beaches-resorts/buenos-diaz';

for (const [device, width, height] of [
  ['phone', 390, 844],
  ['small phone', 320, 640],
  ['tablet', 768, 1024],
  ['laptop', 1024, 768],
  ['desktop', 1440, 900],
] as const) {
  for (const path of [RESORT, LOUNGE]) {
    test(`${path} opens with its photo and details on a ${device}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      const box = async (selector: string) =>
        (await page.locator(selector).first().boundingBox())!;
      const photo = await box('main img');
      const title = await box('h1');
      if (width >= 768) {
        expect(title.x).toBeGreaterThan(photo.x + photo.width);
        // A landscape photo is wider than the column of the details.
        if (path === RESORT) expect(photo.width).toBeGreaterThan(title.width);
        else expect(photo.height).toBeGreaterThan(photo.width);
        await expect(
          page.getByRole('link', { name: 'Open in Maps' })
        ).toBeInViewport({ ratio: 1 });
      } else {
        expect(title.y).toBeGreaterThan(photo.y + photo.height);
        await expect(page.locator('h1')).toBeInViewport({ ratio: 1 });
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
    });
  }
}

test('related Places are nearby, or of the same Category', async ({ page }) => {
  const section = page.locator('section[aria-labelledby="more-places"]');
  for (const [path, title] of [
    [LOUNGE, 'Nearby in Cabacungan'],
    ['/tourism/beaches-resorts/bantayan-resort', 'More in Beaches and Resorts'],
    // The only Place of its Category.
    [
      '/tourism/cultural-heritage/allen-heritage-museum',
      'More Places to Visit',
    ],
  ]) {
    await page.goto(path);
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(title);
    await expect(section.getByRole('heading', { level: 3 })).toHaveCount(3);
  }
});

test('search engines get the Place as structured data', async ({ page }) => {
  await page.goto('/fil/tourism/hotels-lodging/birmingham-hotel');
  const json = await page
    .locator('script[type="application/ld+json"]')
    .textContent();
  const [place, crumbs] = JSON.parse(json!)['@graph'];
  expect(place).toMatchObject({
    '@type': 'LodgingBusiness',
    name: 'Birmingham Allen Resort',
    telephone: '0966 185 3693',
  });
  expect(place.url).toBe(
    await page.locator('link[rel="canonical"]').getAttribute('href')
  );
  expect(crumbs.itemListElement).toHaveLength(4);
});
