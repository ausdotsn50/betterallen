---
status: accepted
---

# Kapwa first, shadcn second, custom last — one token system

Kapwa UI is consumed as an npm dependency and customized only through its CSS variables/design tokens — never forked. Where kapwa has no equivalent component, shadcn components are used as copied source inside this repo (as shadcn is designed to be used) and restyled onto the same token system; a hand-built component is justified only when neither library offers one. Both libraries are already installed in the project (kapwa as a dependency, shadcn as vendored source under `src/components/ui/`); the rule that keeps them coherent is non-overlap plus a single token system (kapwa variables mapped to the Allen palette) governing color, radius, spacing, and focus states.

## Considered Options

- **Fork kapwa**: rejected; token overrides and wrappers cover our customization needs without owning an upstream fork (the maintenance burden this revamp exists to remove).
- **Kapwa only, invent the rest**: rejected; several needed components (e.g. carousel, toaster) have no kapwa equivalent, and inventing them contradicts the "don't reinvent" rule.
- **Keep the current unmanaged overlap**: rejected; local hand-written `Card`/`Banner` duplicates shadow kapwa's, and three competing token systems (kapwa, shadcn-radix-vega, Allen palette, plus a dead v3 `tailwind.config.js`) make the visual result accidental rather than designed.

## Consequences

- No component exists in both libraries: if kapwa provides it, the local copy is deleted (starting with the duplicate `Card`/`Banner`).
- Adopting a new kapwa component is preferred over a new shadcn one only when replacing an existing need, not wholesale.
- Design consistency across the two libraries is a token-level obligation: a shadcn component that ignores the shared tokens is a bug, not a style choice.
