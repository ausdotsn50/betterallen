# Content layer (T3, #29)

Colocated, single-source content per ADR-0005. T4 (#30) migrated the
real `content/` tree onto this layer (see
`docs/content-migration-parity.md` and `migrated-content.test.ts`);
wiring discovery into page rendering is T6's job.

## File layout (zero registration points)

Adding content never touches code, a loader, or a registry:

```
content/
  services/<category>/category.yaml    # name, description, icon
  services/<category>/*.md             # one Service Document per file
  tourism/<category>/category.yaml
  tourism/<category>/places.yaml       # { places: [...] }
  tourism/<category>/<place>.md        # optional Place body
  government/<category>/category.yaml
  government/<category>/listing.yaml   # { kind, entries: [...] }
  government/<category>/<sub>/listing.yaml
                                       # nested listing, e.g.
                                       # elected-officials/legislative
```

The Category slug is the folder name. A `slug:` field in
`category.yaml` is allowed only when it agrees with the folder.

## Required vs optional fields

Required fields must be present and non-empty. `null`, `''`, and
whitespace-only values count as missing and fail the build with an
error naming the file and field. Optional fields may be omitted,
`null`, or blank; they normalize to `undefined` and are not rendered.
Objects are strict — an unknown field (a typo like `mapUrl`) fails.

- **Category metadata**: `name`, `description`, `icon` required;
  `slug`, `color` optional. The legacy registry alias `category`
  is accepted as `name` by the parser during migration.
- **Place**: `name`, `slug`, non-empty `description`, `barangay`,
  `image` required; `mapsUrl`, `contact`, `socialUrl`, `featured`,
  `preview` optional. Legacy `category`/`categoryColor` are stripped
  by the parser (derived from the folder). `mapsUrl`/`socialUrl` must
  be valid http(s) URLs with no quotes or spaces.
- **Service Document**: parsed from Markdown — title = first heading,
  description = first paragraph after it (both required). Slug and
  category come from the file location. (The legacy regex for
  description never matched due to a missing multiline flag; the
  remark parser implements the intended rule.)
- **Government Listing** entries, by `kind`:
  - `executive`: `name`, `role` required; `slug`, `office`, `address`,
    `contact`, `website`, `isElected`, `personId`, `photo`, `bio`
    optional.
  - `legislative`: `name`, `position` required; `photo`, `term`,
    `contact`, `website`, `personId`, `sb_role`, `committee_chair`,
    `committee_vice_chair`, `committee_member` optional.
  - `municipal-office`: `slug`, `office_name` required; `address`,
    `trunkline`, `website`, `department_head` optional.
  - `barangay`: `slug`, `barangay_name` required; `address`,
    `trunkline`, `website`, `officials` optional (an official's
    `name`/`contact`/`email` may be omitted).
  - `hotline`: `name`, `slug`, `number` required; `icon` optional.

Icons are validated against the canonical `lucide-react` icon names
(`src/lib/content/icons.ts`, build-time only). Unknown icons fail the
build; there is no silent fallback.

## Slug uniqueness

- **Categories: unique across the whole site.** The historical
  `legislative` collision (services Category vs government councilors
  listing) fails validation. Resolution (T4): services keeps the
  slug; councilors stay a nested listing under `elected-officials`,
  never a top-level Category.
- **Places and documents: unique within their Category only.** Their
  URLs are category-scoped (`/tourism/{category}/{place}`), so the
  same place slug in two tourism Categories (e.g.
  `birmingham-hotel`) remains legal and preserves both URLs.
- Government entry slugs are unique within their listing file.

## Empty categories are drafts

A Category with valid metadata but zero documents/places/entries is
an unpublished draft: excluded from `categories`, listed in
`drafts`, and reported in `warnings` — never an error, never a route.

## API

- `discoverContent(rootDir)` — walk a content root; returns
  `{ categories, serviceDocuments, places, governmentListings, drafts,
warnings }` or throws `ContentValidationError` collecting every
  issue (`file: field: message`) across all files.
- `parseCategoryMetadata`, `parsePlaces`, `parseGovernmentListing`,
  `parseServiceDocument`, `parseMarkdownDocument` — single-file
  parsers used by discovery and available to T4/T6.
- Zod schemas (`placeSchema`, `categoryMetadataSchema`, …) in
  `schemas.ts` for direct use (e.g. Astro content collections).

Fixtures live in `fixtures/` (one directory per failure case plus a
`valid` mini-site) and are exercised by `discover.test.ts`,
`schemas.test.ts`, and `markdown.test.ts`.
