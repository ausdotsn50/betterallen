# BetterAllen

The public website of the Municipality of Allen, Northern Samar —
government services, tourism Places, officials, offices, barangays
and hotlines — published for residents and visitors at
[betterallen.org](https://betterallen.org).

BetterAllen is a **fully prerendered Astro site**: every page is
static HTML built from files in this repository, with React used
only for interactive Islands. Content is maintained directly by
Maintainers committing files to git — there is no CMS, no backend,
and no runtime configuration.

## Quick start

Prerequisites: Node.js 26 LTS (`>=26.0.0`; see `.nvmrc`) and npm.

```bash
git clone https://github.com/xandreiAThome/betterallen.git
cd betterallen
npm ci
npm run dev        # http://localhost:4321
```

Site-wide constants (name, URL, SEO defaults, OG image) live in
`src/config/site.ts` and `astro.config.mts`. There are no
environment variables to configure.

## Editing content

Content lives under `content/`, one folder per Category, and is
auto-discovered at build time — **no code or registry edits**:

- **New Category** = one folder (`content/<section>/<category>/`)
  with `category.yaml` (`name`, `description`, `icon` required)
  plus content. Empty Categories are unpublished drafts.
- **New Service Document** = one Markdown file in the Category
  folder (slug = filename; title = first `# heading`, description
  = first paragraph).
- **New Place** = one entry in the tourism Category's
  `places.yaml` (`name`, `slug`, `description`, `barangay`,
  `image` required; maps/contact/social/featured/preview
  optional), plus an optional `<slug>.md` body and colocated
  `images/`.
- **Government Listings** = entries in `listing.yaml`
  (executive / legislative / municipal-office / barangay /
  hotline).

Required/optional fields, validation rules, and writing guidance:
**[CONTENT-GUIDE.md](CONTENT-GUIDE.md)**. Agent/developer rules:
[AGENTS.md](AGENTS.md). Terms: [GLOSSARY.md](GLOSSARY.md).

## Commands

| Command                  | What it does                                         |
| ------------------------ | ---------------------------------------------------- |
| `npm run dev`            | Astro dev server (localhost:4321)                    |
| `npm run build`          | Production build to `dist/` (incl. sitemap)          |
| `npm run preview`        | Preview the production build                         |
| `npm run lint`           | ESLint                                               |
| `npm run typecheck`      | `astro check` (0 errors/warnings/hints expected)     |
| `npm test`               | Vitest unit tests (content layer, routes, SEO)       |
| `npm run test:e2e`       | Playwright against the built site (SEO, routes, SSR) |
| `npm run budget:js`      | JS size budget over built pages                      |
| `npm run parity:urls`    | Regenerate `docs/url-parity-report.md` (needs build) |
| `npm run format`         | Prettier                                             |
| `npm run deploy`         | Deploy production to Cloudflare (`wrangler deploy`)  |
| `npm run deploy:preview` | Upload a Cloudflare preview version                  |

CI runs lint + typecheck + unit tests + build + JS budget +
Playwright on every PR (`.github/workflows/ci.yml`).

## Project structure

```
content/                 # all maintainer-edited content
  services/<category>/   category.yaml + one .md per Service Document
  tourism/<category>/    category.yaml + places.yaml (+ images/, bodies)
  government/<category>/ category.yaml + listing.yaml
  about/  home/          # About-page data, home tiles
src/
  pages/                 # Astro routes (en + fil/ twins)
  layouts/               # BaseLayout (<head>), PageLayout, GovernmentLayout
  components/            # .astro components, Card, ui/ (shadcn)
  lib/content/           # schemas, parser, discovery, validation
  lib/                   # routes, seo, sitemap filter, i18n, search
  config/site.ts         # site constants
  styles/global.css      # single token entrypoint
public/locales/          # en/fil UI dictionaries (build-time)
docs/adr/                # architecture decision records
e2e/                     # Playwright specs (built-site acceptance)
scripts/                 # js-budget, url-parity, dist preview server
```

## Architecture

- **Astro, fully prerendered** (ADR-0002): title, description,
  canonical, Open Graph, `hreflang`, and `<html lang>` are rendered
  at build time (`src/components/SeoHead.astro`). Both locales are
  prerendered — English at `/`, Filipino chrome twins at `/fil/…`
  (content itself stays English).
- **React only as Islands**, and only on the `/design-system` check
  page. Other pages ship small vanilla scripts, at most 30 KiB
  (`npm run budget:js` enforces this).
- **kapwa first, shadcn second** (ADR-0003): `@bettergov/kapwa`
  components, shadcn copied source where kapwa has no equivalent
  (badge, breadcrumb, carousel), custom `.astro` components last —
  one token system, two shared page frames (ADR-0008).
- **Cloudflare Workers Static Assets** (ADR-0004): `wrangler.jsonc`
  serves `dist/`; Cloudflare Workers Builds Git integration handles
  PR previews and production deploys on merge to `main` directly
  (no GitHub Actions deploy workflow). No Vercel/Terraform, no SSR
  runtime.
- **Colocated content** (ADR-0005): one metadata file per
  Category, auto-discovery, build-failing validation for
  required/duplicate/unknown-icon/malformed content.
- **Sitemap parity**: `e2e/sitemap.spec.ts` proves every URL in
  `dist/sitemap-*.xml` renders 200 with canonical/OG/`lang`;
  `docs/url-parity-report.md` diffs the new sitemap against the
  `pre-astro` tag's.
- **Rollback**: redeploy the `pre-astro` tag build (ADR-0006).

## Contributing

Content edits need no install: edit files under `content/` in the
GitHub web interface and open a PR (see CONTENT-GUIDE). For code:
branch, change, then run the full verification —
`npm run lint && npm run typecheck && npm test && npm run build &&
npm run budget:js && npm run test:e2e` — and open the PR against
`main`. Please keep new interactivity minimal; static HTML is the
default.

## License

CC0 1.0 Universal — see [LICENSE](LICENSE). All content is public
domain unless otherwise specified.

Two exceptions, both in the home page map:

- The coastline in `src/assets/strait-map.svg` comes from
  [OpenStreetMap](https://www.openstreetmap.org/copyright) data, licensed
  under the ODbL.
- The boundary of Allen in `src/components/StraitMap.astro` is simplified
  from the [OCHA administrative boundaries](https://data.humdata.org/dataset/cod-ab-phl)
  by NAMRIA and PSA, licensed under
  [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/).

## Acknowledgements

Built with [Astro](https://astro.new/),
[React](https://react.dev/) (Islands only),
[@bettergov/kapwa](https://github.com/bettergov/kapwa), and
[Lucide](https://lucide.dev/). Content maintained by the
BetterAllen contributors — thank you.

<a href="https://github.com/xandreiAThome/betterallen/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=xandreiAThome/betterallen" />
</a>
