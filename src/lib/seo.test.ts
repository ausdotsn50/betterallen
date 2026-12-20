import { describe, expect, it } from 'vitest';
import { buildSeoMeta } from './seo';

describe('buildSeoMeta', () => {
  it('uses site defaults for the home page', () => {
    const meta = buildSeoMeta({ path: '/' });

    expect(meta.title).toBe(
      'Municipality of Allen - Community Information Portal'
    );
    expect(meta.description).toBe(
      'Community-driven portal for the Municipality of Allen. Access government services, tourism information, and local resources for residents and visitors.'
    );
    expect(meta.canonical).toBe('https://betterallen.org/');
    expect(meta.image).toBe('https://betterallen.org/og-image.png');
    expect(meta.siteName).toBe('Municipality of Allen');
  });

  it('suffixes a custom title with the site name', () => {
    const meta = buildSeoMeta({ title: 'Services', path: '/services' });

    expect(meta.title).toBe('Services | Municipality of Allen');
    expect(meta.canonical).toBe('https://betterallen.org/services');
  });

  it('normalizes a path without a leading slash', () => {
    const meta = buildSeoMeta({ path: 'tourism' });

    expect(meta.canonical).toBe('https://betterallen.org/tourism');
  });

  it('resolves a relative image against the site URL', () => {
    const meta = buildSeoMeta({ path: '/', image: '/images/beach.jpg' });

    expect(meta.image).toBe('https://betterallen.org/images/beach.jpg');
  });

  it('passes an absolute image URL through unchanged', () => {
    const meta = buildSeoMeta({
      path: '/',
      image: 'https://example.com/og.jpg',
    });

    expect(meta.image).toBe('https://example.com/og.jpg');
  });
});
