import { describe, expect, it } from 'vitest';
import {
  findBudgetViolations,
  scriptSrcsFromHtml,
  summarizePages,
} from '../../scripts/js-budget.mjs';

describe('scriptSrcsFromHtml (T8 JS budget)', () => {
  it('extracts external script srcs and ignores inline scripts', () => {
    const html = [
      '<script type="module" src="/_astro/client.abc.js"></script>',
      '<script>console.log("inline")</script>',
      '<script src="/_astro/search.def.js" async></script>',
      // Astro Islands reference their JS via astro-island attributes,
      // not <script src>, and must count toward the page budget.
      '<astro-island component-url="/_astro/SearchBar.ghi.js" ' +
        'renderer-url="/_astro/client.abc.js"></astro-island>',
    ].join('\n');

    expect(scriptSrcsFromHtml(html)).toEqual([
      '/_astro/client.abc.js',
      '/_astro/search.def.js',
      '/_astro/SearchBar.ghi.js',
      '/_astro/client.abc.js',
    ]);
  });
});

describe('summarizePages', () => {
  it('sums per-page JS and dedupes shared files in the total', () => {
    const summary = summarizePages(
      [
        { path: '/', scripts: ['/_astro/client.js', '/_astro/search.js'] },
        { path: '/tourism/', scripts: [] },
        { path: '/services/', scripts: ['/_astro/client.js'] },
      ],
      new Map([
        ['/_astro/client.js', 1000],
        ['/_astro/search.js', 500],
      ])
    );

    expect(summary.totalBytes).toBe(1500);
    expect(summary.pagesWithJs).toEqual([
      { path: '/', bytes: 1500 },
      { path: '/services/', bytes: 1000 },
    ]);
    expect(summary.zeroJsPages).toBe(1);
  });

  it('includes transitive imports when a dependency map is given', () => {
    // Astro Islands reference component + renderer files directly;
    // those files import shared chunks (react, jsx-runtime) which
    // must count toward the page too.
    const summary = summarizePages(
      [{ path: '/', scripts: ['/_astro/client.js', '/_astro/SearchBar.js'] }],
      new Map([
        ['/_astro/client.js', 1000],
        ['/_astro/SearchBar.js', 100],
        ['/_astro/react.js', 400],
      ]),
      new Map([
        ['/_astro/client.js', ['/_astro/react.js']],
        ['/_astro/SearchBar.js', ['/_astro/react.js']],
      ])
    );

    expect(summary.pagesWithJs).toEqual([{ path: '/', bytes: 1500 }]);
    expect(summary.totalBytes).toBe(1500);
  });

  it('counts a missing file as 0 but reports it', () => {
    const summary = summarizePages(
      [{ path: '/', scripts: ['/_astro/gone.js'] }],
      new Map()
    );
    expect(summary.missing).toEqual(['/_astro/gone.js']);
  });
});

describe('findBudgetViolations', () => {
  it('flags pages over the per-page budget and totals over budget', () => {
    const summary = summarizePages(
      [
        { path: '/', scripts: ['/_astro/big.js'] },
        { path: '/t/', scripts: [] },
      ],
      new Map([['/_astro/big.js', 2048]])
    );

    expect(
      findBudgetViolations(summary, {
        maxPageBytes: 1024,
        maxTotalBytes: 4096,
      })
    ).toEqual([expect.stringContaining('/ (2048')]);
    expect(
      findBudgetViolations(summary, {
        maxPageBytes: 4096,
        maxTotalBytes: 1024,
      })
    ).toEqual([expect.stringContaining('total')]);
    expect(
      findBudgetViolations(summary, {
        maxPageBytes: 4096,
        maxTotalBytes: 4096,
      })
    ).toEqual([]);
  });
});
