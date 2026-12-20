import { expect, test, type Page, type Route } from '@playwright/test';

/**
 * Header widgets + navigation acceptance, against the built site:
 * the live Manila clock, Open-Meteo temperature, and forex line
 * restored from the pre-Astro Navbar (vanilla script, idle-deferred
 * fetches, localStorage cache with offline fallback); the mobile
 * menu as a modal <dialog> drawer; and desktop dropdowns that open
 * on hover (with a bridge into the panel) while click/keyboard
 * behaviour stays intact.
 */

async function mockWeatherAndForex(page: Page): Promise<void> {
  await page.route('https://api.open-meteo.com/**', (route: Route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ current: { temperature_2m: 31.4 } }),
    })
  );
  await page.route('https://api.exchangerate-api.com/**', (route: Route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ rates: { PHP: 56.12 } }),
    })
  );
}

test('header shows a live Asia/Manila clock, mocked weather, and forex', async ({
  page,
}) => {
  await mockWeatherAndForex(page);
  await page.goto('/');

  // The clock ticks immediately (no network needed), formatted for
  // Asia/Manila with the pre-Astro "PHT" suffix.
  const clock = page.locator('[data-header-clock]');
  await expect
    .poll(() => clock.textContent())
    .toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4} · \d{1,2}:\d{2}:\d{2} [AP]M PHT$/);
  const firstTick = await clock.textContent();
  await expect
    .poll(async () => (await clock.textContent()) !== firstTick, {
      timeout: 5_000,
    })
    .toBe(true);

  // Weather and forex arrive after the idle-deferred fetch.
  await expect
    .poll(() => page.locator('[data-header-temp]').textContent())
    .toBe('31');
  await expect
    .poll(() => page.locator('[data-header-forex]').textContent())
    .toContain('$1 USD = ₱56.12');

  // Successful feeds are cached under the pre-Astro keys.
  const cached = await page.evaluate(() => ({
    temp: localStorage.getItem('weather_temp'),
    rates: localStorage.getItem('exchange_rates'),
  }));
  expect(cached.temp).toBe('31');
  expect(JSON.parse(cached.rates ?? '{}')).toMatchObject({ USD: 56.12 });
});

test('header widgets fall back to cached values when the feeds are unreachable', async ({
  page,
}) => {
  await page.route('https://api.open-meteo.com/**', (route: Route) =>
    route.abort()
  );
  await page.route('https://api.exchangerate-api.com/**', (route: Route) =>
    route.abort()
  );
  // Seed stale caches (last-fetch 0 forces a refresh attempt, which
  // fails offline, so the cached values must be kept).
  await page.addInitScript(() => {
    localStorage.setItem('weather_temp', '26');
    localStorage.setItem('weather_last_fetch', '0');
    localStorage.setItem('exchange_rates', JSON.stringify({ USD: 55.5 }));
    localStorage.setItem('exchange_last_fetch', '0');
  });

  await page.goto('/');
  // Immediate renders come from the cache…
  await expect(page.locator('[data-header-temp]')).toHaveText('26');
  await expect(page.locator('[data-header-forex]')).toHaveText(
    '$1 USD = ₱55.50'
  );
  // …and stay there after the failed idle fetch settles.
  await page.waitForTimeout(2_000);
  await expect(page.locator('[data-header-temp]')).toHaveText('26');
});

