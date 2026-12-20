---
status: accepted
---

# Page addresses have no trailing slash

The official address of every page has no trailing slash (`/services/business`, `/fil`), except the home page `/`. Cloudflare serves the slash form by default, so internal links and canonical tags pointed at addresses that redirected, and the sitemap listed a different form from the canonical tags. We set `html_handling: "drop-trailing-slash"` in `wrangler.jsonc` and `trailingSlash: 'never'` in `astro.config.mts`, so links, canonical tags, the sitemap, and the server agree.

## Considered Options

- **Use the slash form everywhere**: rejected. It keeps the Cloudflare default, but every internal link, canonical tag, and route helper must change, and the addresses of the pre-Astro site would always redirect.
- **Add our own 301 rule for slash addresses**: rejected. Cloudflare redirects them with a 307, and the canonical tags and the sitemap already name the official form.

## Consequences

- The two settings must stay in agreement. `e2e/sitemap.spec.ts` runs against `wrangler dev` and fails if a sitemap URL redirects or differs from its canonical tag.
