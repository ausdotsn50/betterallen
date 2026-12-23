/** Data for a Place page: its links, related Places, and search data. */
import { site } from '../config/site';
import type { Crumb } from './breadcrumbs';
import type { DiscoveredPlace } from './content';

type PlaceKey = Pick<DiscoveredPlace, 'slug' | 'categorySlug' | 'barangay'>;

/** `0966 185 3693` as a link that every phone can dial. */
export const phoneHref = (contact: string) =>
  `tel:${contact.replace(/[^\d+]/g, '')}`;

/**
 * Other Places to visit. A visitor goes to what is close, so a barangay
 * with enough other Places shows those, other Categories first (a cafe
 * near the beach). If not, the same Category comes first, then the same
 * barangay. A Place that is in two Categories shows once.
 */
export function relatedPlaces<T extends PlaceKey>(
  place: PlaceKey,
  places: T[],
  limit = 3
): { nearby: boolean; places: T[] } {
  const inBarangay = (other: T) => other.barangay === place.barangay;
  const inCategory = (other: T) => other.categorySlug === place.categorySlug;
  const top = (list: T[], score: (other: T) => number) => {
    const seen = new Set([place.slug]);
    return [...list]
      .sort((a, b) => score(b) - score(a))
      .filter(other => !seen.has(other.slug) && seen.add(other.slug))
      .slice(0, limit);
  };
  const near = top(places.filter(inBarangay), o => (inCategory(o) ? 0 : 1));
  if (near.length === limit) return { nearby: true, places: near };
  return {
    nearby: false,
    places: top(places, o => (inCategory(o) ? 2 : 0) + (inBarangay(o) ? 1 : 0)),
  };
}

/** schema.org types. Any other Category is a `TouristAttraction`. */
const SCHEMA_TYPES: Record<string, string> = {
  'cafes-dining': 'FoodEstablishment',
  'hotels-lodging': 'LodgingBusiness',
};

const absolute = (path: string) => new URL(path, site.url).href;

/** JSON-LD that tells search engines what and where the Place is. */
export function placeJsonLd(
  place: DiscoveredPlace,
  { path, image, trail }: { path: string; image: string; trail: Crumb[] }
): string {
  const url = absolute(path);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': SCHEMA_TYPES[place.categorySlug] ?? 'TouristAttraction',
        name: place.name,
        description: place.description,
        url,
        image: absolute(image),
        address: {
          '@type': 'PostalAddress',
          streetAddress: `Barangay ${place.barangay}`,
          addressLocality: 'Allen',
          addressRegion: 'Northern Samar',
          addressCountry: 'PH',
        },
        hasMap: place.mapsUrl,
        telephone: place.contact,
        sameAs: place.socialUrl,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: trail.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.label,
          item: crumb.href ? absolute(crumb.href) : url,
        })),
      },
    ],
  };
  // A "</script>" in the content must not end the script element.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
