import { describe, expect, it } from 'vitest';
import {
  ContentValidationError,
  isAllowedIcon,
  parseCategoryMetadata,
  parseGovernmentListing,
  parsePlaces,
} from './index';

const categoryFile = 'services/business/category.yaml';
const placesFile = 'tourism/cafes-dining/places.yaml';

describe('icon allowlist', () => {
  it('allows icons used by current content', () => {
    for (const icon of [
      'Heart',
      'GraduationCap',
      'Building2',
      'Wheat',
      'Hotel',
      'Waves',
      'TreePine',
      'Landmark',
      'ShieldAlert',
      'PhilippinePeso',
    ]) {
      expect(isAllowedIcon(icon), icon).toBe(true);
    }
  });

  it('rejects unknown and empty icon names', () => {
    expect(isAllowedIcon('NotARealIconXYZ')).toBe(false);
    expect(isAllowedIcon('')).toBe(false);
    expect(isAllowedIcon('heart')).toBe(false);
  });
});

describe('parseCategoryMetadata', () => {
  it('parses name, description, and icon; slug comes from the folder', () => {
    const category = parseCategoryMetadata(
      'name: Business and Livelihood\ndescription: Permits in Allen.\nicon: Building2\n',
      categoryFile,
      { section: 'services', folderSlug: 'business' }
    );

    expect(category).toMatchObject({
      name: 'Business and Livelihood',
      description: 'Permits in Allen.',
      icon: 'Building2',
      slug: 'business',
      section: 'services',
    });
  });

  it('fails naming file and field when icon is missing', () => {
    expect(() =>
      parseCategoryMetadata(
        'name: Business\ndescription: Permits.\n',
        categoryFile,
        { section: 'services', folderSlug: 'business' }
      )
    ).toThrow(/business\/category\.yaml.*icon/);
  });

  it('fails on an unknown icon instead of falling back silently', () => {
    expect(() =>
      parseCategoryMetadata(
        'name: Business\ndescription: Permits.\nicon: BogusIcon\n',
        categoryFile,
        { section: 'services', folderSlug: 'business' }
      )
    ).toThrow(/category\.yaml.*icon.*BogusIcon/);
  });

  it('treats an empty-string name as missing', () => {
    expect(() =>
      parseCategoryMetadata(
        "name: ''\ndescription: Permits.\nicon: Building2\n",
        categoryFile,
        { section: 'services', folderSlug: 'business' }
      )
    ).toThrow(/category\.yaml.*name/);
  });

  it('rejects a slug field that disagrees with the folder', () => {
    expect(() =>
      parseCategoryMetadata(
        'name: Business\ndescription: Permits.\nicon: Building2\nslug: other\n',
        categoryFile,
        { section: 'services', folderSlug: 'business' }
      )
    ).toThrow(/category\.yaml.*slug/);
  });

  it('accepts the legacy category field as the display name', () => {
    const category = parseCategoryMetadata(
      'category: Business\ndescription: Permits.\nicon: Building2\ntype: service\n',
      categoryFile,
      { section: 'services', folderSlug: 'business' }
    );

    expect(category.name).toBe('Business');
  });
});

describe('parsePlaces', () => {
  const validPlace = `
name: Caba Beach
slug: caba-beach
description: A beachfront resort in Allen.
barangay: Cabacungan
image: /images/caba.jpg
`;

  it('parses required fields and normalizes null optionals to omitted', () => {
    const places = parsePlaces(
      `places:\n  - ${validPlace.trim().replace(/\n/g, '\n    ')}\n    contact: null\n    mapsUrl: null\n`,
      placesFile
    );

    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({
      name: 'Caba Beach',
      slug: 'caba-beach',
      barangay: 'Cabacungan',
    });
    expect(places[0]?.contact).toBeUndefined();
    expect(places[0]?.mapsUrl).toBeUndefined();
  });

  it('fails naming file and field when a required field is absent', () => {
    expect(() =>
      parsePlaces(
        'places:\n  - name: Caba Beach\n    slug: caba-beach\n    description: Nice.\n    image: /images/caba.jpg\n',
        placesFile
      )
    ).toThrow(/places\.yaml.*barangay/);
  });

  it('treats null, empty, and whitespace descriptions as missing', () => {
    for (const description of ['', "''", "'   '"]) {
      expect(() =>
        parsePlaces(
          `places:\n  - name: X\n    slug: x\n    description: ${description}\n    barangay: Y\n    image: /images/x.jpg\n`,
          placesFile
        )
      ).toThrow(/places\.yaml.*description/);
    }
  });

  it('fails on the malformed Tarangban mapsUrl with a trailing quote', () => {
    expect(() =>
      parsePlaces(
        'places:\n  - name: Tarangban Peak\n    slug: tarangban-peak\n    description: A peak.\n    barangay: Kinaguitman\n    image: /images/t.jpg\n    mapsUrl: "https://maps.app.goo.gl/aE66KaU68qwJgWed8\'"\n',
        placesFile
      )
    ).toThrow(/places\.yaml.*mapsUrl/);
  });

  it('fails on a non-URL optional socialUrl', () => {
    expect(() =>
      parsePlaces(
        'places:\n  - name: X\n    slug: x\n    description: Nice.\n    barangay: Y\n    image: /images/x.jpg\n    socialUrl: not a url\n',
        placesFile
      )
    ).toThrow(/places\.yaml.*socialUrl/);
  });

  it('strips legacy category and categoryColor derived fields', () => {
    const places = parsePlaces(
      'places:\n  - name: X\n    slug: x\n    description: Nice.\n    barangay: Y\n    image: /images/x.jpg\n    category: Beaches\n    categoryColor: bg-sky-100\n',
      placesFile
    );

    expect(places[0]?.slug).toBe('x');
  });

  it('rejects unknown fields so typos fail the build', () => {
    expect(() =>
      parsePlaces(
        'places:\n  - name: X\n    slug: x\n    description: Nice.\n    barangay: Y\n    image: /images/x.jpg\n    mapUrl: https://example.com\n',
        placesFile
      )
    ).toThrow(/places\.yaml.*mapUrl/);
  });

  it('rejects a non-slug place slug', () => {
    expect(() =>
      parsePlaces(
        'places:\n  - name: X\n    slug: "Bad Slug!"\n    description: Nice.\n    barangay: Y\n    image: /images/x.jpg\n',
        placesFile
      )
    ).toThrow(/places\.yaml.*slug/);
  });

  it('accepts an empty places list as an empty (draft) category', () => {
    expect(parsePlaces('places:\n', placesFile)).toEqual([]);
  });
});

