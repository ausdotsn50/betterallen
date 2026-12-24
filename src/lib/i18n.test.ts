import { describe, expect, it } from 'vitest';
import {
  alternatePath,
  DEFAULT_LOCALE,
  flattenKeys,
  getDictionary,
  isLocale,
  LOCALES,
  localePath,
  normalizeLocale,
  stripLocalePrefix,
} from './i18n';

describe('locale dictionaries (T7, #33)', () => {
  it('ships en and fil with identical 101 leaf keys', () => {
    expect(LOCALES).toEqual(['en', 'fil']);
    expect(DEFAULT_LOCALE).toBe('en');

    const enKeys = flattenKeys(getDictionary('en'));
    const filKeys = flattenKeys(getDictionary('fil'));

    expect(enKeys).toHaveLength(101);
    expect([...filKeys].sort()).toEqual([...enKeys].sort());
  });

  it('serves translated chrome strings per locale', () => {
    expect(getDictionary('en').navbar.servicesAll).toBe('All Services');
    expect(getDictionary('fil').navbar.servicesAll).toBe(
      'Lahat ng Mga Serbisyo'
    );
    expect(getDictionary('fil').navbar.emergencyHotlines).toBe(
      'Mga Emergency Hotline'
    );
    expect(getDictionary('fil').footer.electedOfficials).toBe(
      'Mga Halal na Opisyal'
    );
    expect(getDictionary('en').navbar.home).toBe('Home');
    expect(getDictionary('fil').navbar.home).toBe('Tahanan');
    expect(getDictionary('fil').navbar.services).toBe('Mga Serbisyo');
    expect(getDictionary('fil').hero.popular_services).toBe(
      'Mga Sikat na Serbisyo'
    );
    expect(getDictionary('fil').footer.copyright).toContain(
      'pampublikong domain'
    );
    expect(getDictionary('en').footer.copyright).toContain('public domain');
  });

  it('keeps the Hotline placeholders in every locale', () => {
    for (const locale of LOCALES) {
      const { hotline } = getDictionary(locale);
      expect(hotline.copyLabel).toContain('{name}');
      for (const key of ['callLabel', 'copied', 'copyFailed'] as const) {
        expect(hotline[key]).toContain('{name}');
        expect(hotline[key]).toContain('{number}');
      }
    }
  });

  it('falls back to the default locale for unknown input', () => {
    expect(normalizeLocale(undefined)).toBe('en');
    expect(normalizeLocale('tl')).toBe('en');
    expect(normalizeLocale('fil')).toBe('fil');
    expect(normalizeLocale('en')).toBe('en');
    expect(isLocale('fil')).toBe(true);
    expect(isLocale('de')).toBe(false);
    expect(getDictionary('de' as never).navbar.home).toBe('Home');
  });
});

describe('localePath / stripLocalePrefix / alternatePath', () => {
  it('prefixes only non-default locale paths', () => {
    expect(localePath('en', '/services')).toBe('/services');
    expect(localePath('en', '/')).toBe('/');
    expect(localePath('fil', '/services')).toBe('/fil/services');
    expect(localePath('fil', '/')).toBe('/fil');
  });

  it('strips the fil prefix and leaves en paths untouched', () => {
    expect(stripLocalePrefix('/fil/services/business')).toBe(
      '/services/business'
    );
    expect(stripLocalePrefix('/fil/')).toBe('/');
    expect(stripLocalePrefix('/fil')).toBe('/');
    expect(stripLocalePrefix('/services')).toBe('/services');
    expect(stripLocalePrefix('/')).toBe('/');
    // Only a whole first segment counts as a locale prefix.
    expect(stripLocalePrefix('/filipino')).toBe('/filipino');
  });

  it('switches a path to the other locale equivalent', () => {
    expect(alternatePath('/services/business', 'fil')).toBe(
      '/fil/services/business'
    );
    expect(alternatePath('/fil/services/business', 'en')).toBe(
      '/services/business'
    );
    expect(alternatePath('/', 'fil')).toBe('/fil');
    expect(alternatePath('/fil/', 'en')).toBe('/');
    expect(
      alternatePath('/fil/tourism/beaches-resorts/caba-beach', 'fil')
    ).toBe('/fil/tourism/beaches-resorts/caba-beach');
    // Astro pathnames carry a trailing slash; switcher hrefs do not
    // (except the two home pages).
    expect(alternatePath('/fil/services/business/', 'en')).toBe(
      '/services/business'
    );
    expect(alternatePath('/services/business/', 'fil')).toBe(
      '/fil/services/business'
    );
  });
});
