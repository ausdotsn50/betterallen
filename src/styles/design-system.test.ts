import { readFileSync, existsSync, globSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');

describe('single token entrypoint (src/styles/global.css)', () => {
  const css = read('src/styles/global.css');

  it('imports kapwa styles and scans kapwa dist for Tailwind classes', () => {
    expect(css).toContain("@import '@bettergov/kapwa/styles'");
    expect(css).toContain("@source '../../node_modules/@bettergov/kapwa/dist'");
  });

  it('maps the Allen palette onto primary tokens (primary-500 #0a75b8)', () => {
    expect(css).toContain('--color-primary-500: #0a75b8');
    expect(css).toContain('--color-primary-600: #085e9a');
    expect(css).toContain('--color-secondary-500: #d63070');
    expect(css).toContain('--color-accent-500: #6e45bf');
  });

  it('maps kapwa brand tokens onto the Allen primary scale', () => {
    expect(css).toContain('--color-kapwa-brand-500: #0a75b8');
    expect(css).toContain('--color-kapwa-brand-600: #085e9a');
  });

  it('maps the shadcn --primary token to Allen blue, not near-black', () => {
    const rootBlock = css.split(':root {')[1].split('}')[0];
    expect(rootBlock).toContain('--primary: #0a75b8');
    expect(rootBlock).toContain(
      '--color-kapwa-bg-brand-default: var(--color-kapwa-brand-500)'
    );
    expect(rootBlock).toContain('--ring: #0a75b8');
    expect(rootBlock).toContain('--radius: 0.625rem');
  });

  it('defines dark-theme primary/ring tokens', () => {
    const darkBlock = css.split('.dark {')[1].split('}')[0];
    expect(darkBlock).toContain('--primary: #36a8e0');
    expect(darkBlock).toContain('--ring: #36a8e0');
  });

  it('fixes accent-50 (was a copy of secondary-900 #470b21)', () => {
    expect(css).not.toContain('--color-accent-50: #470b21');
    expect(css).toMatch(/--color-accent-50:\s*#[0-9a-f]{6}/i);
  });

  it('is the only CSS entrypoint: legacy token files are gone', () => {
    expect(existsSync(join(root, 'src/index.css'))).toBe(false);
    expect(existsSync(join(root, 'src/fonts.css'))).toBe(false);
    expect(existsSync(join(root, 'tailwind.config.js'))).toBe(false);
    const components = JSON.parse(read('components.json'));
    expect(components.tailwind.config).not.toBe('tailwind.config.js');
    expect(components.tailwind.css).toBe('src/styles/global.css');
  });
});

describe('kapwa-first consolidation (ADR-0003: no component in both)', () => {
  it('deletes local duplicates of kapwa Card, Banner, and Button', () => {
    for (const file of ['Card.tsx', 'Banner.tsx', 'button.tsx']) {
      expect(existsSync(join(root, 'src/components/ui', file))).toBe(false);
    }
  });

  it('has no local ui/ copy of any kapwa subpath component', () => {
    const kapwaComponents = [
      'article',
      'banner',
      'button',
      'card',
      'civic-tech-banner',
      'input',
      'label',
      'list',
      'official-biography',
      'strip-banner',
      'table',
    ];
    for (const name of kapwaComponents) {
      for (const variant of [name, name[0].toUpperCase() + name.slice(1)]) {
        expect(existsSync(join(root, `src/components/ui/${variant}.tsx`))).toBe(
          false
        );
      }
    }
  });

  it('retains the shadcn carousel, which has no kapwa equivalent', () => {
    expect(existsSync(join(root, 'src/components/ui/carousel.tsx'))).toBe(true);
  });

  it('deletes the unmounted sonner copy (T9 cutover)', () => {
    // The toaster's only trigger was copy-hotline in the old SPA
    // Navbar; the static header has its own status line for copy
    // messages and nothing mounts a Toaster (docs/islands-audit.md).
    expect(existsSync(join(root, 'src/components/ui/sonner.tsx'))).toBe(false);
  });

  it('carousel uses the kapwa Button, not a local shadcn button', () => {
    const carousel = read('src/components/ui/carousel.tsx');
    expect(carousel).toContain("from '@bettergov/kapwa/button'");
    expect(carousel).not.toContain('components/ui/button');
  });
});

describe('page composition (ADR-0008)', () => {
  const sources = globSync('src/**/*.{astro,tsx,ts}', { cwd: root })
    .filter(file => !file.endsWith('.test.ts'))
    .map(file => ({ file, text: read(file) }));
  const filesWith = (pattern: RegExp) =>
    sources.filter(({ text }) => pattern.test(text)).map(({ file }) => file);

  it('finds the sources', () => {
    expect(sources.length).toBeGreaterThan(40);
  });

  it('imports the kapwa Card only through src/components/Card.tsx', () => {
    // kapwa labels every card "Service card"; our Card removes that.
    const direct =
      /import\s*\{[^}]*\bCard(Content)?\b[^}]*\}\s*from\s*'@bettergov\/kapwa(\/card)?'/;
    expect(filesWith(direct)).toEqual(['src/components/Card.tsx']);
  });

  it('uses kapwa color names, not numbered grays or Allen blues', () => {
    expect(
      filesWith(
        /\b(text|bg|border|divide|ring|outline|from|to)-(kapwa-)?(gray|primary|slate|neutral)-\d/
      )
    ).toEqual([]);
    expect(read('src/styles/global.css')).not.toContain('--color-gray-');
  });
});
