/**
 * Built-site JavaScript budget reporter (T8, #34).
 *
 * Walks `dist/`, sums the JS files that each built HTML page
 * references plus its inline scripts (Astro inlines small ones),
 * prints a table for CI output, and exits non-zero when a budget is
 * exceeded. Content pages ship small vanilla scripts only; React is
 * on the design-system check page (ADR-0008).
 *
 * Usage: node scripts/js-budget.mjs [dist-dir]
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Raw-byte budgets. The per-page cap has no room for React (over
 * 200 KiB); only the design-system check page can load it. */
export const DEFAULT_BUDGETS = {
  maxPageBytes: 30 * 1024,
  pageOverrides: { '/design-system/index.html': 350 * 1024 },
  maxTotalBytes: 1024 * 1024,
};

export function scriptSrcsFromHtml(html) {
  const srcs = [];
  const tagPattern = /<script\b[^>]*>/gi;
  let match;
  while ((match = tagPattern.exec(html)) !== null) {
    const src = match[0].match(/\bsrc\s*=\s*"([^"]+)"/i);
    if (src) srcs.push(src[1]);
  }
  // Astro Islands load their component + the React renderer via
  // astro-island attributes rather than <script src>.
  const islandPattern = /<astro-island\b[^>]*>/gi;
  while ((match = islandPattern.exec(html)) !== null) {
    for (const attr of ['component-url', 'renderer-url']) {
      const url = match[0].match(
        new RegExp(`\\b${attr}\\s*=\\s*"([^"]+)"`, 'i')
      );
      if (url) srcs.push(url[1]);
    }
  }
  return srcs;
}

/** Bytes of the inline scripts that run, so not JSON data blocks. */
export function inlineScriptBytes(html) {
  let bytes = 0;
  for (const [, attrs, body] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi
  )) {
    const type = attrs.match(/\btype\s*=\s*"([^"]*)"/i)?.[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    if (!['', 'module', 'text/javascript'].includes(type)) continue;
    bytes += Buffer.byteLength(body);
  }
  return bytes;
}

export function summarizePages(pages, fileSizes, dependencies = new Map()) {
  const referenced = new Set();
  const missing = new Set();
  const pagesWithJs = [];
  let zeroJsPages = 0;

  const expand = src => {
    const queue = [src];
    const seen = new Set();
    while (queue.length > 0) {
      const current = queue.pop();
      if (seen.has(current)) continue;
      seen.add(current);
      for (const dep of dependencies.get(current) ?? []) queue.push(dep);
    }
    return seen;
  };

  for (const page of pages) {
    let bytes = page.inlineBytes ?? 0;
    const pageFiles = new Set();
    for (const src of page.scripts) {
      for (const file of expand(src)) pageFiles.add(file);
    }
    for (const src of pageFiles) {
      referenced.add(src);
      const size = fileSizes.get(src);
      if (size === undefined) {
        missing.add(src);
      } else {
        bytes += size;
      }
    }
    if (bytes > 0) {
      pagesWithJs.push({ path: page.path, bytes });
    } else {
      zeroJsPages += 1;
    }
  }

  let totalBytes = 0;
  for (const src of referenced) totalBytes += fileSizes.get(src) ?? 0;

  pagesWithJs.sort((a, b) => b.bytes - a.bytes);
  return {
    totalBytes,
    pagesWithJs,
    zeroJsPages,
    pageCount: pages.length,
    missing: [...missing].sort(),
  };
}

/**
 * Static imports of one built JS file, resolved to dist routes.
 * Bundler output imports siblings relatively (`./react.hash.js`).
 */
export function jsDependenciesFromSource(source, fromRoute) {
  const deps = [];
  const pattern = /(?:from\s*|import\s+)["'](\.[^"']+)["']/g;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    const dir = fromRoute.slice(0, fromRoute.lastIndexOf('/') + 1);
    const parts = [];
    for (const segment of `${dir}${match[1]}`.split('/')) {
      if (segment === '..') parts.pop();
      else if (segment !== '.' && segment !== '') parts.push(segment);
    }
    deps.push(`/${parts.join('/')}`);
  }
  return deps;
}

