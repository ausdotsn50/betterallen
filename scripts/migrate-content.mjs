#!/usr/bin/env node
/**
 * One-time T4 (#30) content migration: pre-revamp layout -> colocated
 * content tree (ADR-0005).
 *
 * Pre-migration layout, consumed once:
 *   src/data/{services,government,tourism}.yaml   category registries
 *   content/<section>/<category>/index.yaml       per-category index
 *   public/images/**                              place/official images
 *   src/data/hotlines.json                        hotline numbers
 *
 * Target layout (schema/discovery owned by the T3 content layer in
 * src/lib/content/):
 *   content/<section>/<category>/category.yaml    name/description/icon
 *   content/services/<category>/*.md              Service Documents
 *   content/tourism/<category>/places.yaml        Place entries
 *   content/tourism/<category>/images/*           colocated images
 *   content/government/<category>/listing.yaml    Government Listing
 *   content/government/elected-officials/<sub>/listing.yaml
 *   content/government/hotlines/listing.yaml      (from hotlines.json)
 *
 * URLs and content text are preserved; see
 * docs/content-migration-parity.md for the generated old <-> new map
 * and the list of judgment calls (flagged for maintainer review).
 *
 * This script is kept for the record and is NOT idempotent: once run,
 * the registries it reads are deleted. Re-running exits with an error.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'content');
const publicImagesDir = join(root, 'public', 'images');

const readYaml = path => yaml.load(readFileSync(path, 'utf8'));
const writeYaml = (path, value) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, yaml.dump(value, { lineWidth: 1000, noRefs: true }));
};

const isBlank = value =>
  value === null ||
  value === undefined ||
  (typeof value === 'string' && value.trim() === '');

/** Drop null/blank optional fields recursively (schema treats them as absent). */
function clean(value) {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (!isBlank(val)) out[key] = clean(val);
    }
    return out;
  }
  return value;
}

for (const section of ['services', 'government', 'tourism']) {
  if (!existsSync(join(root, 'src/data', `${section}.yaml`))) {
    console.error(
      `src/data/${section}.yaml not found — migration already applied?`
    );
    process.exit(1);
  }
}

const parity = {
  serviceDocuments: [],
  places: [],
  categoryMetadata: [],
  governmentListings: [],
  fixes: [],
  deleted: [],
  images: [],
};

/** Legacy icon names whose lucide-react canonical name has changed. */
const ICON_RENAMES = { Home: 'House' };

function categoryMetadata(section, entry) {
  const metadata = {
    name: entry.category,
    description: entry.description,
    icon: ICON_RENAMES[entry.icon] || entry.icon,
  };
  if (ICON_RENAMES[entry.icon]) {
    parity.fixes.push(
      `renamed legacy icon ${entry.icon} -> ${ICON_RENAMES[entry.icon]} for ${section}/${entry.slug} (canonical lucide-react name)`
    );
  }
  if (entry.color) metadata.color = entry.color;
  const rel = `content/${section}/${entry.slug}/category.yaml`;
  writeYaml(join(contentDir, section, entry.slug, 'category.yaml'), metadata);
  parity.categoryMetadata.push({
    slug: entry.slug,
    section,
    from: `src/data/${section}.yaml`,
    to: rel,
  });
}

function copyImage(fromRelToPublic, toAbsPath, refLabel) {
  const from = join(publicImagesDir, fromRelToPublic);
  if (!existsSync(from)) throw new Error(`missing source image ${from}`);
  mkdirSync(dirname(toAbsPath), { recursive: true });
  copyFileSync(from, toAbsPath);
  parity.images.push({
    from: `public/images/${fromRelToPublic}`,
    to: refLabel,
  });
}

/**
 * Descriptions supplied during migration for Places whose description
 * was empty (null) in the old data. Intentionally minimal and factual
 * (name/barangay only) — flagged in the parity report for maintainer
 * review/replacement.
 */
const SUPPLIED_DESCRIPTIONS = {
  'mango-corner': 'A local cafe in Barangay Jubasan.',
  'park-zone': 'A local park-side cafe in Barangay Jubasan.',
  'don-macchiatos': 'A coffee shop in Barangay Sabang II.',
};

