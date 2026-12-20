#!/usr/bin/env node
/**
 * Old-vs-new URL parity report for the Astro cutover (T9, #35).
 *
 * Old URLs: regenerated from the `pre-astro` tag's own sitemap
 * generator (`scripts/generate-sitemap.js` at that tag), run against
 * that tag's `src/data/*.yaml` registries and per-category
 * `index.yaml` files, extracted with `git show` into a temp dir. Nothing is
 * hand-copied.
 *
 * New URLs: read from the built site's `dist/sitemap-*.xml`
 * (`@astrojs/sitemap`), so run `npm run build` first. Each new URL
 * is also checked against the built output tree
 * (`dist/<path>/index.html` exists) — the HTTP-level version of
 * this check is `e2e/sitemap.spec.ts`.
 *
 * Usage: npm run build && node scripts/url-parity.mjs
 * Output: docs/url-parity-report.md (attach to the cutover PR).
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_REDIRECTS, ROUTE_REDIRECTS } from '../src/lib/redirects.ts';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const TAG = 'pre-astro';
const SITE = 'https://betterallen.org';

function gitShow(path) {
  return execFileSync('git', ['show', `${TAG}:${path}`], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function generateOldUrls() {
  const tmp = mkdtempSync(join(tmpdir(), 'url-parity-'));
  try {
    const put = (path, content) => {
      const target = join(tmp, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, content);
    };
    // The old generator imports `js-yaml`; resolve it from this
    // repo's installed dependencies without leaving the temp dir.
    symlinkSync(join(repoRoot, 'node_modules'), join(tmp, 'node_modules'));
    // js-yaml 5 has no default export, which the old generator imports.
    put(
      'scripts/generate-sitemap.js',
      gitShow('scripts/generate-sitemap.js').replace(
        "import yaml from 'js-yaml'",
        "import * as yaml from 'js-yaml'"
      )
    );
    for (const section of ['services', 'government', 'tourism']) {
      put(`src/data/${section}.yaml`, gitShow(`src/data/${section}.yaml`));
    }
    const tree = execFileSync(
      'git',
      ['ls-tree', '-r', '--name-only', TAG, 'content'],
      { cwd: repoRoot, encoding: 'utf8' }
    );
    for (const path of tree.split('\n').filter(p => p.endsWith('index.yaml'))) {
      put(path, gitShow(path));
    }
    mkdirSync(join(tmp, 'public'), { recursive: true });
    execFileSync('node', ['scripts/generate-sitemap.js'], {
      cwd: tmp,
      stdio: 'pipe',
    });
    const xml = readFileSync(join(tmp, 'public/sitemap.xml'), 'utf8');
    return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m =>
      m[1].replace(SITE, '')
    );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function readNewUrls() {
  const dist = join(repoRoot, 'dist');
  if (!existsSync(join(dist, 'sitemap-index.xml'))) {
    console.error(
      'dist/sitemap-index.xml not found — run `npm run build` first.'
    );
    process.exit(1);
  }
  const urls = [];
  for (const name of readdirSync(dist)) {
    if (!/^sitemap-\d+\.xml$/.test(name)) continue;
    const xml = readFileSync(join(dist, name), 'utf8');
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      urls.push(m[1].replace(SITE, ''));
    }
  }
  return urls.sort();
}

const bare = p => (p === '/' ? p : p.replace(/\/$/, ''));

function distHasPage(path) {
  const p = bare(path);
  if (p === '/') return existsSync(join(repoRoot, 'dist/index.html'));
  return existsSync(join(repoRoot, 'dist', p, 'index.html'));
}

// Redirect sources carried over from the old layout routes
// (Astro `redirects` config), and draft Categories unpublished
// under ADR-0005. Kept/dropped/redirected classification below is
// derived from these two sets plus set difference.
const REDIRECTS = new Map(ROUTE_REDIRECTS.map(r => [r.from, r.to]));
const DRAFTS = new Set([
  '/services/environment',
  '/services/housing-land-use',
  '/tourism/activities-recreation',
]);

const oldUrls = [...new Set(generateOldUrls().map(bare))].sort();
const newUrlsAll = readNewUrls();
const isFil = p => bare(p) === '/fil' || bare(p).startsWith('/fil/');
const newEn = newUrlsAll.filter(p => !isFil(p)).map(bare);
const newFil = newUrlsAll.filter(isFil).map(bare);
const newEnSet = new Set(newEn);

const kept = oldUrls.filter(p => newEnSet.has(p));
const redirected = oldUrls.filter(p => REDIRECTS.has(p));
const droppedDrafts = oldUrls.filter(p => DRAFTS.has(p));
const missing = oldUrls.filter(
  p => !newEnSet.has(p) && !REDIRECTS.has(p) && !DRAFTS.has(p)
);
const added = newEn.filter(p => !oldUrls.includes(p));
const unrendered = newUrlsAll.filter(p => !distHasPage(p));

const lines = [];
lines.push('# URL parity report — pre-astro vs Astro build');
lines.push('');
lines.push(
  'Generated by `scripts/url-parity.mjs` for the T9 (#35) cutover ' +
    '(spec #26). Old URLs are regenerated from the `pre-astro` ' +
    "tag's own `scripts/generate-sitemap.js`; new URLs come from " +
    'the built `dist/sitemap-*.xml`. HTTP-level proof that every ' +
    'new sitemap URL returns 200 with canonical/OG/`lang` is ' +
    '`e2e/sitemap.spec.ts` (Playwright, against the built site).'
);
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push('- Old (`pre-astro`) sitemap URLs: **' + oldUrls.length + '**');
lines.push(`- New sitemap URLs (en): **${newEn.length}**`);
lines.push(`- New sitemap URLs (fil twins): **${newFil.length}**`);
lines.push(`- New sitemap URLs (total): **${newUrlsAll.length}**`);
lines.push(`- Kept unchanged (en): **${kept.length}**`);
lines.push(`- Redirected: **${redirected.length}**`);
lines.push(`- Dropped as unpublished drafts: **${droppedDrafts.length}**`);
lines.push(`- Added (en): **${added.length}**`);
lines.push(`- Old URLs with no accounted disposition: **${missing.length}**`);
lines.push(
  `- New sitemap URLs missing a built page in \`dist/\`: **${unrendered.length}**`
);
lines.push('');
lines.push('## Redirects (preserved targets)');
lines.push('');
for (const [from, to] of REDIRECTS) {
  lines.push(`- \`${from}\` → \`${to}\` (301)`);
}
for (const [from, to] of Object.entries(ALL_REDIRECTS)) {
  if (!from.startsWith('/fil/')) continue;
  lines.push(`- \`${from}\` → \`${to}\` (301)`);
}
lines.push('');
lines.push(
  'The build writes these rules to `dist/_redirects` from ' +
    '`src/lib/redirects.ts`. The old `/sitemap.xml` also redirects ' +
    'to `/sitemap-index.xml` (301).'
);
lines.push('');
lines.push('## Dropped — unpublished draft Categories (ADR-0005)');
lines.push('');
lines.push(
  'Empty Categories have no route and no sitemap entry; they were ' +
    'listed in the old sitemap but rendered nothing useful.'
);
lines.push('');
for (const p of droppedDrafts) lines.push(`- \`${p}\``);
lines.push('');
lines.push('## Added');
lines.push('');
lines.push(
  '- `/government/hotlines` — the hotlines Government Listing is ' +
    'now a standalone page (its entries were already published on ' +
    '`/contact` and in the header ticker). Its `/fil/` twin is ' +
    'included in the fil count above.'
);
lines.push(
  '- All Place detail pages (`/tourism/{category}/{place}`) — ' +
    'they were in the old sitemap but dead 404s under the SPA ' +
    'catch-all; they are real rendered pages now, in en and fil.'
);
lines.push(
  '- `/fil/…` twins of every published page (153 URLs) — new in ' +
    'the Astro build (T7, #33); the SPA served one URL per page.'
);
lines.push('');
lines.push('## Excluded from the new sitemap');
lines.push('');
lines.push(
  '- `/design-system` — internal component check page; still ' +
    'built and reachable, deliberately absent from the sitemap ' +
    '(`src/lib/sitemap.ts`).'
);
lines.push('- `/404` — the not-found page.');
lines.push('');
lines.push('## Kept URLs (en)');
lines.push('');
lines.push(
  `${kept.length} URLs resolve at the same path as \`pre-astro\` ` +
    '(plus their `/fil/` twins in the new sitemap):'
);
lines.push('');
for (const p of kept) lines.push(`- \`${p}\``);
lines.push('');
lines.push('## Method & verification');
lines.push('');
lines.push(
  '1. `npm run build` — `@astrojs/sitemap` writes ' +
    '`dist/sitemap-index.xml` + `dist/sitemap-0.xml`, filtered by ' +
    '`src/lib/sitemap.ts`.'
);
lines.push(
  '2. `node scripts/url-parity.mjs` — regenerates the old list ' +
    'from `pre-astro`, diffs it against the new sitemap, checks ' +
    `each new URL has a built page under \`dist/\`, and rewrites ` +
    'this report.'
);
lines.push(
  '3. `npx playwright test e2e/sitemap.spec.ts` — every new ' +
    'sitemap URL returns HTTP 200 with matching canonical, OG ' +
    'tags, and `<html lang>` over the built site.'
);
lines.push(
  '4. Rollback: redeploy the `pre-astro` tag build (ADR-0006); ' +
    'no URL in the old sitemap depends on server state.'
);
lines.push('');

const out = join(repoRoot, 'docs/url-parity-report.md');
writeFileSync(out, lines.join('\n'));

console.log(
  `old=${oldUrls.length} new(en)=${newEn.length} new(fil)=${newFil.length} ` +
    `kept=${kept.length} redirects=${redirected.length} drafts=${droppedDrafts.length} ` +
    `added=${added.length} missing=${missing.length} unrendered=${unrendered.length}`
);
if (missing.length > 0) {
  console.error('Unaccounted old URLs:', missing.join(', '));
  process.exit(1);
}
if (unrendered.length > 0) {
  console.error('New URLs without a built page:', unrendered.join(', '));
  process.exit(1);
}
console.log(`Wrote ${out}`);
