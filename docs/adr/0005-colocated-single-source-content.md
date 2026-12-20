---
status: accepted
---

# Colocated, single-source-of-truth content structure

Each **Category** folder owns one metadata file (name, description, icon) colocated with its content; the `src/data/*.yaml` registry files are eliminated, ending the triple source of truth for slugs (registry ↔ category index ↔ filename) that caused silent failures and a live slug collision (`legislative`). Content is auto-discovered at build time — there is no hand-maintained loader registration — and validated against a schema: missing **required** fields, duplicate slugs, unknown icons, or malformed values fail the build, while **optional** fields (e.g. a Place's `contact`, `socialUrl`, `mapsUrl`) may be omitted and then simply do not render. Empty categories are unpublished drafts (no route, no sitemap entry, build warning only). Tourism **Places** stop repeating derived data (`category`, `categoryColor` come from their folder/token mapping), gain a real detail page at `/tourism/{category}/{place}` generated from their structured entry, and may optionally carry a Markdown body. Images move from `public/images/` string paths into the content tree so they are build-optimized. The unused companion-JSON/`VITE_*` placeholder interpolation system is deleted. This supersedes ADR-0001 where they conflict.

## Considered Options

- **Keep the current layout, only automate the loaders**: rejected; automation fixes the registration step but leaves duplicated slug/metadata truth in maintainer-facing files, which is where the errors originate.
- **Full migration to a different content format** (e.g. frontmatter-only Markdown per entry): rejected for now; the current formats (category `index.yaml`, one Markdown file per Service Document, YAML Places) are familiar to Maintainers, and preserved extraction rules (title = first heading, description = first paragraph) keep the change structural, not editorial. URLs and content text are unchanged either way.
- **Publish empty categories as empty listings**: rejected; they are thin, dead-end pages. Unpublished drafts keep the sitemap honest until content exists.

## Consequences

- Maintainer rules become: new **Category** = one folder with its metadata file; new **Service Document** = one Markdown file; new **Place** = one structured entry (plus optional image/body). No code, loader, or registry edits.
- The build is now a content gate: a malformed entry breaks CI on the pull request, never production. The one currently-empty Place description must be written during migration for the build to pass.
- ADR-0001's separate tourism loader and manual-registration gotcha no longer exist; its core choice — tourism Places are structured YAML entries, not Markdown documents — is retained, with the optional Markdown body as the escape hatch ADR-0001 noted was missing.
