# Islands & images audit (T8, #34)

Ship JavaScript only where interactivity is real (ADR-0002). Every
interactive piece of the pre-Astro site was inventoried against the
Astro pages; each is either an **Island** with the narrowest
hydration directive that fits, stays **static** (zero-JS), or — the
header only — runs as one tiny shared **vanilla script** (no
framework runtime). This doc is the inventory for the T8 PR.

## Inventory

| Piece                                                                                                | Disposition                                | Directive / notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navbar — desktop menus, mobile menu                                                                  | Static markup + tiny vanilla script        | Desktop dropdowns are native `<details>`/`<summary>` disclosures that also open on hover (padded bridge into the panel, click pins, `Esc` closes); the mobile menu is a native modal `<dialog>` drawer with collapsible `<details>` sections. One shared vanilla `<script>` in `SiteHeader.astro` (~10.6 KiB) wires all header and page motion — no React runtime. The red and blue bars slide shut after a scroll down and return near the top (`src/lib/header-collapse.ts`: a CSS `translate` plus `inert`, so nothing shifts); without JavaScript they stay open. |
| Navbar — live clock, weather, forex                                                                  | Restored as vanilla script (not an Island) | The clock (Asia/Manila), Allen temperature (Open-Meteo, 12.5006/124.2849), and rotating forex line (exchangerate-api USD/EUR/JPY/GBP/SGD → PHP) from the pre-Astro Navbar are back in the same tiny header script: clock starts immediately, fetches are deferred to `requestIdleCallback` (setTimeout fallback), cached in localStorage under the pre-Astro keys (weather 12h, forex 24h), and fall back to cached/default values offline (28°C, `₱-`). The forex line fades at each change (#38).                                                                   |
| Hotline bar, Hotline panel, copy + message                                                           | Static markup + header script (#38)        | `src/lib/hotlines.ts`. All Hotlines rotate in groups that fit the bar (5 s, with a pause button); the panel is a native modal `<dialog>`. Without JavaScript the bar is a scrollable row of `tel:` links, and "All hotlines" links to `/government/hotlines`. The old marquee stays dropped.                                                                                                                                                                                                                                                                          |
| Language switcher                                                                                    | Static (landed in T7, #33)                 | Plain `<a>` links to `/fil/…` equivalents in `SiteHeader.astro` — zero JS. T8 does not touch i18n routing; the `/fil/` twins re-render the English pages, so the search Island and responsive images apply there too (search hrefs locale-prefixed via `buildSearchIndex(content, lp)`).                                                                                                                                                                                                                                                                              |
| Search (hero + services banner)                                                                      | **Island**                                 | `src/components/SearchBar.tsx`, build-time index prop (`src/lib/search.ts`), no router/i18n/loader imports. `client:visible` on home (`/`) and `/services`: the search box is a primary above-the-fold action, so it hydrates as soon as it enters the viewport, not on page load.                                                                                                                                                                                                                                                                                    |
| Home tourism preview (“Popular Places”)                                                              | Static                                     | Static card grid (the live pre-Astro behavior; its carousel variant was commented out).                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Home/services Embla carousels                                                                        | Static (not rendered)                      | `ServicesSection` carousels were not rendered on the home page pre-Astro and the Astro services index is a static grid. No carousel Island on content pages.                                                                                                                                                                                                                                                                                                                                                                                                          |
| Tourism hero image rotator                                                                           | Static markup + header script (#38)        | `src/lib/hero-photos.ts` crossfades the featured Places (5 s, with a pause button). The first photo is eager + `fetchpriority=high`; the others wait in a `<template>` until the page is loaded and idle.                                                                                                                                                                                                                                                                                                                                                             |
| shadcn carousel (Embla)                                                                              | **Island** (demo only)                     | Only used by the design-system check page (`CarouselDemo`). Narrowed `client:load` → `client:visible`: Embla needs the viewport, and the demo sits below the fold.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Dismissible banner (kapwa `Banner` + `onDismiss`)                                                    | **Island** (demo only)                     | No dismissible banner exists in the app. The design-system demo (`DismissibleBannerDemo`) narrowed `client:load` → `client:idle`. All app Banners are static/server-rendered with no JS.                                                                                                                                                                                                                                                                                                                                                                              |
| Contact form                                                                                         | None exists                                | Contact page is office hours, hotline cards (copy and `tel:` buttons), and a GitHub-issue link — all static. Nothing to hydrate.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Motion entrance animations (`motion/react`)                                                          | CSS + header script (#38)                  | Home page only: the hero's ferry crossing (`HomeHero.astro`, `StraitMap.astro`) is CSS only. `[data-reveal-distance]` elements fade in once, also with CSS. `src/lib/reveals.ts` only holds back the elements below the viewport until they are first seen. No `motion` library, no animation Island. Page crossfades are native cross-document view transitions.                                                                                                                                                                                                     |
| Sonner toaster                                                                                       | Not mounted                                | Its only trigger was copy-hotline-to-clipboard in the old Navbar. `SiteHeader.astro` has one `role="status"` line for copy messages instead.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Municipal committees page                                                                            | Static                                     | Derived server-side from legislative `committee_*` arrays (`deriveCommittees`); “Showing X of Y” is build-time.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Service Document Markdown (incl. tables)                                                             | Static                                     | Astro markdown pipeline renders bodies to HTML; the old React `TableWithToggle` is not carried over.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Cards, breadcrumbs, page banners, footer, government listings, about pages                           | Static                                     | Server-rendered kapwa/custom components, no hydration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Legacy unused pieces (`ThemeSelector`, `SearchInput`, `I18nTest`, `ScrollToTop`, old `ui/SearchBar`) | Not Islands                                | Unused pre-Astro leftovers; the new `SearchBar` replaces the old one.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

No `client:load`, `client:only`, or `client:media` is used anywhere
in `src/`: nothing needs load-time, browser-only, or
breakpoint-gated hydration. (A future breakpoint-only widget — e.g.
a mobile-only drawer that cannot be CSS/`details` — would be the
`client:media` case.)

## JS budget

`npm run budget:js` (`scripts/js-budget.mjs`, wired into CI after
the production build) walks `dist/`, collects every
`<script src>` plus each `astro-island`'s `component-url` /
`renderer-url`, follows transitive chunk imports, and prints per-page
and total raw + gzip sizes. Budgets: **≤ 350 KiB raw per page**,
**≤ 1 MiB raw total**; violations fail CI.

Measured on the merged build (English + `/fil/` twins,
design-system, 404):

- **Every chrome-bearing content page ships the one shared vanilla
  header chunk** (`SiteHeader.…js`, ~10.6 KiB raw / ~4.3 KiB gzip):
  live clock/weather/forex, the menus, Hotlines, home page
  reveals, and the tourism hero. It is a framework-free `<script>`, not
  an Island — **zero React runtime** on content pages. Only the 5
  redirect/no-chrome stubs ship zero JS.
- `/` and `/services` (and their `/fil/` twins): ~220 KiB raw
  referenced for the search Island (Astro client runtime + search
  chunk + shared react/jsx chunks) on top of the header chunk.
- `/design-system`: ~298 KiB raw (the two demo Islands above; it is
  a check page, not a content page, but it is held to the same cap).
- Total unique JS in the build: ~311 KiB raw / ~101 KiB gzip, of
  which the header chunk is ~10.6 KiB.

Playwright (`e2e/islands-images.spec.ts`) independently verifies in
the browser that a Place page and `/contact` fetch **only that one
small header chunk** (no react/client/SearchBar URLs) and that home
stays under the per-page cap; `e2e/header.spec.ts` covers the clock,
mocked weather/forex, offline cache fallback, the mobile dialog,
and desktop hover dropdowns; `e2e/motion.spec.ts` covers Hotlines,
the header collapse, reveals, the tourism hero, and reduced motion.

## Images

All colocated content images already went through `astro:assets`
(WebP, build-time). T8 adds the responsive half — `widths`/`sizes`
(`srcset`) per surface — and explicit dimensions everywhere, so
browsers pick a right-sized variant and reserve the box before load
(no layout shift):

| Surface                                                           | `widths`         | `sizes`                                                    | Loading                                                                 |
| ----------------------------------------------------------------- | ---------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| Place cards (`PlaceCard.astro`)                                   | 400, 800         | `(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw` | lazy                                                                    |
| Place detail hero (`tourism/[category]/[place].astro`)            | 640, 960, 1280\* | `(max-width: 896px) 100vw, 896px`                          | eager, `fetchpriority=high`                                             |
| Tourism index hero                                                | 828, 1200, 1920  | `100vw`                                                    | first photo eager, `fetchpriority=high`; the others after load and idle |
| Official avatars (home + elected-officials)                       | 96/192, 64/128   | `96px` / `64px`                                            | lazy, explicit `width`/`height`                                         |
| Header/footer logos (`public/*.webp`, cannot use `astro:assets`)  | —                | —                                                          | explicit `width=1235 height=230` (intrinsic) so the box is reserved     |
| External place images (plain `<img>` fallback, e.g. Bobby's Cafe) | —                | —                                                          | lazy/eager as above, explicit `width`/`height`, `decoding=async`        |

\* capped by the source image's intrinsic width.

Verified by Playwright raw-HTML assertions in
`e2e/islands-images.spec.ts` (`srcset`/`sizes`/`width`/`height` on
listing, Place, hero, and logo images). The build now emits ~116
optimized variants (was 28 single-size files); a phone downloading a
card image gets the 400w variant instead of the multi-hundred-KB
original.