describe('parseGovernmentListing', () => {
  it('parses executive entries with optional photo, contact, and bio', () => {
    const listing = parseGovernmentListing(
      'kind: executive\nentries:\n  - slug: office-of-the-mayor\n    name: Katrina Mae E. Suan\n    role: Mayor\n    contact: null\n    photo: /images/officials/katrina-suan.jpg\n',
      'government/elected-officials/executive/listing.yaml'
    );

    expect(listing.kind).toBe('executive');
    expect(listing.entries[0]).toMatchObject({
      slug: 'office-of-the-mayor',
      name: 'Katrina Mae E. Suan',
      role: 'Mayor',
    });
  });

  it('fails naming file and field when an official has no name', () => {
    expect(() =>
      parseGovernmentListing(
        'kind: executive\nentries:\n  - slug: x\n    role: Mayor\n',
        'government/elected-officials/executive/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*name/);
  });

  it('parses barangay officials with null names as omitted', () => {
    const listing = parseGovernmentListing(
      'kind: barangay\nentries:\n  - slug: barangay-x\n    barangay_name: X\n    officials:\n      - role: SK Chairperson\n        name: null\n        contact: null\n',
      'government/barangays/listing.yaml'
    );

    expect(listing.kind).toBe('barangay');
    const entry = listing.entries[0] as {
      officials?: { role: string; name?: string }[];
    };
    expect(entry.officials?.[0]?.role).toBe('SK Chairperson');
    expect(entry.officials?.[0]?.name).toBeUndefined();
  });

  it('rejects an unknown listing kind naming the file', () => {
    expect(() =>
      parseGovernmentListing(
        'kind: mystery\nentries: []\n',
        'government/x/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*kind/);
  });

  it('rejects malformed website URLs on officials', () => {
    expect(() =>
      parseGovernmentListing(
        'kind: executive\nentries:\n  - slug: x\n    name: A Person\n    role: Mayor\n    website: "https://example.com/a\'b"\n',
        'government/elected-officials/executive/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*website/);
  });

  it('validates hotline icons against the allowlist', () => {
    expect(() =>
      parseGovernmentListing(
        'kind: hotline\nentries:\n  - name: Police\n    slug: allen-mps\n    icon: BogusIcon\n    number: "0916"\n',
        'government/hotlines/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*icon/);
    expect(() =>
      parseGovernmentListing(
        'kind: hotline\nentries:\n  - name: Police\n    slug: allen-mps\n    icon: ShieldAlert\n    number: "0916"\n',
        'government/hotlines/listing.yaml'
      )
    ).not.toThrow();
  });

  it('requires an explicit kind instead of inferring it from entries', () => {
    expect(() =>
      parseGovernmentListing(
        'entries:\n  - name: A Person\n    role: Mayor\n',
        'government/elected-officials/executive/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*kind/);
  });

  it('does not accept legacy officials/places/hotlines keys for entries', () => {
    expect(() =>
      parseGovernmentListing(
        'kind: executive\nofficials:\n  - name: A Person\n    role: Mayor\n',
        'government/elected-officials/executive/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*entries/);
  });

  it('validates the optional municipal office icon', () => {
    const listing = parseGovernmentListing(
      'kind: municipal-office\nentries:\n  - slug: municipal-health-office\n    office_name: MUNICIPAL HEALTH OFFICE\n    icon: Stethoscope\n',
      'government/municipal-offices/listing.yaml'
    );
    expect(listing.entries[0]).toMatchObject({ icon: 'Stethoscope' });
    expect(() =>
      parseGovernmentListing(
        'kind: municipal-office\nentries:\n  - slug: municipal-health-office\n    office_name: MUNICIPAL HEALTH OFFICE\n    icon: BogusIcon\n',
        'government/municipal-offices/listing.yaml'
      )
    ).toThrow(/listing\.yaml.*icon/);
  });

  it('throws ContentValidationError carrying file and field', () => {
    try {
      parsePlaces('places:\n  - slug: x\n', placesFile);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ContentValidationError);
      const issues = (error as ContentValidationError).issues;
      expect(issues.length).toBeGreaterThan(0);
      expect(issues[0]?.file).toBe(placesFile);
      expect(issues[0]?.field).toBeTruthy();
    }
  });
});
