# AGENTS.md

BetterAllen is a fully prerendered **Astro** site (static HTML,
React only as Islands). Content is colocated files under `content/`,
auto-discovered at build time — there is no loader registration, no
`src/data/*.yaml` registry, and no env-var configuration. See
`GLOSSARY.md` for terms and `docs/adr/0002`–`0008` for decisions.

## Commands

```bash
npm run dev          # Astro dev server (localhost:4321)
npm run build        # astro build -> dist/ (incl. sitemap)
npm run preview      # astro preview of dist/
npm run lint         # ESLint
npm run lint:fix     # ESLint --fix
npm run typecheck    # astro check (0 errors/warnings/hints expected)
npm test             # Vitest unit tests (content layer, routes, SEO)
npm run test:e2e     # Playwright against the built site
npm run budget:js    # per-page/total JS budget over dist/
npm run parity:urls  # regenerate docs/url-parity-report.md (needs build)
npm run check:elgu   # compare Allen's eLGU site with src/config/elgu.ts
npm run format       # Prettier --write
npm run format:check # Prettier --check
```

Node `>=26.0.0` (26 LTS, see `.nvmrc` / `engines`). Verification before pushing:
`npm run lint && npm run typecheck && npm test && npm run build &&
npm run budget:js && npm run test:e2e`. Pre-commit: husky →
lint-staged. CI (`.github/workflows/ci.yml`) runs the same gates on
PRs; Cloudflare Workers Builds Git integration handles PR previews
and `main` deploys (no GitHub Actions deploy workflow).

## Content rules (the whole game)

One folder per **Category**; the folder name is the slug and must be
unique across the whole site. No code, loader, or registry edits are
ever needed to add content — discovery (`src/lib/content/`) finds it.

```
content/<section>/<category>/
  category.yaml     # required: name, description, icon (Lucide name)
                    # optional: slug (must match folder), color {bg,text,border}
  <document>.md     # services: one Service Document per file;
                    # slug = filename, title = first "# " heading,
                    # description = first paragraph after it
  places.yaml       # tourism only: { places: [...] } entries (below)
  <place>.md        # tourism only (optional): Markdown body for <place>
  listing.yaml      # government only: { kind, entries: [...] }
  <sub>/listing.yaml# government nested listing (e.g. executive/)
  images/           # colocated images, referenced as ./images/<file>
```

- **New Category = one folder** with `category.yaml` plus content.
  An empty Category (metadata but no documents/places/entries) is an
  unpublished **draft**: no route, no sitemap entry, build warning
  only. Adding its first entry publishes it automatically.
- **New Service Document = one `.md` file** in the Category folder.
  No frontmatter; do not rename the first heading lightly — it is
  the page title and the listing/search description source.
- **New Place = one entry in `places.yaml`** plus an optional
  `<slug>.md` body and an optional colocated image. Required:
  `name`, `slug`, `description`, `barangay`, `image` (colocated
  `./images/...` path or an `https://` URL). Optional (omit =
  simply not rendered): `mapsUrl`, `contact`, `socialUrl`,
  `featured`, `preview`. Place slugs must be unique **within** their
  Category (the same slug in two tourism Categories is legal — URLs
  are category-scoped).
- **Government Listing = entries in `listing.yaml`**, `kind` is one
  of `executive | legislative | municipal-office | barangay |
hotline`. Required identity fields per kind (e.g. official
  `name` + `role`/`position`; office `slug` + `office_name`;
  barangay `slug` + `barangay_name`; hotline `name` + `slug` +
  `number`); photo/contact/bio/website/committee arrays are
  optional. Exact schemas: `src/lib/content/schemas.ts`.
- **Validation fails the build** (by design — never production):
  missing/empty required fields, duplicate slugs, unknown icons,
  malformed URLs/YAML, unknown fields. Fix the content, not the
  schema, unless the schema is genuinely wrong.
- About pages read `content/about/allen.yaml` and
  `content/about/bettergov.yaml`; home "popular services" tiles read
  `content/home/popular-services.json`. These are plain data files,
  not Categories.
- Site-wide constants (name, URL, description, OG image) live in
  `src/config/site.ts` and `astro.config.mts`. There are **no**
  `VITE_*` env vars and no companion-JSON placeholder interpolation
  — write final text directly in the content files.

## Architecture

- Astro pages in `src/pages/` (en at `/`, fil twins under
  `src/pages/fil/` reusing the en page component with Filipino
  chrome — content stays English). Layout:
  `src/layouts/BaseLayout.astro` → `SeoHead.astro` renders title,
  description, canonical, OG, `lang`, and hreflang at build time.
  No client-side head management exists.
