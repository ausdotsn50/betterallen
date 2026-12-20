import { expect, test } from '@playwright/test';

test('design-system page ships Card/Banner/button/carousel in raw HTML', async ({
  request,
}) => {
  const response = await request.get('/design-system');
  expect(response.status()).toBe(200);

  const html = await response.text();
  // Static (server-rendered) kapwa Card + Banner + Button in both themes.
  expect(html).toContain('Design system check');
  expect(html).toContain('Card heading');
  expect(html).toContain('Static banner');
  expect(html).toContain('Primary button');
  expect(html).toContain('Carousel slide one');
  expect(html).toContain('data-theme="light"');
  expect(html).toContain('data-theme="dark"');
});

test('Allen primary token drives kapwa Button and shadcn --primary', async ({
  page,
}) => {
  await page.goto('/design-system');

  // kapwa Button primary renders bg-primary-500, mapped to Allen #0a75b8.
  const primaryButton = page
    .getByTestId('theme-light')
    .getByRole('button', { name: 'Primary button' });
  await expect(primaryButton).toHaveCSS(
    'background-color',
    'rgb(10, 117, 184)'
  );

  // The shared --primary token (shadcn semantic) is the same Allen blue
  // in light and the lighter primary-300 in the dark theme section.
  await expect(page.getByTestId('swatch-primary-light')).toHaveCSS(
    'background-color',
    'rgb(10, 117, 184)'
  );
  await expect(page.getByTestId('swatch-primary-dark')).toHaveCSS(
    'background-color',
    'rgb(54, 168, 224)'
  );
});

test('dismissible Banner island hides the banner on dismiss', async ({
  page,
}) => {
  await page.goto('/design-system');

  const banner = page.getByTestId('dismissible-banner-light');
  await expect(banner).toBeVisible();
  // The Island hydrates with client:idle. Astro removes `ssr` then;
  // a click before that does nothing.
  await expect(
    page.locator('astro-island[ssr]').filter({ has: banner })
  ).toHaveCount(0);
  await banner.getByRole('button', { name: 'Dismiss banner' }).click();
  await expect(banner).toBeHidden();
});

test('carousel island moves to the next slide', async ({ page }) => {
  await page.goto('/design-system');

  const carousel = page.getByTestId('carousel-light');
  const secondSlide = carousel.getByText('Carousel slide two');
  const nextButton = carousel.getByRole('button', { name: 'Next slide' });
  await expect(nextButton).toBeVisible();

  const viewport = carousel.locator('[data-slot="carousel"]');
  const carouselBox = await viewport.boundingBox();
  const before = await secondSlide.boundingBox();
  expect(carouselBox).not.toBeNull();
  expect(before).not.toBeNull();
  // Slide two starts outside (to the right of) the carousel viewport.
  expect(before!.x).toBeGreaterThanOrEqual(carouselBox!.x + carouselBox!.width);

  await carousel.scrollIntoViewIfNeeded();

  // T8: the carousel hydrates with client:visible and its Next button
  // is disabled until Embla initializes, so scroll it into view first
  // (a click alone never scrolls here). Then re-click until the move
  // is observed; each iteration measures after its click, so it
  // cannot overshoot.
  await expect
    .poll(
      async () => {
        await nextButton.click({ timeout: 5_000 }).catch(() => {});
        await page.waitForTimeout(600);
        const after = await secondSlide.boundingBox();
        return (
          after !== null &&
          after.x < carouselBox!.x + carouselBox!.width &&
          after.x >= carouselBox!.x
        );
      },
      { timeout: 20_000 }
    )
    .toBe(true);
});
