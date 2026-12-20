---
status: accepted
---

# Astro, fully prerendered, with React islands

We are replacing the React + Vite SPA with Astro, rendered entirely to static HTML at build time, using React only for interactive **Islands** (kapwa/shadcn components, search, carousel, language switcher). This fixes the SPA's main shortcomings for a content site: pages ship an empty shell that crawlers and social scrapers cannot read, and SEO metadata is patched in client-side (`react-helmet-async`, now deleted). Astro's file routing and build-time content discovery also remove `react-router`, the hand-maintained loader maps, and the HTTP-backend i18n runtime.

## Considered Options

- **SvelteKit**: rejected because `@bettergov/kapwa` and shadcn are React-only; using them in Svelte would mean porting/reinventing components, which we ruled out, on top of rewriting every `.tsx` component.
- **Staying on React** (SPA or a React meta-framework): preserves the most existing code, but keeps client-rendered pages (or adds SSR complexity) and does not by itself remove the manual content-registration step.
- **Astro with no React at all**: rejected; kapwa must be used where applicable, and it only ships React components. Islands confine React to the interactive surface instead.

## Consequences

- Every page's `<head>` (title, description, OG, canonical, `lang`) is rendered at build time; no client-side head management exists anywhere.
- Kapwa/shadcn components used in Pages are server-rendered by Astro's React integration; hydration is opt-in per Island (default: none).
- SSR on the host is unnecessary: all routes, including both languages, are prerendered.
