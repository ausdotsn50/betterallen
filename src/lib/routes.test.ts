/**
 * T6 (#32) route-manifest seam: the published URL set derived from the
 * colocated content layer. Expected URLs below come from the
 * `pre-astro` sitemap (157 URLs), minus the three unpublished draft
 * categories (ADR-0005), plus the one intentional addition
 * `/government/hotlines` (the hotlines Government Listing was not a
 * standalone page before T6). `/government` and `/about` are redirects
 * in the new build, not published pages.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { discoverContent } from './content';
import {
  buildRouteManifest,
  deriveCommittees,
  governmentListing,
  isPrimaryMayor,
  placePaths,
  placeUrl,
  serviceCategoryPaths,
  serviceDocumentPaths,
  serviceDocumentUrl,
  tourismCategoryPaths,
} from './routes';
import type { LegislativeOfficial } from './content';

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));
const contentRoot = join(repoRoot, 'content');

const DRAFT_URLS = [
  '/services/environment',
  '/services/housing-land-use',
  '/tourism/activities-recreation',
];

describe('buildRouteManifest (T6)', () => {
  it('publishes every pre-astro URL except drafts, plus hotlines', async () => {
    const content = await discoverContent(contentRoot);
    const manifest = buildRouteManifest(content);

    // 157 pre-astro URLs - 3 drafts - 2 redirect sources (/government,
    // /about) + 1 hotlines addition = 153 published pages.
    expect(manifest.publishedUrls).toHaveLength(153);
    expect(manifest.publishedUrls).toContain('/');
    expect(manifest.publishedUrls).toContain('/services/business');
    expect(manifest.publishedUrls).toContain(
      '/services/business/secure-a-business-permit'
    );
    expect(manifest.publishedUrls).toContain('/tourism');
    expect(manifest.publishedUrls).toContain(
      '/tourism/beaches-resorts/caba-beach'
    );
    expect(manifest.publishedUrls).toContain(
      '/government/elected-officials/committees'
    );
    expect(manifest.publishedUrls).toContain('/government/hotlines');
    expect(manifest.publishedUrls).toContain('/about/allen');
    expect(manifest.publishedUrls).toContain('/contact');

    for (const draft of DRAFT_URLS) {
      expect(manifest.publishedUrls, draft).not.toContain(draft);
      expect(manifest.draftUrls).toContain(draft);
    }
  });

  it('redirects /government and /about like the old layout routes', async () => {
    const content = await discoverContent(contentRoot);
    const manifest = buildRouteManifest(content);

    expect(manifest.redirects).toEqual([
      { from: '/government', to: '/government/elected-officials' },
      { from: '/about', to: '/about/allen' },
    ]);
    expect(manifest.publishedUrls).not.toContain('/government');
    expect(manifest.publishedUrls).not.toContain('/about');
  });

  it('keeps both birmingham-hotel place URLs (category-scoped slugs)', async () => {
    const content = await discoverContent(contentRoot);
    const manifest = buildRouteManifest(content);

    expect(manifest.publishedUrls).toContain(
      '/tourism/beaches-resorts/birmingham-hotel'
    );
    expect(manifest.publishedUrls).toContain(
      '/tourism/hotels-lodging/birmingham-hotel'
    );
  });

  it('builds document and place URLs from category + slug', () => {
    expect(serviceDocumentUrl('business', 'secure-a-business-permit')).toBe(
      '/services/business/secure-a-business-permit'
    );
    expect(placeUrl('cafes-dining', 'bobbys-cafe')).toBe(
      '/tourism/cafes-dining/bobbys-cafe'
    );
  });
});

describe('governmentListing and static-path helpers', () => {
  it('returns typed entries by kind without caller casts', async () => {
    const content = await discoverContent(contentRoot);
    const hotlines = governmentListing(content, 'hotline', 'hotlines');
    expect(hotlines?.entries[0]?.number).toBeTruthy();
    const executive = governmentListing(
      content,
      'executive',
      'elected-officials'
    );
    expect(executive?.entries[0]?.role).toBeTruthy();
  });

  it('builds shared paths for the dynamic en and /fil/ twin pages', async () => {
    const content = await discoverContent(contentRoot);
    expect(serviceCategoryPaths(content).length).toBeGreaterThan(0);
    expect(
      serviceCategoryPaths(content).some(p => p.params.category === 'business')
    ).toBe(true);
    expect(
      serviceDocumentPaths(content).some(
        p =>
          p.params.category === 'business' &&
          p.params.document === 'secure-a-business-permit'
      )
    ).toBe(true);
    expect(
      tourismCategoryPaths(content).some(
        p => p.params.category === 'beaches-resorts'
      )
    ).toBe(true);
    expect(
      placePaths(content).some(
        p =>
          p.params.category === 'beaches-resorts' &&
          p.params.place === 'caba-beach'
      )
    ).toBe(true);
  });

  it('detects only the primary mayor', () => {
    expect(isPrimaryMayor({ slug: 'municipal-mayor' })).toBe(true);
    expect(isPrimaryMayor({ slug: 'municipal-vice-mayor' })).toBe(false);
    expect(isPrimaryMayor({ slug: undefined })).toBe(false);
    expect(isPrimaryMayor({})).toBe(false);
  });
});

describe('deriveCommittees (T6)', () => {
  it('groups chair/vice/member roles, sorted, TBA without a chair', () => {
    const officials: LegislativeOfficial[] = [
      {
        name: 'Ana Cruz',
        position: 'Councilor',
        committee_chair: ['Health'],
        committee_member: ['Budget'],
      },
      {
        name: 'Ben Reyes',
        position: 'Councilor',
        committee_vice_chair: ['Health'],
        committee_member: ['Budget', 'Health'],
      },
    ];

    expect(deriveCommittees(officials)).toEqual([
      {
        committee: 'Budget',
        chairperson: 'TBA',
        members: [
          { name: 'Ana Cruz', role: 'Member' },
          { name: 'Ben Reyes', role: 'Member' },
        ],
      },
      {
        committee: 'Health',
        chairperson: 'Ana Cruz',
        members: [
          { name: 'Ben Reyes', role: 'Vice Chairperson' },
          { name: 'Ben Reyes', role: 'Member' },
        ],
      },
    ]);
  });
});
