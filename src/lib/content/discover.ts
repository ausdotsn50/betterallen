/**
 * Zero-registration content discovery (ADR-0005).
 *
 * Layout under the content root (one folder per Category, slug = folder
 * name, no loader/registry edits when adding content):
 *
 *   <section>/<category>/category.yaml   Category metadata (name,
 *                                          description, icon)
 *   <section>/<category>/*.md            Service Documents (services;
 *                                          also allowed for government)
 *   tourism/<category>/places.yaml       `{ places: [...] }` entries
 *   tourism/<category>/<place-slug>.md   Optional Place body
 *   government/<category>/listing.yaml   `{ kind, entries }` listing
 *   government/<category>/<sub>/listing.yaml
 *                                          Nested listing (e.g.
 *                                          elected-officials/executive);
 *                                          the subfolder is a listing
 *                                          id, NOT a Category slug
 *
 * Slug uniqueness (decided here, encoded in fixtures):
 * - Category slugs are unique across the whole site (GLOSSARY.md).
 *   The historical `legislative` collision (services Category vs the
 *   government councilors listing) fails here: services keeps the
 *   slug, and the councilors stay a nested listing, never a Category.
 * - Place and Service Document slugs are unique within their Category
 *   only, because their URLs are category-scoped
 *   (`/tourism/{category}/{place}`). The same place slug in two
 *   tourism Categories (e.g. `birmingham-hotel`) stays legal and
 *   preserves both existing URLs.
 *
 * Empty Categories (valid metadata, zero documents/places/entries)
 * are unpublished drafts: excluded from `categories`, reported in
 * `drafts` and `warnings` — never an error. Every other problem
 * (missing/empty required field, duplicate slug, unknown icon,
 * malformed URL or YAML) is collected across all files and thrown as
 * one ContentValidationError naming each file and field.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { ContentValidationError, type ContentIssue } from './errors';
import { parseServiceDocument } from './markdown';
import {
  isEmptyYaml,
  parseCategoryMetadata,
  parseGovernmentListing,
  parsePlaces,
} from './parse';
import {
  SLUG_PATTERN,
  type Category,
  type DiscoveredPlace,
  type GovernmentListing,
  type Section,
  type ServiceDocument,
} from './schemas';

const SECTIONS: Section[] = ['services', 'government', 'tourism'];

export interface DiscoveredContent {
  /** Published categories only (drafts are in `drafts`). */
  categories: Category[];
  serviceDocuments: ServiceDocument[];
  places: DiscoveredPlace[];
  governmentListings: GovernmentListing[];
  /** Categories with metadata but no content — unpublished drafts. */
  drafts: Category[];
  /** Human-readable draft/orphan warnings (never fatal). */
  warnings: string[];
}

