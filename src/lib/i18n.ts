/**
 * Build-time UI locale dictionaries (T7, #33).
 *
 * The existing `public/locales/{en,fil}/common.json` files (101 leaf
 * keys each, identical key sets) are imported here as build-time
 * modules — no runtime fetch, no i18next. Content (categories,
 * documents, places, listings) stays English-only; only chrome
 * strings (navbar, hero, footer copyright, …) come from these
 * dictionaries.
 *
 * Routing mirrors `astro.config`: default locale `en` is unprefixed
 * (`/`), `fil` is prefixed (`/fil/…`).
 */
import enCommon from '../../public/locales/en/common.json';
import filCommon from '../../public/locales/fil/common.json';

export const DEFAULT_LOCALE = 'en';
export const LOCALES = ['en', 'fil'] as const;
export type Locale = (typeof LOCALES)[number];

export interface LocaleDictionary {
  site_name: string;
  site_description: string;
  hero: {
    title: string;
    subtitle: string;
    nationalId: string;
    birthCertificate: string;
    businessRegistration: string;
    popular_services: string;
    search_service: string;
    search_placeholder: string;
    no_results: string;
    search_unavailable: string;
    browse_services: string;
    map_alt: string;
    strait: string;
    map_credit: string;
  };
  services: {
    title: string;
    governmentServices: string;
    description: string;
    viewAll: string;
    viewAllCategory: string;
    [categorySlug: string]: string | { category: string };
  };
  governmentActivity: { title: string; description: string };
  weather: { title: string };
  forex: { title: string };
  news: { title: string };
  footer: {
    copyright: string;
    aboutAllen: string;
    aboutBetterGov: string;
    communityDiscord: string;
    allServices: string;
    electedOfficials: string;
    municipalOffices: string;
    barangays: string;
    openData: string;
    freedomOfInformation: string;
    officialGazette: string;
    contributeAtGithub: string;
    sitemap: string;
    logoAlt: string;
  };
  navbar: {
    home: string;
    government: string;
    services: string;
    servicesAll: string;
    tourism: string;
    tourismAll: string;
    hotlines: string;
    emergencyHotlines: string;
    allHotlines: string;
    holidays: string;
    about: string;
    aboutAllen: string;
    aboutBetterGov: string;
    contact: string;
    transparency: string;
    menu: string;
    closeMenu: string;
    language: string;
    homeLabel: string;
  };
  /** `{name}` and `{number}` are filled in per Hotline. */
  hotline: {
    copy: string;
    copyDone: string;
    call: string;
    copyLabel: string;
    callLabel: string;
    copyNumber: string;
    copied: string;
    copyFailed: string;
    pause: string;
    play: string;
    closePanel: string;
  };
  onlineApplication: { apply: string };
  report: { page: string; github: string };
  tourismHero: { pausePhotos: string; playPhotos: string };
  joinUs: Record<string, string>;
}

const DICTIONARIES: Record<Locale, LocaleDictionary> = {
  en: enCommon,
  fil: filCommon,
};

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'fil';
}

export function normalizeLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export function getDictionary(locale: unknown): LocaleDictionary {
  return DICTIONARIES[normalizeLocale(locale)];
}

/** Dot-paths of every leaf (string) key in a dictionary, sorted. */
export function flattenKeys(
  dictionary: LocaleDictionary,
  prefix = ''
): string[] {
  const keys: string[] = [];
  for (const [key, value] of Object.entries(dictionary)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object') {
      keys.push(...flattenKeys(value as LocaleDictionary, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

/** `/services` in `en`, `/fil/services` in `fil`; home is `/` or `/fil`. */
export function localePath(locale: unknown, path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (normalizeLocale(locale) === DEFAULT_LOCALE) return clean;
  return clean === '/' ? '/fil' : `/fil${clean}`;
}

/** Inverse of `localePath`: `/fil/services` → `/services`. */
export function stripLocalePrefix(pathname: string): string {
  if (pathname === '/fil' || pathname === '/fil/') return '/';
  if (pathname.startsWith('/fil/')) return pathname.slice('/fil'.length);
  return pathname;
}

/**
 * The same page in `target` locale — what the language switcher
 * links to. Idempotent for the current locale.
 */
export function alternatePath(pathname: string, target: unknown): string {
  const stripped = stripLocalePrefix(pathname);
  const clean = stripped.length > 1 ? stripped.replace(/\/$/, '') : stripped;
  return localePath(target, clean);
}