test.describe('mobile navigation dialog', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('opens as a modal drawer, collapses sections, and closes on Escape', async ({
    page,
  }) => {
    await page.goto('/');
    const openButton = page.locator('[data-mobile-nav-open]');
    const dialog = page.locator('#site-mobile-menu');

    // No horizontal overflow at 375px, closed or open.
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      )
      .toBe(true);

    await openButton.click();
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => dialog.evaluate((el: HTMLDialogElement) => el.open))
      .toBe(true);
    await expect(openButton).toHaveAttribute('aria-expanded', 'true');
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth
        )
      )
      .toBe(true);
    // The drawer's close button takes focus when it opens.
    await expect(
      page.getByRole('button', { name: 'Close menu' })
    ).toBeFocused();

    // Collapsible sections: opening Tourism closes Services
    // (exclusive details group) and reveals tourism categories.
    await dialog.getByText('Services', { exact: true }).click();
    await expect(
      dialog.getByRole('link', { name: 'Business and Livelihood' })
    ).toBeVisible();
    await dialog.getByText('Tourism', { exact: true }).click();
    await expect(
      dialog.getByRole('link', { name: 'Beaches and Resorts' })
    ).toBeVisible();
    await expect(
      dialog.getByRole('link', { name: 'Business and Livelihood' })
    ).toBeHidden();

    // Government section + in-drawer language switcher.
    await dialog.getByText('Government', { exact: true }).click();
    await expect(
      dialog.getByRole('link', { name: 'Elected Officials' })
    ).toBeVisible();
    await expect(
      page.locator(
        '[data-testid="language-switcher-mobile"] a[data-locale="fil"]'
      )
    ).toHaveAttribute('href', '/fil/');

    // Escape closes the modal and focus returns to the trigger.
    await page.keyboard.press('Escape');
    await expect
      .poll(() => dialog.evaluate((el: HTMLDialogElement) => el.open))
      .toBe(false);
    await expect(openButton).toHaveAttribute('aria-expanded', 'false');
    await expect(openButton).toBeFocused();
  });

  test('closes via the close button and via light dismiss on the backdrop', async ({
    page,
  }) => {
    await page.goto('/');
    const dialog = page.locator('#site-mobile-menu');
    const openButton = page.locator('[data-mobile-nav-open]');

    await openButton.click();
    await page.getByRole('button', { name: 'Close menu' }).click();
    await expect
      .poll(() => dialog.evaluate((el: HTMLDialogElement) => el.open))
      .toBe(false);

    // Light dismiss: tap the dimmed backdrop left of the drawer.
    await openButton.click();
    await expect
      .poll(() => dialog.evaluate((el: HTMLDialogElement) => el.open))
      .toBe(true);
    await page.mouse.click(8, 400);
    await expect
      .poll(() => dialog.evaluate((el: HTMLDialogElement) => el.open))
      .toBe(false);
    await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('desktop dropdown menus', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('hovering a trigger reveals its menu, and the panel keeps it open', async ({
    page,
  }) => {
    await page.goto('/');
    const services = page.locator('details[data-desktop-dropdown="services"]');
    const trigger = page.getByTestId('desktop-dropdown-trigger-services');
    const panelLink = services.getByRole('link', {
      name: 'Business and Livelihood',
    });
    await expect(panelLink).toBeHidden();

    // Hover opens smoothly; moving into the panel (across the
    // padded bridge gap) keeps it open.
    await trigger.hover();
    await expect(panelLink).toBeVisible();
    await panelLink.hover();
    await expect(panelLink).toBeVisible();

    // Moving the pointer away closes it (after the hover delay).
    await page.mouse.move(640, 700);
    await expect(panelLink).toBeHidden({ timeout: 5_000 });
  });

  test('hovering Tourism and Government reveals their category links', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByTestId('desktop-dropdown-trigger-tourism').hover();
    await expect(
      page
        .locator('details[data-desktop-dropdown="tourism"]')
        .getByRole('link', { name: 'Beaches and Resorts' })
    ).toBeVisible();

    await page.getByTestId('desktop-dropdown-trigger-government').hover();
    await expect(
      page
        .locator('details[data-desktop-dropdown="government"]')
        .getByRole('link', { name: 'Elected Officials' })
    ).toBeVisible();
    // Opening one dropdown closes the hovered-preview of the other.
    await expect(
      page
        .locator('details[data-desktop-dropdown="tourism"]')
        .getByRole('link', { name: 'Beaches and Resorts' })
    ).toBeHidden();
  });

  test('click pins a hovered dropdown open; Escape closes and refocuses', async ({
    page,
  }) => {
    await page.goto('/');
    const trigger = page.getByTestId('desktop-dropdown-trigger-services');
    const panelLink = page
      .locator('details[data-desktop-dropdown="services"]')
      .getByRole('link', { name: 'All Services' });

    await trigger.hover();
    await expect(panelLink).toBeVisible();
    // Click while hover-previewed pins it open instead of closing.
    await trigger.click();
    await page.mouse.move(640, 700);
    await page.waitForTimeout(400);
    await expect(panelLink).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panelLink).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test('keyboard: Enter opens a dropdown, Tab reaches its links, Escape closes', async ({
    page,
  }) => {
    await page.goto('/');
    const trigger = page.getByTestId('desktop-dropdown-trigger-services');
    const panelLink = page
      .locator('details[data-desktop-dropdown="services"]')
      .getByRole('link', { name: 'All Services' });

    await trigger.focus();
    await expect(panelLink).toBeHidden();
    await page.keyboard.press('Enter');
    await expect(panelLink).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(panelLink).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panelLink).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
