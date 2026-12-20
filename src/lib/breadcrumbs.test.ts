import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { breadcrumbsFor } from './breadcrumbs';
import { discoverContent } from './content';
import { LOCALES, localePath } from './i18n';
import { buildRouteManifest } from './routes';

const contentRoot = join(
  fileURLToPath(new URL('../../', import.meta.url)),
  'content'
);
const content = await discoverContent(contentRoot);

describe('breadcrumbsFor', () => {
  it('links each level above a Service Document', () => {
    const trail = breadcrumbsFor(
      content,
      '/services/business/secure-a-business-permit/',
      'en'
    );
    expect(trail.slice(0, 3)).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Services', href: '/services' },
      { label: 'Business and Livelihood', href: '/services/business' },
    ]);
    expect(trail).toHaveLength(4);
  });

  it('does not link a Section that has no page of its own', () => {
    expect(
      breadcrumbsFor(content, '/government/elected-officials/committees', 'en')
    ).toEqual([
      { label: 'Home', href: '/' },
      { label: 'Government' },
      { label: 'Elected Officials', href: '/government/elected-officials' },
      { label: 'Municipal Committees' },
    ]);
    expect(breadcrumbsFor(content, '/about/allen', 'en')).toEqual([
      { label: 'Home', href: '/' },
      { label: 'About' },
      { label: 'Allen' },
    ]);
  });

  it('uses the Filipino menu words, and keeps content in English', () => {
    expect(breadcrumbsFor(content, '/fil/contact/', 'fil')).toEqual([
      { label: 'Tahanan', href: '/' },
      { label: 'Makipag-ugnayan' },
    ]);
    expect(
      breadcrumbsFor(content, '/fil/services/business', 'fil').map(c => c.label)
    ).toEqual(['Tahanan', 'Mga Serbisyo', 'Business and Livelihood']);
  });

  it('covers every published page, and links only to published pages', () => {
    const { publishedUrls } = buildRouteManifest(content);
    for (const locale of LOCALES) {
      for (const url of publishedUrls.filter(u => u !== '/')) {
        const trail = breadcrumbsFor(content, localePath(locale, url), locale);
        expect(trail.length, url).toBe(url.split('/').length);
        expect(trail.at(-1)?.href, url).toBeUndefined();
        for (const { href } of trail) {
          if (href) expect(publishedUrls, url).toContain(href);
        }
      }
    }
  });

  it('rejects a page that has no name', () => {
    expect(() => breadcrumbsFor(content, '/services/nope', 'en')).toThrow(
      'No breadcrumb label for /services/nope'
    );
  });
});
