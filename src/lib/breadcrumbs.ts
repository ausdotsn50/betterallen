/**
 * Breadcrumbs for every published page, built from the page address
 * and the discovered content. Pages never write their own list: a new
 * Category, Place, or Service Document needs no code here.
 */
import type { DiscoveredContent } from './content';
import { getDictionary, stripLocalePrefix, type Locale } from './i18n';
import { REDIRECT_SOURCES } from './redirects';

export interface Crumb {
  label: string;
  /** Locale-free path. Only on crumbs that lead to another page. */
  href?: string;
}

/** Pages that are not content, named as in the site menu. */
function fixedLabels(locale: Locale): Record<string, string> {
  const { navbar } = getDictionary(locale);
  return {
    '/services': navbar.services,
    '/government': navbar.government,
    '/government/elected-officials/committees': 'Municipal Committees',
    '/tourism': navbar.tourism,
    '/about': navbar.about,
    '/about/allen': 'Allen',
    '/about/bettergov': 'BetterGov',
    '/contact': navbar.contact,
  };
}

function contentLabel(
  content: DiscoveredContent,
  path: string
): string | undefined {
  const [section, categorySlug, slug] = path.slice(1).split('/');
  if (slug === undefined) {
    return content.categories.find(
      c => c.section === section && c.slug === categorySlug
    )?.name;
  }
  if (section === 'tourism') {
    return content.places.find(
      p => p.categorySlug === categorySlug && p.slug === slug
    )?.name;
  }
  return content.serviceDocuments.find(
    d =>
      d.section === section &&
      d.categorySlug === categorySlug &&
      d.slug === slug
  )?.title;
}

/**
 * The trail from Home to the page at `pathname` (`/fil/` twins
 * included). An unknown page throws, so a page without a name fails
 * the build instead of losing its breadcrumbs.
 */
export function breadcrumbsFor(
  content: DiscoveredContent,
  pathname: string,
  locale: Locale
): Crumb[] {
  const segments = stripLocalePrefix(pathname).split('/').filter(Boolean);
  const fixed = fixedLabels(locale);
  const trail = segments.map((_, index): Crumb => {
    const path = `/${segments.slice(0, index + 1).join('/')}`;
    const label = fixed[path] ?? contentLabel(content, path);
    if (!label) throw new Error(`No breadcrumb label for ${path}`);
    // `/government` and `/about` only redirect: they are not pages.
    const isLink = index < segments.length - 1 && !REDIRECT_SOURCES.has(path);
    return isLink ? { label, href: path } : { label };
  });
  return [{ label: getDictionary(locale).navbar.home, href: '/' }, ...trail];
}
