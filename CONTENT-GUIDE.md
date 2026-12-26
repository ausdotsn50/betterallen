# Content Guide — editing BetterAllen as a Maintainer

BetterAllen is a static website. There is no CMS and no admin
panel: **the files in this repository are the website content**. A
Maintainer edits files, commits them, and the site rebuilds. This
guide is the complete editing manual — you never need to touch
application code (`src/`) to publish content.

You can edit entirely in the GitHub web interface (no install), or
clone the repo and run `npm install && npm run dev` to preview
locally at `http://localhost:4321`.

## The content tree

Everything editable lives under `content/`, one folder per
**Category** (a named grouping inside Services, Government, or
Tourism such as `business` or `beaches-resorts`):

```
content/
├── services/<category>/        # Service Documents (.md files)
├── tourism/<category>/         # Places (places.yaml entries)
├── government/<category>/      # Government Listings (listing.yaml)
├── about/allen.yaml            # /about/allen page data
├── about/bettergov.yaml        # /about/bettergov page data
└── home/popular-services.json  # home page "popular services" tiles
```

The folder name is the Category's slug (URL part) and must be
unique across the whole site — `content/services/legislative/` and
a hypothetical `content/government/legislative/` cannot both
exist. Files are discovered automatically: **adding a folder or a
file is publishing, with no registration step anywhere.**

## Categories: `category.yaml`

Every Category folder has one metadata file:

```yaml
# content/services/business/category.yaml
name: Business and Livelihood # required — shown as the heading
description: What permits and clearances you need... # required
icon: Building2 # required — a Lucide icon name (see below)
```

- **Required:** `name`, `description`, `icon`.
- **Optional:** `slug` (omit it — the folder name is the slug; if
  you write it, it must match the folder), `color` with
  `bg`/`text`/`border` (only if you need custom chip colours).
