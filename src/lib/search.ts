/**
 * Build-time search index for the search box (T8, #34).
 *
 * The index is built from discovered content at build time and
 * written to `/search-index.json` (and `/fil/search-index.json`).
 * `src/lib/search-box.ts` fetches it when a visitor uses the search
 * box, so it adds nothing to the page HTML (#40). Only services
 * Categories and Service Documents are indexed, matching the
 * pre-Astro SearchBar.
 */
import type { DiscoveredContent } from './content';
import { serviceDocumentUrl } from './routes';

export interface SearchEntry {
  title: string;
  href: string;
  description?: string;
  typeLabel: string;
}

export function buildSearchIndex(
  content: DiscoveredContent,
  hrefFor: (path: string) => string = path => path
): SearchEntry[] {
  const entries: SearchEntry[] = [];

  for (const category of content.categories) {
    if (category.section !== 'services') continue;
    entries.push({
      title: category.name,
      href: hrefFor(`/services/${category.slug}`),
      description: category.description,
      typeLabel: 'Service',
    });
  }

  for (const doc of content.serviceDocuments) {
    if (doc.section !== 'services') continue;
    entries.push({
      title: doc.title,
      href: hrefFor(serviceDocumentUrl(doc.categorySlug, doc.slug)),
      description: doc.description,
      typeLabel: 'Service',
    });
  }

  return entries;
}

function rank(entry: SearchEntry, query: string): number | null {
  const title = entry.title.toLowerCase();
  if (title.startsWith(query)) return 0;
  if (title.includes(query)) return 1;
  if (entry.description?.toLowerCase().includes(query)) return 2;
  return null;
}

/**
 * Case-insensitive substring search over the build-time index:
 * title prefix hits first, then title hits, then description hits.
 */
export function searchEntries(
  index: SearchEntry[],
  query: string,
  maxResults = 8
): SearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return index
    .map(entry => ({ entry, rank: rank(entry, q) }))
    .filter((r): r is { entry: SearchEntry; rank: number } => r.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, maxResults)
    .map(r => r.entry);
}
