---
status: accepted
---

# Cloudflare, static output, config in the repo

The revamp deploys to Cloudflare Workers Static Assets with the Astro build's fully prerendered output; no Worker SSR runtime logic is needed because every route (including both languages) exists at build time. The Cloudflare configuration is committed to this repository, a preview deployment is produced per pull request, and production deploys on merge to `main`. The previous Vercel (`vercel.json`) and Terraform/S3 configurations are not carried over — Cloudflare is the single deploy target, replacing the old SPA catch-all rewrite entirely.

## Considered Options

- **Keep Vercel**: worked for the SPA, but Cloudflare is the chosen platform and keeping two deploy configs invites drift; a static Astro build has no Vercel-specific requirements.
- **Cloudflare with on-demand SSR**: rejected; with no server-side data needs (content is files, locale dictionaries are build-time), SSR buys nothing and costs cold-start latency and adapter complexity.
- **Keep Terraform/S3 as fallback**: rejected for the same drift reason; it was never the primary deploy path.

## Consequences

- Rollback is a redeploy of a tagged build (see ADR-0006), not a config change on a second platform.
- Anything requiring server state (auth, databases, runtime env substitution) is out of scope by construction; the site stays a pure function of the repository.
- CI must prove the build before Cloudflare sees it — there is no platform-side build fallback to lean on.
