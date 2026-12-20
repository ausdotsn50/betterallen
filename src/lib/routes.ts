/**
 * Route manifest for the Astro pages (T6, #32).
 *
 * Pure functions over the discovered colocated content
 * (`src/lib/content/`): given the published categories, Service
 * Documents, Places, and Government Listings, this module names every
 * published URL and redirect. Pages build their `getStaticPaths` from
 * the same helpers so the built site and the parity tests share one
 * definition of "what is published". Unpublished draft categories
 * (discovery `drafts`) are excluded from published URLs.
 */
import type {
  Barangay,
  Category,
  DiscoveredContent,
  ExecutiveOfficial,
  GovernmentKind,
  GovernmentListing,
  Hotline,
  LegislativeOfficial,
  MunicipalOffice,
} from './content';
import { ROUTE_REDIRECTS, type RouteRedirect } from './redirects';

export { ROUTE_REDIRECTS, type RouteRedirect };

export function serviceDocumentUrl(categorySlug: string, slug: string): string {
  return `/services/${categorySlug}/${slug}`;
}

export function placeUrl(categorySlug: string, slug: string): string {
  return `/tourism/${categorySlug}/${slug}`;
}

export interface RouteManifest {
  /** Every published page URL (no trailing slash, except home). */
  publishedUrls: string[];
  /** Former layout URLs that now redirect (Astro `redirects` config). */
  redirects: RouteRedirect[];
  /** Draft category URLs — deliberately unpublished (no route). */
  draftUrls: string[];
}

const categoriesIn = (
  content: DiscoveredContent,
  section: Category['section']
) => content.categories.filter(c => c.section === section);

export function buildRouteManifest(content: DiscoveredContent): RouteManifest {
  const urls: string[] = ['/', '/services'];

  for (const category of categoriesIn(content, 'services')) {
    urls.push(`/services/${category.slug}`);
  }
  for (const doc of content.serviceDocuments) {
    if (doc.section === 'services') {
      urls.push(serviceDocumentUrl(doc.categorySlug, doc.slug));
    }
  }

  urls.push('/tourism');
  for (const category of categoriesIn(content, 'tourism')) {
    urls.push(`/tourism/${category.slug}`);
  }
  for (const place of content.places) {
    urls.push(placeUrl(place.categorySlug, place.slug));
  }

  urls.push(
    '/government/elected-officials',
    '/government/elected-officials/committees',
    '/government/municipal-offices',
    '/government/barangays',
    '/government/hotlines',
    '/about/allen',
    '/about/bettergov',
    '/contact'
  );

  return {
    publishedUrls: urls,
    redirects: ROUTE_REDIRECTS,
    draftUrls: content.drafts.map(d => `/${d.section}/${d.slug}`),
  };
}

// ---------------------------------------------------------------------------
// Content lookup helpers shared by pages
// ---------------------------------------------------------------------------

export function categoriesForSection(
  content: DiscoveredContent,
  section: Category['section']
): Category[] {
  return categoriesIn(content, section);
}

export function serviceCategory(content: DiscoveredContent, slug: string) {
  return content.categories.find(
    c => c.section === 'services' && c.slug === slug
  );
}

export function tourismCategory(content: DiscoveredContent, slug: string) {
  return content.categories.find(
    c => c.section === 'tourism' && c.slug === slug
  );
}

export function documentsForCategory(
  content: DiscoveredContent,
  categorySlug: string
) {
  return content.serviceDocuments
    .filter(d => d.section === 'services' && d.categorySlug === categorySlug)
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function placesForCategory(
  content: DiscoveredContent,
  categorySlug: string
) {
  return content.places.filter(p => p.categorySlug === categorySlug);
}

export type GovernmentEntryFor<K extends GovernmentKind> = K extends 'executive'
  ? ExecutiveOfficial
  : K extends 'legislative'
    ? LegislativeOfficial
    : K extends 'municipal-office'
      ? MunicipalOffice
      : K extends 'barangay'
        ? Barangay
        : Hotline;

export interface TypedGovernmentListing<K extends GovernmentKind> {
  kind: K;
  categorySlug: string;
  file: string;
  entries: GovernmentEntryFor<K>[];
}

export function governmentListing<K extends GovernmentKind>(
  content: DiscoveredContent,
  kind: K,
  categorySlug?: string
): TypedGovernmentListing<K> | undefined {
  const found = content.governmentListings.find(
    l =>
      l.kind === kind &&
      (categorySlug === undefined || l.categorySlug === categorySlug)
  ) as GovernmentListing | undefined;
  return found as TypedGovernmentListing<K> | undefined;
}

/** True for the primary (non-vice) mayor among executive officials. */
export function isPrimaryMayor(
  official: Pick<ExecutiveOfficial, 'slug'> | { slug?: string }
): boolean {
  return !!official.slug?.includes('mayor') && !official.slug.includes('vice');
}

// ---------------------------------------------------------------------------
// Shared `getStaticPaths` entries for the dynamic pages and their
// `/fil/` twins (same published content, Filipino chrome).
// ---------------------------------------------------------------------------

export function serviceCategoryPaths(content: DiscoveredContent) {
  return categoriesForSection(content, 'services').map(category => ({
    params: { category: category.slug },
    props: {
      category,
      documents: documentsForCategory(content, category.slug),
    },
  }));
}

export function serviceDocumentPaths(content: DiscoveredContent) {
  return content.serviceDocuments
    .filter(doc => doc.section === 'services')
    .map(doc => ({
      params: { category: doc.categorySlug, document: doc.slug },
      props: { doc },
    }));
}

export function tourismCategoryPaths(content: DiscoveredContent) {
  return categoriesForSection(content, 'tourism').map(category => ({
    params: { category: category.slug },
    props: {
      category,
      places: placesForCategory(content, category.slug),
    },
  }));
}

export function placePaths(content: DiscoveredContent) {
  return content.places.map(place => ({
    params: { category: place.categorySlug, place: place.slug },
    props: { place },
  }));
}

// ---------------------------------------------------------------------------
// Municipal committees (derived from legislative committee_* arrays,
// as the pre-Astro MunicipalCommittees page did)
// ---------------------------------------------------------------------------

export interface CommitteeMember {
  name: string;
  role: string;
}

export interface Committee {
  committee: string;
  chairperson: string;
  members: CommitteeMember[];
}

export function deriveCommittees(
  officials: LegislativeOfficial[]
): Committee[] {
  const byName = new Map<string, Committee>();
  const ensure = (committee: string): Committee => {
    let entry = byName.get(committee);
    if (!entry) {
      entry = { committee, chairperson: 'TBA', members: [] };
      byName.set(committee, entry);
    }
    return entry;
  };

  for (const official of officials) {
    for (const committee of official.committee_chair ?? []) {
      ensure(committee).chairperson = official.name;
    }
  }
  for (const official of officials) {
    for (const committee of official.committee_vice_chair ?? []) {
      ensure(committee).members.push({
        name: official.name,
        role: 'Vice Chairperson',
      });
    }
    for (const committee of official.committee_member ?? []) {
      ensure(committee).members.push({ name: official.name, role: 'Member' });
    }
  }

  return [...byName.values()].sort((a, b) =>
    a.committee.localeCompare(b.committee)
  );
}
