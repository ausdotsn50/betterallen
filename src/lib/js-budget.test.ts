import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BUDGETS,
  findBudgetViolations,
  inlineScriptBytes,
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

describe('inlineScriptBytes', () => {
  it('counts inline scripts that run, not files or JSON data', () => {
    const html = [
      '<script type="module">let a=1</script>',
      '<script>b()</script>',
      '<script type="module" src="/_astro/x.js"></script>',
      '<script type="application/json">[1,2,3]</script>',
      '<script type="application/ld+json">{}</script>',
    ].join('\n');
    expect(inlineScriptBytes(html)).toBe('let a=1b()'.length);
  });

  it('adds to the bytes of its page', () => {
    const summary = summarizePages(
      [{ path: '/', scripts: ['/a.js'], inlineBytes: 5 }],
      new Map([['/a.js', 10]])
    );
    expect(summary.pagesWithJs).toEqual([{ path: '/', bytes: 15 }]);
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

describe('DEFAULT_BUDGETS (ADR-0008)', () => {
  it('has room for React on the design-system page only', () => {
    const pages = ['/index.html', '/design-system/index.html'].map(path => ({
      path,
      scripts: ['/react.js'],
    }));
    const summary = summarizePages(pages, new Map([['/react.js', 220_000]]));
    expect(findBudgetViolations(summary, DEFAULT_BUDGETS)).toEqual([
      expect.stringContaining('/index.html (220000 B)'),
    ]);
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