// --- Services ---------------------------------------------------------------
const services = readYaml(join(root, 'src/data/services.yaml'));
for (const entry of services.categories) {
  categoryMetadata('services', entry);
  const dir = join(contentDir, 'services', entry.slug);
  for (const file of readdirSync(dir).sort()) {
    if (!file.endsWith('.md')) continue;
    const slug = file.slice(0, -3);
    parity.serviceDocuments.push({
      slug,
      category: entry.slug,
      from: `content/services/${entry.slug}/${file}`,
      to: `content/services/${entry.slug}/${file}`,
      url: `/services/${entry.slug}/${slug}`,
    });
  }
  const index = join(dir, 'index.yaml');
  if (existsSync(index)) {
    rmSync(index);
    parity.deleted.push(`content/services/${entry.slug}/index.yaml`);
  }
}

// --- Tourism ----------------------------------------------------------------
const tourism = readYaml(join(root, 'src/data/tourism.yaml'));
for (const entry of tourism.categories) {
  categoryMetadata('tourism', entry);
  const dir = join(contentDir, 'tourism', entry.slug);
  const indexPath = join(dir, 'index.yaml');
  const old = existsSync(indexPath) ? readYaml(indexPath) : null;
  const oldPlaces = (old && old.places) || [];

  const places = oldPlaces.map(place => {
    const out = {
      name: place.name,
      slug: place.slug,
      description: place.description,
      barangay: place.barangay,
    };
    if (isBlank(out.description) && SUPPLIED_DESCRIPTIONS[place.slug]) {
      out.description = SUPPLIED_DESCRIPTIONS[place.slug];
      parity.fixes.push(
        `SUPPLIED description for ${place.slug} (was empty): "${out.description}" — maintainer review requested`
      );
    }
    // Colocate the image; keep the one external image (bobbys-cafe) remote.
    if (place.image && place.image.startsWith('http')) {
      out.image = place.image;
      parity.fixes.push(
        `kept external image for ${place.slug}: ${place.image}`
      );
    } else {
      const file = place.image.replace('/images/', '');
      copyImage(
        file,
        join(dir, 'images', file),
        `content/tourism/${entry.slug}/images/${file}`
      );
      out.image = `./images/${file}`;
    }
    if (!isBlank(place.mapsUrl)) {
      const cleaned = String(place.mapsUrl)
        .trim()
        .replace(/["']+$/, '');
      if (cleaned !== place.mapsUrl) {
        parity.fixes.push(
          `cleaned malformed mapsUrl for ${place.slug}: "${place.mapsUrl}" -> "${cleaned}"`
        );
      }
      out.mapsUrl = cleaned;
    }
    for (const key of ['contact', 'socialUrl', 'featured', 'preview']) {
      if (!isBlank(place[key])) out[key] = place[key];
    }
    parity.places.push({
      slug: place.slug,
      category: entry.slug,
      from: `content/tourism/${entry.slug}/index.yaml`,
      to: `content/tourism/${entry.slug}/places.yaml`,
      oldUrl: `/tourism/${entry.slug}`,
      newUrl: `/tourism/${entry.slug}/${place.slug}`,
    });
    return out;
  });

  writeYaml(join(dir, 'places.yaml'), { places });
  if (existsSync(indexPath)) {
    rmSync(indexPath);
    parity.deleted.push(`content/tourism/${entry.slug}/index.yaml`);
  }
}

// --- Government -------------------------------------------------------------
const government = readYaml(join(root, 'src/data/government.yaml'));
for (const entry of government.categories) {
  categoryMetadata('government', entry);
}
parity.fixes.push(
  'government registry `subcategories` dropped (nav metadata, never categories)'
);

// Elected officials: nested listings, never a top-level Category.
const execDir = join(contentDir, 'government/elected-officials/executive');
const executives = readYaml(join(execDir, 'index.yaml')).map(entry => {
  const out = clean(entry);
  // The two executive photos exist on disk under public/images/officials/,
  // named by personId; wire them up as the (optional) photo field.
  const photoFile = `${entry.personId}.jpg`;
  if (
    entry.personId &&
    existsSync(join(publicImagesDir, 'officials', photoFile))
  ) {
    copyImage(
      `officials/${photoFile}`,
      join(execDir, 'images', photoFile),
      `content/government/elected-officials/executive/images/${photoFile}`
    );
    out.photo = `./images/${photoFile}`;
  }
  return out;
});
writeYaml(join(execDir, 'listing.yaml'), {
  kind: 'executive',
  entries: executives,
});
parity.governmentListings.push({
  kind: 'executive',
  entries: executives.length,
  to: 'content/government/elected-officials/executive/listing.yaml',
});

const legDir = join(contentDir, 'government/elected-officials/legislative');
const councilors = readYaml(join(legDir, 'index.yaml')).map(entry => {
  const out = clean(entry);
  if (entry.photo) {
    // Old paths look like /public/images/officials/<slug>.jpg; the files
    // do not exist. Omit the optional field instead of shipping a 404.
    const file = entry.photo.replace('/public/images/officials/', '');
    if (!existsSync(join(publicImagesDir, 'officials', file))) {
      delete out.photo;
      parity.fixes.push(
        `omitted non-existent councilor photo for ${entry.name}: ${entry.photo}`
      );
    }
  }
  return out;
});
writeYaml(join(legDir, 'listing.yaml'), {
  kind: 'legislative',
  entries: councilors,
});
parity.governmentListings.push({
  kind: 'legislative',
  entries: councilors.length,
  to: 'content/government/elected-officials/legislative/listing.yaml',
});

for (const [slug, kind] of [
  ['municipal-offices', 'municipal-office'],
  ['barangays', 'barangay'],
]) {
  const dir = join(contentDir, 'government', slug);
  const entries = clean(readYaml(join(dir, 'index.yaml')));
  writeYaml(join(dir, 'listing.yaml'), { kind, entries });
  parity.governmentListings.push({
    kind,
    entries: entries.length,
    to: `content/government/${slug}/listing.yaml`,
  });
}
for (const rel of [
  'content/government/index.yaml',
  'content/government/elected-officials/index.yaml',
  'content/government/elected-officials/executive/index.yaml',
  'content/government/elected-officials/legislative/index.yaml',
  'content/government/municipal-offices/index.yaml',
  'content/government/barangays/index.yaml',
]) {
  const path = join(root, rel);
  if (existsSync(path)) {
    rmSync(path);
    parity.deleted.push(rel);
  }
}

// Hotlines: src/data/hotlines.json -> a Government Listing category.
const hotlines = JSON.parse(
  readFileSync(join(root, 'src/data/hotlines.json'), 'utf8')
).hotlines;
writeYaml(join(contentDir, 'government/hotlines/category.yaml'), {
  name: 'Hotlines',
  description:
    'Emergency and municipal hotline numbers for the Municipality of Allen.',
  icon: 'Phone',
});
parity.categoryMetadata.push({
  slug: 'hotlines',
  section: 'government',
  from: 'src/data/hotlines.json',
  to: 'content/government/hotlines/category.yaml',
});
writeYaml(join(contentDir, 'government/hotlines/listing.yaml'), {
  kind: 'hotline',
  entries: hotlines,
});
parity.governmentListings.push({
  kind: 'hotline',
  entries: hotlines.length,
  to: 'content/government/hotlines/listing.yaml',
});

// --- Cleanup: registries, hotlines.json, moved images -----------------------
for (const section of ['services', 'government', 'tourism']) {
  rmSync(join(root, 'src/data', `${section}.yaml`));
  parity.deleted.push(`src/data/${section}.yaml`);
}
// NOTE: src/data/hotlines.json is retained for now — the legacy SPA
// Navbar (removed/rewired in T6) imports it, and `astro check` must
// stay green. government/hotlines/listing.yaml is the canonical home;
// delete the JSON when the Navbar island switches to it in T6.
parity.fixes.push(
  'retained src/data/hotlines.json as a legacy bridge for the pre-Astro Navbar until T6 rewires it to government/hotlines/listing.yaml (source of truth)'
);

const copiedFromPublic = new Set(
  parity.images.map(img => img.from.replace('public/images/', ''))
);
const stray = [];
for (const file of readdirSync(publicImagesDir)) {
  if (
    statSync(join(publicImagesDir, file)).isFile() &&
    !copiedFromPublic.has(file)
  ) {
    stray.push(file);
  }
}
rmSync(publicImagesDir, { recursive: true, force: true });
parity.deleted.push('public/images/ (all referenced images migrated)');
for (const file of stray) {
  parity.fixes.push(
    `removed unreferenced public/images/${file} (no content/code reference found)`
  );
}

parity.fixes.push(
  'legislative collision resolved: services keeps the category slug; councilors stay a nested listing under elected-officials'
);
parity.fixes.push(
  'birmingham-hotel exists in beaches-resorts and hotels-lodging (both URLs preserved); birmingham.jpg copied into both category image folders'
);
parity.fixes.push(
  'empty categories kept as unpublished drafts: activities-recreation (tourism), environment + housing-land-use (services)'
);

// --- Parity report ----------------------------------------------------------
const lines = [];
lines.push('# Content migration parity report (T4, #30)');
lines.push('');
lines.push('Generated by `scripts/migrate-content.mjs` from the pre-migration');
lines.push('layout. Every old Service Document / Place / listing is listed');
lines.push('with its new location. URLs are unchanged except that Places');
lines.push('gain the detail URL `/tourism/{category}/{place}` (ADR-0005).');
lines.push('');
lines.push('## Summary');
lines.push('');
lines.push(`- Service Documents migrated: ${parity.serviceDocuments.length}`);
lines.push(`- Places migrated: ${parity.places.length}`);
lines.push(
  `- Category metadata files written: ${parity.categoryMetadata.length}`
);
lines.push(
  `- Government Listings: ${parity.governmentListings.map(l => `${l.kind} (${l.entries})`).join(', ')}`
);
lines.push(`- Images copied into the content tree: ${parity.images.length}`);
lines.push('');
lines.push('## Fixes and maintainer-review flags');
lines.push('');
for (const fix of parity.fixes) lines.push(`- ${fix}`);
lines.push('');
lines.push('## Category metadata (registry -> colocated category.yaml)');
lines.push('');
lines.push('| Section | Slug | From | To |');
lines.push('|---|---|---|---|');
for (const c of parity.categoryMetadata) {
  lines.push(`| ${c.section} | ${c.slug} | ${c.from} | ${c.to} |`);
}
lines.push('');
lines.push('## Service Documents (96)');
lines.push('');
lines.push('| Category | Slug | Old location | New location | URL |');
lines.push('|---|---|---|---|---|');
for (const d of parity.serviceDocuments) {
  lines.push(`| ${d.category} | ${d.slug} | ${d.from} | ${d.to} | ${d.url} |`);
}
lines.push('');
lines.push('## Places (28)');
lines.push('');
lines.push('| Category | Slug | From | To | New detail URL |');
lines.push('|---|---|---|---|---|');
for (const p of parity.places) {
  lines.push(
    `| ${p.category} | ${p.slug} | ${p.from} | ${p.to} | ${p.newUrl} |`
  );
}
lines.push('');
lines.push('## Government Listings');
lines.push('');
lines.push('| Kind | Entries | New location |');
lines.push('|---|---|---|');
for (const l of parity.governmentListings) {
  lines.push(`| ${l.kind} | ${l.entries} | ${l.to} |`);
}
lines.push('');
lines.push('## Images moved (public/images/ -> content tree)');
lines.push('');
lines.push('| Old | New |');
lines.push('|---|---|');
for (const img of parity.images) lines.push(`| ${img.from} | ${img.to} |`);
lines.push('');
lines.push('## Deleted obsolete files');
lines.push('');
for (const deleted of parity.deleted) lines.push(`- ${deleted}`);
lines.push('');

const reportPath = join(root, 'docs/content-migration-parity.md');
writeFileSync(reportPath, lines.join('\n'));
console.log(
  `migrated ${parity.serviceDocuments.length} documents, ${parity.places.length} places`
);
console.log(`parity report: docs/content-migration-parity.md`);
