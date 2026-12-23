import { describe, expect, it } from 'vitest';
import {
  ALL_REDIRECTS,
  cloudflareRedirects,
  REDIRECT_SOURCES,
  ROUTE_REDIRECTS,
} from './redirects';

describe('centralized redirects', () => {
  it('defines the en redirects once, with /fil/ twins derived', () => {
    expect(ROUTE_REDIRECTS).toEqual([
      { from: '/government', to: '/government/elected-officials' },
      { from: '/about', to: '/about/allen' },
    ]);
    expect(ALL_REDIRECTS).toEqual({
      '/government': '/government/elected-officials',
      '/about': '/about/allen',
      '/fil/government': '/fil/government/elected-officials',
      '/fil/about': '/fil/about/allen',
    });
    expect(REDIRECT_SOURCES.has('/fil/government')).toBe(true);
  });

  it('writes a 301 rule for every redirect and the old sitemap', () => {
    expect(cloudflareRedirects().trimEnd().split('\n')).toEqual([
      '/government /government/elected-officials 301',
      '/government/ /government/elected-officials 301',
      '/about /about/allen 301',
      '/about/ /about/allen 301',
      '/fil/government /fil/government/elected-officials 301',
      '/fil/government/ /fil/government/elected-officials 301',
      '/fil/about /fil/about/allen 301',
      '/fil/about/ /fil/about/allen 301',
      '/sitemap.xml /sitemap-index.xml 301',
    ]);
  });
});
