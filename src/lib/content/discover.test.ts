import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ContentValidationError, discoverContent } from './index';

const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));

async function discoverError(name: string): Promise<ContentValidationError> {
  try {
    await discoverContent(fixture(name));
  } catch (error) {
    expect(error).toBeInstanceOf(ContentValidationError);
    return error as ContentValidationError;
  }
  expect.unreachable(`expected ${name} to fail validation`);
}

describe('discoverContent on the valid fixture site', () => {
  it('discovers categories from colocated metadata with no registration', async () => {
    const content = await discoverContent(fixture('valid'));

    expect(content.warnings).toEqual([]);
    expect(content.categories.map(c => c.slug).sort()).toEqual([
      'barangays',
      'beaches-resorts',
      'business',
      'elected-officials',
      'hotels-lodging',
      'hotlines',
      'legislative',
      'municipal-offices',
    ]);
    expect(content.categories.find(c => c.slug === 'business')).toMatchObject({
      section: 'services',
      icon: 'Building2',
    });
  });

  it('discovers service documents with extracted title and description', async () => {
    const content = await discoverContent(fixture('valid'));

    expect(content.serviceDocuments.map(d => d.slug).sort()).toEqual([
      'renew-your-business-permit',
      'secure-a-business-permit',
      'submit-an-ordinance',
    ]);
    const doc = content.serviceDocuments.find(
      d => d.slug === 'secure-a-business-permit'
    );
    expect(doc?.description).toContain('required to secure');
    // The government nested legislative listing is not a category or
    // document: services keeps the legislative slug (T4 resolution).
    expect(
      content.categories.filter(c => c.slug === 'legislative')
    ).toHaveLength(1);
  });

  it('discovers places per category, allowing the same slug in two categories', async () => {
    const content = await discoverContent(fixture('valid'));

    const birminghams = content.places.filter(
      p => p.slug === 'birmingham-hotel'
    );
    expect(birminghams.map(p => p.categorySlug).sort()).toEqual([
      'beaches-resorts',
      'hotels-lodging',
    ]);
  });

  it('attaches an optional Markdown body to a place', async () => {
    const content = await discoverContent(fixture('valid'));

    const caba = content.places.find(p => p.slug === 'caba-beach');
    expect(caba?.body).toContain('longer optional body');
    const birmingham = content.places.find(
      p => p.slug === 'birmingham-hotel' && p.categorySlug === 'beaches-resorts'
    );
    expect(birmingham?.body).toBeUndefined();
  });

  it('discovers government listings including nested elected-officials listings', async () => {
    const content = await discoverContent(fixture('valid'));

    expect(content.governmentListings.map(l => l.kind).sort()).toEqual([
      'barangay',
      'executive',
      'hotline',
      'legislative',
      'municipal-office',
    ]);
    const executive = content.governmentListings.find(
      l => l.kind === 'executive'
    );
    expect(executive?.categorySlug).toBe('elected-officials');
    expect(executive?.entries).toHaveLength(1);
  });
});

describe('discoverContent validation failures', () => {
  it('fails on the historical legislative category slug collision', async () => {
    const error = await discoverError('duplicate-category');
    const message = error.message;

    expect(message).toContain('legislative');
    expect(message).toContain('services/legislative/category.yaml');
    expect(message).toContain('government/legislative/category.yaml');
    expect(error.issues[0]?.field).toBe('slug');
  });

  it('fails on a duplicate place slug within one category', async () => {
    const error = await discoverError('duplicate-place');

    expect(error.message).toContain('caba-beach');
    expect(error.message).toContain('places.yaml');
  });

  it('fails on a duplicate official slug within a listing', async () => {
    const error = await discoverError('duplicate-official');

    expect(error.message).toContain('office-of-the-mayor');
    expect(error.message).toContain('listing.yaml');
  });

  it('fails on missing required fields, naming each file and field', async () => {
    const error = await discoverError('missing-required');
    const text = error.issues.map(i => `${i.file} ${i.field}`).join('\n');

    expect(text).toContain('tourism/beaches-resorts/places.yaml');
    expect(text).toContain('barangay');
    expect(text).toContain('services/business/category.yaml');
    expect(text).toContain('icon');
  });

  it('fails when empty-string and null descriptions count as missing', async () => {
    const error = await discoverError('empty-description');

    expect(error.issues).toHaveLength(3);
    for (const issue of error.issues) {
      expect(issue.file).toContain('cafes-dining/places.yaml');
      expect(issue.field).toContain('description');
    }
  });

  it('fails on an unknown icon with no silent fallback', async () => {
    const error = await discoverError('unknown-icon');

    expect(error.message).toContain('NotARealIconXYZ');
    expect(error.message).toContain('category.yaml');
  });

  it('fails on malformed optional URLs', async () => {
    const error = await discoverError('malformed-url');
    const text = error.issues.map(i => `${i.file} ${i.field}`).join('\n');

    expect(text).toContain('mapsUrl');
    expect(text).toContain('socialUrl');
  });

  it('fails naming the file when YAML cannot be parsed', async () => {
    const error = await discoverError('malformed-yaml');

    expect(error.message).toContain('services/business/category.yaml');
  });

  it('fails when a category with documents has no metadata file', async () => {
    const error = await discoverError('missing-metadata');

    expect(error.message).toContain('services/business');
    expect(error.message).toContain('category.yaml');
  });
});

describe('discoverContent empty categories', () => {
  it('treats empty categories as unpublished drafts with warnings, not errors', async () => {
    const content = await discoverContent(fixture('empty-category'));

    expect(content.categories).toEqual([]);
    expect(content.drafts.map(d => d.slug).sort()).toEqual([
      'activities-recreation',
      'environment',
    ]);
    expect(content.warnings.length).toBeGreaterThanOrEqual(2);
    expect(content.warnings.join('\n')).toContain('environment');
    expect(content.warnings.join('\n')).toContain('activities-recreation');
  });
});
