---
status: superseded by ADR-0005
---

# Tourism content is pure YAML with its own loader

Tourism places are short card-style entries, not long-form documents, so unlike Services and Government they have no per-place Markdown file: categories live in `src/data/tourism.yaml` and each category's places (name, description, barangay, optional image, maps link, contact/social, `featured` flag) live in `content/tourism/{slug}/index.yaml`. They are loaded by a separate `src/data/tourismLoader.ts` rather than `yamlLoader.ts`, because tourism has no markdown or document viewer and mixing it into the services/government loader would blur that interface.

## Considered Options

- **YAML + Markdown per place** (the services/government model): rejected as overkill for cards, and it would create many near-empty `.md` files.
- **JSON data files**: would work, but breaks the YAML convention used everywhere else in the content system.
- **Extending `yamlLoader.ts`**: rejected to keep the document-oriented loader separate from card data.

## Consequences

- `tourismLoader.ts` uses static `?raw` imports, so every new tourism category must be registered there by hand (same gotcha as `yamlLoader.ts`; documented in `AGENTS.md`).
- Rich per-place content isn't possible without extending the model to include `.md` files.
- The Home page preview shows places marked `featured: true`, falling back to the first N places when none are marked.
- Images are static files under `public/images/tourism/`, referenced by path from the YAML; there is no upload pipeline.
