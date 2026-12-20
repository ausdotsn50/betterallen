import { describe, expect, it } from 'vitest';
import { buildSearchIndex, searchEntries } from './search';
import type { DiscoveredContent } from './content';

const content = {
  categories: [
    {
      slug: 'business',
      section: 'services',
      name: 'Business and Livelihood',
      description: 'Permits and taxes',
      icon: 'Briefcase',
    },
    {
      slug: 'beaches-resorts',
      section: 'tourism',
      name: 'Beaches and Resorts',
      description: 'Beaches',
      icon: 'Palmtree',
    },
  ],
  serviceDocuments: [
    {
      slug: 'secure-a-business-permit',
      categorySlug: 'business',
      section: 'services',
      title: 'Secure a Business Permit',
      description: 'Apply for a permit',
      file: 'services/business/secure-a-business-permit.md',
      content: '',
    },
  ],
  places: [],
  governmentListings: [],
  drafts: [],
  warnings: [],
} as unknown as DiscoveredContent;

describe('buildSearchIndex (T8 search Island data)', () => {
  it('indexes service Categories and Service Documents with real hrefs', () => {
    const index = buildSearchIndex(content);

    expect(index).toContainEqual({
      title: 'Business and Livelihood',
      href: '/services/business',
      description: 'Permits and taxes',
      typeLabel: 'Service',
    });
    expect(index).toContainEqual({
      title: 'Secure a Business Permit',
      href: '/services/business/secure-a-business-permit',
      description: 'Apply for a permit',
      typeLabel: 'Service',
    });
    // Tourism categories are not service search results.
    expect(index.map(e => e.href)).not.toContain('/tourism/beaches-resorts');
  });

  it('localizes hrefs when given a locale prefixer (T7 /fil/ twins)', () => {
    const index = buildSearchIndex(content, path => `/fil${path}`);
    expect(index.map(e => e.href)).toContain(
      '/fil/services/business/secure-a-business-permit'
    );
  });
});

describe('searchEntries', () => {
  const index = buildSearchIndex(content);

  it('returns no results for an empty query', () => {
    expect(searchEntries(index, '  ')).toEqual([]);
  });

  it('matches titles case-insensitively, title hits before descriptions', () => {
    const results = searchEntries(index, 'business');

    expect(results.map(r => r.title)).toEqual([
      'Business and Livelihood',
      'Secure a Business Permit',
    ]);
  });

  it('matches description-only hits and caps results', () => {
    expect(searchEntries(index, 'permits').map(r => r.title)).toEqual([
      'Business and Livelihood',
    ]);
    expect(searchEntries(index, 'business', 1)).toHaveLength(1);
  });
});