- `icon` must be a real [Lucide](https://lucide.dev/icons) icon
  name, exact case (e.g. `Building2`, `ShieldAlert`, `Palmtree`).
  An unknown icon name fails the build with an error naming the
  file — pick from lucide.dev.
- **Empty Categories are unpublished drafts.** A folder with a
  `category.yaml` but no documents/places/entries gets no page and
  no sitemap entry (just a build warning). It goes live by itself
  the moment you add its first entry. This is how
  `/services/environment` etc. stay hidden until they have content.

## Service Documents (Services pages)

**New page = one Markdown file** in the Category folder. The file
name (without `.md`) is the URL slug:

```
content/services/business/secure-a-business-permit.md
→ https://betterallen.org/services/business/secure-a-business-permit
```

Rules that matter:

- **Title = first `# Heading`.** **Description = first paragraph**
  after it. These two lines become the page title, the listing
  card text, the search result text, and the SEO/social
  description — write them for citizens, not for officials.
- No frontmatter is needed. Write the body in Markdown (headings
  `##`, lists, tables, links all render).
- Keep requirements, fees, processing times, and steps explicit;
  prefer numbered steps for "how to apply".

Template:

```markdown
# Secure a Business Permit — Municipality of Allen

One or two plain sentences: what this is and who it is for.

## What You Need to Know

| Information                   | Details |
| ----------------------------- | ------- |
| **Office**                    | …       |
| **Who May Avail**             | …       |
| **Estimated Processing Time** | …       |
| **Fees**                      | …       |

## Requirements

### Documents Needed

- [ ] Barangay Clearance — _Barangay Hall_
- [ ] Document 2

### Eligibility

- Who qualifies.

## How to Apply

### Step 1: Submit the form

- Details of the step.

## Contact Information

- **Office**: …
- **Address**: [Kinabranan I, Allen, Northern Samar](https://maps.app.goo.gl/…)
- **Hours**: Monday to Friday, 8:00 AM to 5:00 PM

> One remark that every reader must see.
```

Keep these headings and labels, because the page uses them:

- The table and the contact lines go to the "At a Glance" box. Do not
  add a phone number: the LGU asked us to remove them from the service
  pages for privacy. A test fails if a page has one.
- An "Apply Online" row adds the online steps to "How to Apply", and a
  label in the lists (see below).
- "Eligibility" goes below "Who Can Apply".
- "Requirements" shows above the steps. The text in italics after a
  dash shows as the source of the document.
- "Step 1:" headings become a numbered list.
- The remark at the end (`>`) shows first, as "Good to know".

### Online Applications

Some services also take applications on Allen's official eLGU site. To
add the online steps to a page, add these rows to its "What You Need to
Know" table:

```markdown
| **Apply Online** | Yes |
| **Online Service** | Local Civil Registry |
```

- "How to Apply" then has two parts: "At the Municipal Hall", with the
  steps from the document, and "Online". The page writes the online
  steps itself (`src/components/OnlineSteps.astro`).
- "Online Service" is the name of the service on the eLGU home page.
- To add a reminder for one service, write it after "Yes.", such as
  `Yes. Renewal ends on January 20.` Any other value fails the build.
- To remove the online steps, delete both rows.
- Keep the walk-in steps on the page.

The address and the list of online services are in `src/config/elgu.ts`.
Each week, GitHub compares that list with the eLGU site, and opens an
issue when they differ. To run the check yourself, use
`npm run check:elgu`.

## Places (Tourism)

**New Place = one entry in the Category's `places.yaml`**, plus
optional image and optional body. Each Place gets its own page at
`/tourism/<category>/<place-slug>` automatically.

```yaml
places:
  - name: Caba Beach # required
    slug: caba-beach # required — unique within this Category
    description: A beautiful beachfront resort... # required
    barangay: Cabacungan # required
    image: ./images/caba.jpg # required — see Images below
    mapsUrl: https://maps.app.goo.gl/... # optional — "Open in Maps" button
    contact: 0966 185 3693 # optional — "Call" button with the number
    socialUrl: https://www.facebook.com/... # optional — "Facebook" or "Website" button
    featured: true # optional — adds its photo to the rotating /tourism hero (first one shows first)
    preview: true # optional — eligible for home page tiles (first 3 shown)
```

- Required fields must be non-empty; an empty `description` fails
  the build. Optional fields may simply be omitted — omitted means
  _not rendered_, never an error.
- `mapsUrl`/`socialUrl` must be valid `https://` URLs (no quotes
  or spaces). The build rejects malformed ones.
- The same Place slug may exist in two different tourism
  Categories (both URLs are kept); duplicates _within_ one
  Category fail the build.
- **Optional longer text:** create `content/tourism/<category>/<slug>.md`
  next to `places.yaml`. Its Markdown renders below the photo and
  details on the
  Place page. A `.md` file with no matching entry is
  ignored (with a warning).
- Every field shown on the page (name, description, barangay,
  image, and the optional buttons) comes from the entry — there is
  no separate per-Place file to keep in sync.

### Images

Put Place photos in the Category's `images/` folder and reference
them relatively:

```yaml
image: ./images/caba.jpg
```

Use a photo that is at least 1200 pixels wide, or 1000 for a portrait
one. A smaller photo looks blurry on the Place page.

Colocated images are resized/optimized automatically. External
`https://` image URLs also work but are used as-is. The same
`./images/...` convention applies to officials' photos in
Government listings (relative to the listing's folder). Always
write meaningful image context in the Place name/description —
photos carry their Place name as alt text.

## Government Listings

Structured data pages are **Government Listings**: lists of
entries in a `listing.yaml` file. Format:

```yaml
kind: hotline # executive | legislative | municipal-office | barangay | hotline
entries:
  - name: Police Station # required for hotlines
    slug: allen-mps # required, unique in this listing
    number: '09164742061' # required
    icon: ShieldAlert # optional Lucide icon name
```

Required identity fields by kind (everything else is optional and
simply not rendered when omitted — see
`src/lib/content/schemas.ts` for the exact lists):

| kind               | required                 | commonly optional                                                                                                     |
| ------------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `executive`        | `name`, `role`           | `slug`, `office`, `photo`, `contact`, `website`, `bio`, `isElected`                                                   |
| `legislative`      | `name`, `position`       | `photo`, `term`, `contact`, `website`, `committee_chair` / `committee_vice_chair` / `committee_member` (string lists) |
| `municipal-office` | `slug`, `office_name`    | `address`, `trunkline`, `website`, `department_head`                                                                  |
| `barangay`         | `slug`, `barangay_name`  | `address`, `trunkline`, `website`, `officials`                                                                        |
| `hotline`          | `name`, `slug`, `number` | `icon`                                                                                                                |

Notes:

- The **committees page is derived** from councilors'
  `committee_chair` / `committee_vice_chair` / `committee_member`
  lists — there is no separate committees file to edit.
- Nested listings live in subfolders that are _listing ids_, not
  Categories: `content/government/elected-officials/executive/listing.yaml`
  and `.../legislative/listing.yaml`.
- Hotlines (`content/government/hotlines/listing.yaml`) feed the
  header ticker, the `/contact` page, and `/government/hotlines`
  from the same entries.
- Government pages are not Markdown documents; if prose is needed,
  it belongs on a Service Document or the About pages.

## About and home data

- `content/about/allen.yaml` — name, province, description,
  history, geography, stats, timeline for `/about/allen`.
- `content/about/bettergov.yaml` — mission/benefits for
  `/about/bettergov`.
- `content/home/popular-services.json` — the six home-page tiles:
  each needs `label`, `slug` (an existing services Category),
  `icon` (Lucide name), and `color` (Tailwind classes).

## Languages

Content is **English only**. The Filipino pages (`/fil/…`) reuse
the same content with translated interface chrome (menus, buttons,
footer) from `public/locales/fil/common.json`. Content edits
appear on both versions automatically — you do not translate
pages. (Interface-string changes are developer work in the two
locale JSON files, which must keep identical keys.)

## Writing guidelines

- Citizen-first: active voice, second person ("Bring 2 valid
  IDs"), plain words over jargon; expand acronyms on first use.
- Specifics beat adjectives: fees, offices, hours, and documents
  needed belong in the page.
- Short paragraphs, descriptive headings, numbered steps for
  processes, tables for fees/hours/requirements.
- Descriptive link text ("View Caba Beach on maps", not "click
  here").

## When the build complains

Validation runs at build time and fails the pull request — never
production — with messages naming the file and field, e.g.
missing required field, duplicate slug, unknown icon, malformed
URL. Fix the content file it names. The one non-fatal case is the
empty-Category draft warning (§ Categories).

Before committing, verify:

- [ ] Required fields filled; optional fields valid or omitted
- [ ] New slugs unique (Category site-wide; Place/document within
      their Category)
- [ ] Icons are real Lucide names; URLs are clean `https://`
- [ ] Images are in the Category's `images/` folder (or https)
- [ ] First heading + first paragraph read well as title/description
- [ ] `npm run build` passes (or open the PR and read the CI
      failure — it names the file)

## Deploy note

Merging to `main` deploys production on Cloudflare. There is no
CMS publish button and no server to restart — git is the publish
action.
