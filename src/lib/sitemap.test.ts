import { describe, expect, it } from 'vitest';
import { isSitemapUrl } from './sitemap';

describe('isSitemapUrl (T9, #35)', () => {
  it('keeps published pages, Place detail pages, and /fil/ twins', () => {
    expect(isSitemapUrl('https://betterallen.org/')).toBe(true);
    expect(isSitemapUrl('https://betterallen.org/services/business/')).toBe(
      true
    );
    expect(
      isSitemapUrl(
        'https://betterallen.org/tourism/beaches-resorts/caba-beach/'
      )
    ).toBe(true);
    expect(
      isSitemapUrl('https://betterallen.org/fil/tourism/beaches-resorts/')
    ).toBe(true);
    expect(isSitemapUrl('https://betterallen.org/fil/')).toBe(true);
  });

  it('excludes the internal design-system check page', () => {
    expect(isSitemapUrl('https://betterallen.org/design-system/')).toBe(false);
    expect(isSitemapUrl('https://betterallen.org/design-system')).toBe(false);
  });

  it('excludes the 404 page and redirect sources', () => {
    expect(isSitemapUrl('https://betterallen.org/404/')).toBe(false);
    expect(isSitemapUrl('https://betterallen.org/government/')).toBe(false);
    expect(isSitemapUrl('https://betterallen.org/about/')).toBe(false);
    expect(isSitemapUrl('https://betterallen.org/fil/government/')).toBe(false);
    expect(isSitemapUrl('https://betterallen.org/fil/about/')).toBe(false);
  });
});
