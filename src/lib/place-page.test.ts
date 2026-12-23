import { describe, expect, it } from 'vitest';
import { phoneHref, placeJsonLd, relatedPlaces } from './place-page';

const place = (slug: string, categorySlug: string, barangay: string) => ({
  slug,
  categorySlug,
  barangay,
});

describe('relatedPlaces', () => {
  const own = place('caba', 'beaches', 'Cabacungan');
  const nearBeach = place('near-beach', 'beaches', 'Cabacungan');
  const nearRock = place('near-rock', 'nature', 'Cabacungan');
  const nearCafe = place('near-cafe', 'cafes', 'Cabacungan');
  const farBeach = place('far-beach', 'beaches', 'Tasvilla');
  const farCafe = place('far-cafe', 'cafes', 'Looc');

  it('shows the same barangay when it has enough, other Categories first', () => {
    expect(
      relatedPlaces(own, [own, farBeach, nearBeach, nearRock, nearCafe])
    ).toEqual({ nearby: true, places: [nearRock, nearCafe, nearBeach] });
  });

  it('falls back to the same Category, then the same barangay', () => {
    expect(
      relatedPlaces(own, [farCafe, nearRock, own, farBeach, nearBeach])
    ).toEqual({ nearby: false, places: [nearBeach, farBeach, nearRock] });
  });

  it('shows a Place that is in two Categories once', () => {
    const twice = [
      place('resort', 'beaches', 'Looc'),
      place('resort', 'hotels', 'Looc'),
      place('caba', 'hotels', 'Cabacungan'),
    ];
    expect(relatedPlaces(own, twice).places).toEqual([twice[0]]);
  });
});

it('makes a phone link without spaces', () => {
  expect(phoneHref('0966 185 3693')).toBe('tel:09661853693');
});

describe('placeJsonLd', () => {
  const json = (categorySlug: string, description = 'Good food.') =>
    placeJsonLd(
      {
        ...place('bobbys', categorySlug, 'Sabang II'),
        name: "Bobby's",
        description,
        image: './images/a.jpg',
        file: 'places.yaml',
      },
      {
        path: '/tourism/cafes-dining/bobbys',
        image: '/_astro/a.jpg',
        trail: [{ label: 'Home', href: '/' }, { label: "Bobby's" }],
      }
    );

  it('describes the Place and its breadcrumbs with full addresses', () => {
    const [entry, crumbs] = JSON.parse(json('cafes-dining'))['@graph'];
    expect(entry).toMatchObject({
      '@type': 'FoodEstablishment',
      name: "Bobby's",
      url: 'https://betterallen.org/tourism/cafes-dining/bobbys',
      image: 'https://betterallen.org/_astro/a.jpg',
      address: { streetAddress: 'Barangay Sabang II' },
    });
    // Data that we do not have is left out.
    expect(entry).not.toHaveProperty('telephone');
    expect(crumbs.itemListElement[1]).toMatchObject({
      position: 2,
      name: "Bobby's",
      item: 'https://betterallen.org/tourism/cafes-dining/bobbys',
    });
  });

  it('uses TouristAttraction for a Category that it does not know', () => {
    expect(JSON.parse(json('new'))['@graph'][0]['@type']).toBe(
      'TouristAttraction'
    );
  });

  it('cannot end its script element', () => {
    expect(json('new', '</script>')).not.toContain('</script>');
  });
});
