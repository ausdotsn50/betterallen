import { describe, expect, it } from 'vitest';
import { ALL_REDIRECTS, REDIRECT_SOURCES, ROUTE_REDIRECTS } from './redirects';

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
});
