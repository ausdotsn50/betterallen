/**
 * T4 (#30) acceptance: the migrated, colocated `content/` tree passes
 * T3 discovery validation with zero errors, keeps every pre-migration
 * Service Document / Place / Government Listing at its established
 * URL slug, and resolves the known pre-migration defects (empty cafe
 * descriptions, Tarangban's malformed mapsUrl, councilor photos
 * pointing at files that never existed).
 *
 * Expected counts/slugs below come from the pre-migration tree
 * (the src/data registries plus the old per-category index files), not
 * from the migrated tree.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { discoverContent } from './index';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const contentRoot = join(repoRoot, 'content');

const EXPECTED_DOC_COUNTS: Record<string, number> = {
  'agriculture-fisheries': 7,
  business: 7,
  'civil-registry': 7,
  'disaster-preparedness': 3,
  education: 1,
  employment: 18,
  environment: 0,
  'garbage-waste-disposal': 2,
  'health-services': 16,
  'housing-land-use': 0,
  'infrastructure-public-works': 3,
  legislative: 1,
  'social-welfare': 11,
  'tax-revenue': 15,
  tourism: 5,
};

const EXPECTED_PLACES: Array<[string, string]> = [
  ['beaches-resorts', 'caba-beach'],
  ['beaches-resorts', 'birmingham-hotel'],
  ['beaches-resorts', 'uma'],
  ['beaches-resorts', 'domina-andrea-beach-club'],
  ['beaches-resorts', 'imaga-rest-house'],
  ['beaches-resorts', 'ba-tonying-beach-resort'],
  ['beaches-resorts', 'bantayan-resort'],
  ['beaches-resorts', 'buenos-diaz'],
  ['cafes-dining', 'jamies-kain'],
  ['cafes-dining', 'bobbys-cafe'],
  ['cafes-dining', 'marias-garden'],
  ['cafes-dining', 'marias-kitchen'],
  ['cafes-dining', 'edwards-hill'],
  ['cafes-dining', 'rams-food-haus'],
  ['cafes-dining', 'hungry-hurry'],
  ['cafes-dining', 'sarahs'],
  ['cafes-dining', 'ngrande'],
  ['cafes-dining', 'reaprap'],
  ['cafes-dining', 'sigad'],
  ['cafes-dining', 'mango-corner'],
  ['cafes-dining', 'park-zone'],
  ['cafes-dining', 'don-macchiatos'],
  ['hotels-lodging', 'mamori-hotel'],
  ['hotels-lodging', 'birmingham-hotel'],
  ['nature-outdoor', 'punta-rock-formation'],
  ['nature-outdoor', 'tarangban-peak'],
  ['nature-outdoor', 'kinaguitman-falls'],
  ['cultural-heritage', 'allen-heritage-museum'],
];

function* walkYaml(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walkYaml(path);
    else if (entry.endsWith('.yaml')) yield path;
  }
}

describe('migrated content/ tree (T4)', () => {
  it('passes discoverContent validation with zero errors', async () => {
    const content = await discoverContent(contentRoot);
    expect(content.categories.length).toBeGreaterThan(0);
  });

  it('keeps activities-recreation, environment, housing-land-use as drafts', async () => {
    const content = await discoverContent(contentRoot);

    expect(content.drafts.map(d => d.slug).sort()).toEqual([
      'activities-recreation',
      'environment',
      'housing-land-use',
    ]);
    for (const slug of [
      'activities-recreation',
      'environment',
      'housing-land-use',
    ]) {
      expect(content.warnings.join('\n')).toContain(slug);
      expect(content.categories.map(c => c.slug)).not.toContain(slug);
    }
  });

  it('publishes 13 services, 5 tourism, and 4 government categories', async () => {
    const content = await discoverContent(contentRoot);
    const bySection = (section: string) =>
      content.categories.filter(c => c.section === section).length;

    expect(bySection('services')).toBe(13);
    expect(bySection('tourism')).toBe(5);
    expect(bySection('government')).toBe(4);
  });

  it('keeps all 96 service documents at their pre-migration slugs', async () => {
    const content = await discoverContent(contentRoot);

    expect(content.serviceDocuments).toHaveLength(96);
    for (const [category, count] of Object.entries(EXPECTED_DOC_COUNTS)) {
      expect(
        content.serviceDocuments.filter(d => d.categorySlug === category)
      ).toHaveLength(count);
    }
    expect(content.serviceDocuments.map(d => d.slug)).toContain(
      'submit-an-ordinance-or-resolution-for-approval'
    );
  });

  it('keeps all 28 places, clean of legacy category/categoryColor', async () => {
    const content = await discoverContent(contentRoot);

    expect(content.places).toHaveLength(28);
    expect(
      content.places.map(p => `${p.categorySlug}/${p.slug}`).sort()
    ).toEqual(EXPECTED_PLACES.map(([c, s]) => `${c}/${s}`).sort());
    for (const yamlPath of walkYaml(join(contentRoot, 'tourism'))) {
      const raw = readFileSync(yamlPath, 'utf8');
      expect(raw, yamlPath).not.toContain('categoryColor');
      expect(raw, yamlPath).not.toMatch(/\bcategory:/);
    }
  });

  it('supplies the three missing café descriptions and keeps Buenos Diaz', async () => {
    const content = await discoverContent(contentRoot);
    const bySlug = (slug: string) => content.places.find(p => p.slug === slug);

    for (const slug of ['mango-corner', 'park-zone', 'don-macchiatos']) {
      expect(bySlug(slug)?.description.trim().length).toBeGreaterThan(0);
    }
    expect(bySlug('buenos-diaz')?.description).toContain('beachside');
  });

  it('cleans the malformed Tarangban mapsUrl', async () => {
    const content = await discoverContent(contentRoot);
    const tarangban = content.places.find(p => p.slug === 'tarangban-peak');

    expect(tarangban?.mapsUrl).toBe(
      'https://maps.app.goo.gl/aE66KaU68qwJgWed8'
    );
  });

  it('resolves every colocated local place image to a file in the tree', async () => {
    const content = await discoverContent(contentRoot);

    for (const place of content.places) {
      if (place.image.startsWith('http')) continue;
      const categoryDir = join(contentRoot, 'tourism', place.categorySlug);
      const resolved = join(categoryDir, place.image);
      expect(existsSync(resolved), `${place.slug}: ${place.image}`).toBe(true);
    }
  });

  it('has no phone number in a Service Document (removed for the LGU)', async () => {
    const { serviceDocuments } = await discoverContent(contentRoot);
    const withNumber = serviceDocuments.filter(({ file }) =>
      /Contact Number|(?:\+63|\b0)[\s()-]*9(?:[\s()-]*\d){8,}/.test(
        readFileSync(join(contentRoot, file), 'utf8')
      )
    );
    expect(withNumber.map(doc => doc.file)).toEqual([]);
  });

  it('keeps government listings: 2 executive, 10 legislative, 21 offices, 20 barangays, 9 hotlines', async () => {
    const content = await discoverContent(contentRoot);
    const byKind = (kind: string) =>
      content.governmentListings.filter(l => l.kind === kind);

    expect(byKind('executive')).toHaveLength(1);
    expect(byKind('executive')[0]?.entries).toHaveLength(2);
    expect(byKind('executive')[0]?.categorySlug).toBe('elected-officials');
    expect(byKind('legislative')).toHaveLength(1);
    expect(byKind('legislative')[0]?.entries).toHaveLength(10);
    expect(byKind('legislative')[0]?.categorySlug).toBe('elected-officials');
    expect(byKind('municipal-office')[0]?.entries).toHaveLength(21);
    expect(byKind('barangay')[0]?.entries).toHaveLength(20);
    expect(byKind('hotline')[0]?.entries).toHaveLength(9);
  });

  it('resolves the legislative collision: services owns the slug, councilors stay nested', async () => {
    const content = await discoverContent(contentRoot);
    const legislatives = content.categories.filter(
      c => c.slug === 'legislative'
    );

    expect(legislatives).toHaveLength(1);
    expect(legislatives[0]?.section).toBe('services');
  });

  it('omits non-existent councilor photos and keeps executive photos on disk', async () => {
    const content = await discoverContent(contentRoot);
    const legislative = content.governmentListings.find(
      l => l.kind === 'legislative'
    );
    const executive = content.governmentListings.find(
      l => l.kind === 'executive'
    );

    for (const entry of legislative?.entries ?? []) {
      expect((entry as { photo?: string }).photo).toBeUndefined();
    }
    const execDir = join(contentRoot, 'government/elected-officials/executive');
    for (const entry of executive?.entries ?? []) {
      const photo = (entry as { photo?: string }).photo;
      expect(photo, 'executive photo').toBeTruthy();
      expect(existsSync(join(execDir, photo as string))).toBe(true);
    }
  });

  it('deletes the obsolete registries and every legacy index.yaml', () => {
    for (const registry of ['services', 'government', 'tourism']) {
      expect(
        existsSync(join(repoRoot, `src/data/${registry}.yaml`)),
        `src/data/${registry}.yaml`
      ).toBe(false);
    }
    const legacyIndexes: string[] = [];
    const collect = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry);
        if (statSync(path).isDirectory()) collect(path);
        else if (entry === 'index.yaml') legacyIndexes.push(path);
      }
    };
    collect(contentRoot);
    expect(legacyIndexes).toEqual([]);
  });

  it('moves place/official images out of public/images/', () => {
    for (const moved of [
      'public/images/caba.jpg',
      'public/images/officials/katrina-suan.jpg',
    ]) {
      expect(existsSync(join(repoRoot, moved)), moved).toBe(false);
    }
    // Non-content site assets stay put.
    expect(existsSync(join(repoRoot, 'public/favicon-32x32.png'))).toBe(true);
    expect(existsSync(join(repoRoot, 'public/betterallen_navbar.webp'))).toBe(
      true
    );
  });
});
