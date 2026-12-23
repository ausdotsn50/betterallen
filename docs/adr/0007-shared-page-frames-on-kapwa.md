---
status: accepted
---

# Shared page frames built from kapwa tokens, and no React on content pages

Kapwa gives us components, colors, spacing, and type presets, but no page layout. ADR-0003 decides which library a component comes from. This record decides how pages are composed, when a kapwa component counts as an equivalent, and how much JavaScript a page can ship.

- Every page uses the frame in `src/layouts/PageLayout.astro`. Until December 2026 a second, `narrow` frame existed for a Place. The home, tourism, and 404 pages keep their own top area, but use the same widths and spacing.
- The banner is blue and centered on the Services list and the Category pages, as on the other pages. A Service Document has no banner: its breadcrumbs and title are on the plain page, at the left edge of the text, and the summary box starts beside the title. It has a text column, with lines of at most 42rem (about 80 characters), and a summary box. The box stays in view beside the text on a wide screen, and is above the text on a phone. The links to related services fill the page width below both. `src/lib/service-page.ts` arranges the content, and the Markdown files keep their order.
- A Place has no banner and no summary box, because it has one photo and one sentence, not a long text. It opens with the photo and the details side by side: name, barangay, sentence, and buttons, with directions first. The photo is the larger half, and a portrait photo gets a narrower, taller frame. On a phone, the photo comes first. Longer text goes below. Then come three other Places in the same barangay, or of the same Category when the barangay has too few.
- `SectionHeader.astro` is the title of a section with a short text or a link to the full list. The link is on the title row, at the right. On a phone, it is centered below the content instead.
- Pages use kapwa color names and type presets, not numbered grays or sizes of their own.
- A kapwa component is an equivalent only if it does the same job without the loss of links, content, accessibility, or phone-size images.
- A small wrapper is allowed where kapwa is almost right. `Card.tsx` removes the fixed "Service card" screen reader label. `LinkButton.astro` gives a link the look of the kapwa `Button`, and its red variant is only for calling a Hotline.
- shadcn is for display parts that kapwa does not have (Breadcrumb, Badge, carousel). The header menus, the phone drawer, and the Hotline panel stay native HTML.
- A page can ship 30 KiB of JavaScript. Only `/design-system` can ship 350 KiB, because it shows React Islands.

## Considered Options

- **kapwa `Input` in a React Island for search**: rejected. It costs about 250 KiB on the home page. The same `Input` as static HTML with a small script does the same job.
- **kapwa Article card, List, Table, OfficialBiography, StripBanner, and CivicTechBanner**: rejected for now, because each one fails the equivalent rule. Compare them again when kapwa releases a new version.
- **shadcn menus and dialogs**: rejected. They need React on every page, and native `<details>` and `<dialog>` already do the job.

## Consequences

- A new page gets its width, banner, and spacing from `PageLayout`, and does not set its own.
- `src/styles/design-system.test.ts` fails if a page imports the kapwa Card directly or uses a numbered gray or Allen blue.
- `LinkButton` copies classes from kapwa 1.4. Compare them when kapwa changes its `Button`.
- React on a content page breaks the budget, and needs a new decision.
