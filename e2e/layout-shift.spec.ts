import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';

/**
 * On a slow connection the browser paints the home page before all of
 * its HTML arrives (#40). This proxy of the built site sends each page
 * in small pieces, so that every part of the hero gets painted alone.
 */
const PIECE_BYTES = 4 * 1024;
const PIECE_DELAY_MS = 60;

let proxy: Server;
let origin: string;

test.beforeAll(async ({ baseURL }) => {
  proxy = createServer(async (request, response) => {
    try {
      const upstream = await fetch(new URL(request.url!, baseURL));
      const body = Buffer.from(await upstream.arrayBuffer());
      const type = upstream.headers.get('content-type') ?? '';
      response.writeHead(upstream.status, { 'content-type': type });
      if (type.startsWith('text/html')) {
        for (let at = 0; at < body.length; at += PIECE_BYTES) {
          response.write(body.subarray(at, at + PIECE_BYTES));
          await new Promise(resolve => setTimeout(resolve, PIECE_DELAY_MS));
        }
        response.end();
      } else {
        response.end(body);
      }
    } catch (error) {
      response.destroy(error as Error);
    }
  });
  await new Promise<void>(resolve => proxy.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
});

test.afterAll(() => {
  proxy.closeAllConnections();
  proxy.close();
});

for (const [width, height] of [
  [360, 640],
  [412, 823],
  [1350, 940],
]) {
  for (const path of ['/', '/fil']) {
    test(`slow HTML does not shift the layout of ${path} (${width}x${height})`, async ({
      page,
    }) => {
      await page.route(/open-meteo|exchangerate-api/, route => route.abort());
      await page.setViewportSize({ width, height });
      await page.addInitScript(() => {
        const shifts: number[] = [];
        Object.assign(window, { shifts });
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            shifts.push((entry as PerformanceEntry & { value: number }).value);
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await page.goto(`${origin}${path}`, { waitUntil: 'load' });
      await page.waitForTimeout(500);

      // The test proves nothing if the first paint waits for all the HTML.
      const [paint, htmlEnd] = await page.evaluate(() => [
        performance.getEntriesByName('first-contentful-paint')[0].startTime,
        (
          performance.getEntriesByType(
            'navigation'
          )[0] as PerformanceNavigationTiming
        ).responseEnd,
      ]);
      expect(paint).toBeLessThan(htmlEnd / 2);

      // The sum of all shifts is never less than the reported score.
      const shift = await page.evaluate(() =>
        (window as unknown as { shifts: number[] }).shifts.reduce(
          (sum, value) => sum + value,
          0
        )
      );
      expect(shift).toBeLessThanOrEqual(0.1);
    });
  }
}