export function findBudgetViolations(summary, budgets) {
  const violations = [];
  for (const page of summary.pagesWithJs) {
    const limit = budgets.pageOverrides?.[page.path] ?? budgets.maxPageBytes;
    if (page.bytes > limit) {
      violations.push(
        `${page.path} (${page.bytes} B) exceeds per-page JS budget ` +
          `${limit} B`
      );
    }
  }
  if (summary.totalBytes > budgets.maxTotalBytes) {
    violations.push(
      `total JS (${summary.totalBytes} B) exceeds total JS budget ` +
        `${budgets.maxTotalBytes} B`
    );
  }
  for (const src of summary.missing) {
    violations.push(`referenced script missing from build: ${src}`);
  }
  return violations;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

async function walk(dir, suffix) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full, suffix)));
    else if (entry.name.endsWith(suffix)) files.push(full);
  }
  return files;
}

async function main() {
  const distDir = path.resolve(
    process.argv[2] ??
      path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')
  );

  const htmlFiles = (await walk(distDir, '.html')).sort();
  const pages = [];
  for (const file of htmlFiles) {
    const html = await readFile(file, 'utf8');
    const route = `/${path.relative(distDir, file)}`;
    pages.push({
      path: route,
      scripts: scriptSrcsFromHtml(html),
      inlineBytes: inlineScriptBytes(html),
    });
  }

  const jsFiles = (await walk(distDir, '.js')).sort();
  const fileSizes = new Map();
  const dependencies = new Map();
  let gzipTotal = 0;
  const fileRows = [];
  for (const file of jsFiles) {
    const body = await readFile(file);
    const route = `/${path.relative(distDir, file)}`;
    fileSizes.set(route, body.length);
    dependencies.set(
      route,
      jsDependenciesFromSource(body.toString('utf8'), route)
    );
    const gz = gzipSync(body).length;
    gzipTotal += gz;
    fileRows.push({ path: route, bytes: body.length, gzipBytes: gz });
  }

  const summary = summarizePages(pages, fileSizes, dependencies);

  console.log('JS budget — built pages (dist/)');
  console.log(`  pages scanned:  ${summary.pageCount}`);
  console.log(`  zero-JS pages:  ${summary.zeroJsPages}`);
  console.log(`  total JS (raw): ${formatBytes(summary.totalBytes)}`);
  console.log(`  total JS (gzip, all files): ${formatBytes(gzipTotal)}`);
  console.log('');
  console.log('JS files:');
  if (fileRows.length === 0) console.log('  (none)');
  for (const row of fileRows.sort((a, b) => b.bytes - a.bytes)) {
    console.log(
      `  ${formatBytes(row.bytes).padStart(9)}  ` +
        `${formatBytes(row.gzipBytes).padStart(9)} gzip  ${row.path}`
    );
  }
  console.log('');
  console.log('Pages shipping JS (raw bytes, files and inline):');
  if (summary.pagesWithJs.length === 0) console.log('  (none)');
  for (const page of summary.pagesWithJs) {
    console.log(`  ${formatBytes(page.bytes).padStart(9)}  ${page.path}`);
  }

  const violations = findBudgetViolations(summary, DEFAULT_BUDGETS);
  console.log('');
  console.log(
    `Budgets: per-page <= ${formatBytes(DEFAULT_BUDGETS.maxPageBytes)}, ` +
      `total <= ${formatBytes(DEFAULT_BUDGETS.maxTotalBytes)}`
  );
  for (const [page, limit] of Object.entries(DEFAULT_BUDGETS.pageOverrides)) {
    console.log(`  exception: ${page} <= ${formatBytes(limit)}`);
  }
  if (violations.length > 0) {
    console.error('JS budget violations:');
    for (const violation of violations) console.error(`  - ${violation}`);
    process.exit(1);
  }
  console.log('JS budget: OK');
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  await main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
