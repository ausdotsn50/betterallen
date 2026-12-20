import { expect, test } from '@playwright/test';

/**
 * Breadcrumb text must be readable (WCAG AA, 4.5:1) on each kind of
 * page. `sitemap.spec.ts` proves that every page has breadcrumbs, and
 * `src/lib/breadcrumbs.test.ts` covers their names and links.
 */
const PAGES = [
  '/services',
  '/services/business',
  '/services/business/secure-a-business-permit',
  '/tourism',
  '/tourism/beaches-resorts',
  '/tourism/beaches-resorts/caba-beach',
  '/government/hotlines',
  '/government/elected-officials/committees',
  '/about/allen',
  '/contact',
  '/fil/contact',
];

for (const path of PAGES) {
  test(`breadcrumbs are readable on ${path}`, async ({ page }) => {
    await page.goto(path);
    const breadcrumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(breadcrumbs).toBeVisible();

    const texts = await breadcrumbs.evaluate(nav => {
      type Rgba = [number, number, number, number];
      const context = document
        .createElement('canvas')
        .getContext('2d', { willReadFrequently: true })!;
      const parse = (color: string): Rgba => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
      };
      const over = (top: Rgba, under: Rgba): Rgba => {
        const mix = (i: number) => top[i] * top[3] + under[i] * (1 - top[3]);
        return [mix(0), mix(1), mix(2), 1];
      };
      const luminance = (color: Rgba) => {
        const [r, g, b] = color.slice(0, 3).map(value => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const contrast = (a: Rgba, b: Rgba) => {
        const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
        return (high + 0.05) / (low + 0.05);
      };

      /** Each color behind the breadcrumbs: gradients have several. */
      const backgrounds = (): Rgba[] => {
        const hero = nav.closest('[aria-label="Tourism hero"]');
        if (hero) {
          // The worst photo is a white one, below the dark overlay.
          const overlay = hero.querySelector(':scope > [aria-hidden]')!;
          const color = parse(getComputedStyle(overlay).backgroundColor);
          return [over(color, [255, 255, 255, 1])];
        }
        for (let el: Element | null = nav; el; el = el.parentElement) {
          const { backgroundColor, backgroundImage } = getComputedStyle(el);
          const stops = backgroundImage.match(/(?:rgba?|okl\w+)\([^)]*\)/g);
          if (stops) return stops.map(parse);
          const color = parse(backgroundColor);
          if (color[3] === 1) return [color];
        }
        return [[255, 255, 255, 1]];
      };

      const behind = backgrounds();
      return [...nav.querySelectorAll('a, span')].map(el => {
        const color = parse(getComputedStyle(el).color);
        return {
          text: el.textContent!.trim(),
          contrast: Math.min(
            ...behind.map(bg => contrast(over(color, bg), bg))
          ),
        };
      });
    });

    expect(texts.length).toBeGreaterThan(1);
    for (const { text, contrast } of texts) {
      expect(contrast, text).toBeGreaterThanOrEqual(4.5);
    }
  });
}