async function listDir(dir: string): Promise<string[]> {
  try {
    return (await readdir(dir)).sort();
  } catch {
    return [];
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function readIfExists(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch {
    return null;
  }
}

/** Path relative to the content root, always with forward slashes. */
function rel(...parts: string[]): string {
  return posix.join(...parts);
}

export async function discoverContent(
  rootDir: string
): Promise<DiscoveredContent> {
  const issues: ContentIssue[] = [];
  const warnings: string[] = [];
  const categories: Category[] = [];
  const drafts: Category[] = [];
  const serviceDocuments: ServiceDocument[] = [];
  const places: DiscoveredPlace[] = [];
  const governmentListings: GovernmentListing[] = [];
  const categoryBySlug = new Map<string, string>();

  const collect = (error: unknown) => {
    if (error instanceof ContentValidationError) {
      issues.push(...error.issues);
    } else {
      issues.push({
        file: '(discovery)',
        field: '(document)',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  };

  for (const section of SECTIONS) {
    const sectionDir = join(rootDir, section);
    if (!(await isDirectory(sectionDir))) continue;

    for (const categorySlug of await listDir(sectionDir)) {
      const categoryDir = join(sectionDir, categorySlug);
      if (!(await isDirectory(categoryDir))) continue;

      const categoryRel = rel(section, categorySlug);
      const metadataRel = rel(section, categorySlug, 'category.yaml');
      const metadataRaw = await readIfExists(
        join(categoryDir, 'category.yaml')
      );

      if (!SLUG_PATTERN.test(categorySlug)) {
        issues.push({
          file: categoryRel,
          field: 'slug',
          message: `folder name "${categorySlug}" is not a valid slug`,
        });
      }

      let category: Category | null = null;
      const hasMetadata = metadataRaw !== null && !isEmptyYaml(metadataRaw);
      if (hasMetadata) {
        try {
          category = parseCategoryMetadata(metadataRaw, metadataRel, {
            section,
            folderSlug: categorySlug,
          });
        } catch (error) {
          collect(error);
        }
      }

      if (category) {
        const firstFile = categoryBySlug.get(categorySlug);
        if (firstFile) {
          issues.push({
            file: metadataRel,
            field: 'slug',
            message: `duplicate category slug "${categorySlug}" (already defined by ${firstFile})`,
          });
        } else {
          categoryBySlug.set(categorySlug, metadataRel);
        }
      }

      // --- section content -------------------------------------------------
      const dirEntries = await listDir(categoryDir);
      const markdownFiles = dirEntries.filter(name => name.endsWith('.md'));
      let contentCount = 0;

      if (section === 'services' || section === 'government') {
        const seenDocSlugs = new Map<string, string>();
        for (const name of markdownFiles) {
          const slug = name.slice(0, -'.md'.length);
          const file = rel(section, categorySlug, name);
          if (seenDocSlugs.has(slug)) {
            issues.push({
              file,
              field: 'slug',
              message: `duplicate document slug "${slug}" in category "${categorySlug}"`,
            });
            continue;
          }
          seenDocSlugs.set(slug, file);
          const raw = await readIfExists(join(categoryDir, name));
          if (raw === null) continue;
          try {
            serviceDocuments.push(
              parseServiceDocument(raw, {
                file,
                slug,
                categorySlug,
                section,
              })
            );
            contentCount += 1;
          } catch (error) {
            collect(error);
          }
        }
      }

      if (section === 'tourism') {
        const placesRaw = await readIfExists(join(categoryDir, 'places.yaml'));
        const placesRel = rel(section, categorySlug, 'places.yaml');
        let parsedPlaces: ReturnType<typeof parsePlaces> = [];
        if (placesRaw !== null && !isEmptyYaml(placesRaw)) {
          try {
            parsedPlaces = parsePlaces(placesRaw, placesRel);
          } catch (error) {
            collect(error);
          }
        }

        const bodies = new Map<string, string>();
        for (const name of markdownFiles) {
          const slug = name.slice(0, -'.md'.length);
          const raw = await readIfExists(join(categoryDir, name));
          if (raw !== null) bodies.set(slug, raw);
        }

        const seenPlaceSlugs = new Map<string, string>();
        for (const place of parsedPlaces) {
          if (seenPlaceSlugs.has(place.slug)) {
            issues.push({
              file: placesRel,
              field: 'slug',
              message: `duplicate place slug "${place.slug}" in category "${categorySlug}" (also at ${seenPlaceSlugs.get(place.slug)})`,
            });
            continue;
          }
          seenPlaceSlugs.set(place.slug, placesRel);
          const body = bodies.get(place.slug);
          places.push({
            ...place,
            categorySlug,
            file: placesRel,
            ...(body !== undefined ? { body } : {}),
          });
          contentCount += 1;
        }
        for (const slug of bodies.keys()) {
          if (!seenPlaceSlugs.has(slug)) {
            warnings.push(
              `${categoryRel}/${slug}.md: place body has no matching place entry in ${placesRel}; ignored`
            );
          }
        }
      }

      if (section === 'government') {
        const listingDirs = ['.'];
        for (const name of dirEntries) {
          if (await isDirectory(join(categoryDir, name))) {
            listingDirs.push(name);
          }
        }
        for (const sub of listingDirs) {
          const listingPath = join(categoryDir, sub, 'listing.yaml');
          const raw = await readIfExists(listingPath);
          if (raw === null || isEmptyYaml(raw)) continue;
          const file = rel(
            rootDir,
            section,
            categorySlug,
            ...(sub === '.' ? [] : [sub]),
            'listing.yaml'
          );
          try {
            const parsed = parseGovernmentListing(raw, file);
            const seenEntrySlugs = new Map<string, number>();
            let duplicate = false;
            parsed.entries.forEach((entry, index) => {
              const slug = (entry as { slug?: unknown }).slug;
              if (typeof slug === 'string') {
                if (seenEntrySlugs.has(slug)) {
                  issues.push({
                    file,
                    field: `entries[${index}].slug`,
                    message: `duplicate entry slug "${slug}" in listing (first at entries[${seenEntrySlugs.get(slug)}])`,
                  });
                  duplicate = true;
                } else {
                  seenEntrySlugs.set(slug, index);
                }
              }
            });
            if (!duplicate) {
              governmentListings.push({
                kind: parsed.kind,
                categorySlug,
                file,
                entries: parsed.entries,
              });
              contentCount += parsed.entries.length;
            }
          } catch (error) {
            collect(error);
          }
        }
      }

      // --- published vs draft ---------------------------------------------
      if (contentCount === 0) {
        if (category) {
          drafts.push(category);
          warnings.push(
            `${categoryRel}: empty category "${categorySlug}" has no published content; treated as an unpublished draft (no route)`
          );
        } else if (!hasMetadata && issues.length === 0) {
          warnings.push(
            `${categoryRel}: empty category folder with no metadata or content; treated as an unpublished draft`
          );
        }
      } else if (!hasMetadata) {
        issues.push({
          file: metadataRel,
          field: '(file)',
          message: `missing category metadata (category "${categorySlug}" has content but no category.yaml)`,
        });
      } else if (category) {
        categories.push(category);
      }
    }
  }

  if (issues.length > 0) throw new ContentValidationError(issues);

  return {
    categories,
    serviceDocuments,
    places,
    governmentListings,
    drafts,
    warnings,
  };
}