- React Islands (`client:*`) are only on the `/design-system` demo
  page. Everything else is static HTML plus small vanilla scripts:
  one loaded by `SiteHeader.astro` (header widgets, Hotlines, home
  page reveals, tourism hero), and the search box
  (`src/components/SearchBar.astro` + `src/lib/search-box.ts`, home
  - services). `npm run budget:js` allows 30 KiB per page.
- Page frames (ADR-0008): a new page uses
  `src/layouts/PageLayout.astro` or `GovernmentLayout.astro`. Do not
  set a page width, banner, or vertical spacing in the page itself.
  Only a Service Document and a Place set `banner={false}`: they show
  their own left-aligned title, beside the "At a Glance" box or the
  photo.
- Place pages: `src/lib/place-page.ts` picks the related Places and
  writes the structured data (JSON-LD) for search engines. A new
  tourism Category is a `TouristAttraction` there, unless you add its
  schema.org type to `SCHEMA_TYPES`.
- Service Document pages: `src/lib/service-page.ts` moves the facts
  and contact lines to the "At a Glance" box, and puts the
  requirements above the steps. It finds them by their Markdown
  headings and labels, so keep the names in `CONTENT-GUIDE.md`.
- Online Applications: an "Apply Online" row in a Service Document adds
  the online steps (`OnlineSteps.astro`) below the walk-in steps, and
  the list label. The eLGU address and expected services
  are in `src/config/elgu.ts`. `.github/workflows/elgu-check.yml` compares
  them with the site each week and opens an issue, outside of CI.
- Components: `@bettergov/kapwa` first, shadcn copied source second
  (`src/components/ui/`: badge, breadcrumb, carousel), custom
  `.astro` components last. Import the Card from
  `src/components/Card.tsx`, never from kapwa. Use `LinkButton` for
  a link that looks like a button, `LinkCard` for a card that links
  to a page, and `IconTile` for the square behind an icon. Use
  `SectionHeader` for a section title with a short text or a
  "View all" link (`action`). On a phone that link is hidden, so the
  page repeats it centered below the content (`sm:hidden`).
- One token system in `src/styles/global.css`. Use kapwa color names
  (`text-(--color-kapwa-text-support)`) and type presets
  (`kapwa-heading-md`), not `gray-*` or `primary-*`. Brand icons live in
  `src/components/BrandIcons.tsx` (Lucide deprecated its brand
  icons; do not re-import them from `lucide-react`).
- i18n: UI dictionaries are build-time JSON modules
  (`public/locales/{en,fil}/common.json` via `src/lib/i18n.ts`);
  no i18next runtime. `<html lang>` and the language switcher are
  plain links. A new page needs a `/fil/` twin file to appear in
  Filipino.
- Sitemap: `@astrojs/sitemap` output is filtered by
  `src/lib/sitemap.ts` (excludes `/design-system`, `/404`, and the
  `/government` + `/about` redirect sources). `e2e/sitemap.spec.ts`
  proves every sitemap URL renders 200, without a redirect, with a
  matching canonical plus OG/`lang`.
- Page addresses have no trailing slash (ADR-0007): `trailingSlash`
  in `astro.config.mts` and `html_handling` in `wrangler.jsonc` must
  agree. Redirects live in `src/lib/redirects.ts`; the build writes
  `dist/_redirects` from it, so never add `public/_redirects`.
- Routing data lives in `src/lib/routes.ts`
  (`buildRouteManifest` is the single definition of "published").
- Breadcrumbs come from the page address (`src/lib/breadcrumbs.ts`);
  pages only place `<Breadcrumbs />`. A new fixed page needs a label
  there, or the build fails.
- `/design-system` is an internal component check page, reachable
  but deliberately absent from the sitemap.

## Deploy & rollback

Cloudflare Workers Static Assets (`wrangler.jsonc`, `assets:
./dist`). Cloudflare Workers Builds Git integration handles PR
previews and production deploys on merge to `main` directly (there
is no GitHub Actions deploy workflow; `npm run deploy:preview` /
`npm run deploy` remain manual fallbacks). No Vercel/Terraform, no
server runtime. Rollback = redeploy the `pre-astro` tag build
(`docs/url-parity-report.md` § Method).

## Code style

Single quotes, semicolons, trailing commas (ES5), 2-space indent,
80-char max, arrow-parens `avoid` — all enforced by Prettier. Run
`npm run format` before committing.

## Other

- Tests: Vitest (`src/**/*.test.ts`) for the content layer/routes/
  SEO/sitemap filter; Playwright (`e2e/`) against the built site,
  served by `wrangler dev` so that Cloudflare redirects apply.
- Glossary: `GLOSSARY.md`. ADRs: `docs/adr/`. Reports:
  `docs/url-parity-report.md` (cutover URL parity),
  `docs/content-migration-parity.md`, `docs/islands-audit.md`.
