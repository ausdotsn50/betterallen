---
status: accepted
---

# Keep this repository, drop the upstream fork

The revamp happens in this repository (`origin` = `xandreiAThome/betterallen`), not a fresh repo: history, pull requests, and contributor branches are preserved, and the `upstream` remote (`iyanski/betterlocalgov`) is removed so the implementation is solely ours with no further upstream merges. Current `main` is tagged `pre-astro`; the revamp proceeds on a long-lived `revamp/astro` branch with PR-gated merges and Cloudflare previews, and merging `revamp/astro` into `main` is the production cutover. Rollback is redeploying the `pre-astro` tag or reverting the merge.

## Considered Options

- **Fresh repository**: rejected (by the maintainer) despite detaching GitHub's fork lineage; it would orphan existing PRs, contributor branches, and history for a cosmetic benefit.
- **In-place rewrite on `main`**: rejected; the old site must keep serving until parity is proven, which a long-lived branch plus preview deploys provides.
- **Keep tracking upstream**: rejected; that is the fork-maintenance burden (merge conflicts against a starter kit we no longer resemble) this revamp removes.

## Consequences

- GitHub still displays this repo as forked from `iyanski/betterlocalgov`; accepted as cosmetic. Code, branches, and process carry no upstream dependency.
- The legacy SPA code is deleted on the revamp branch but remains reachable via the `pre-astro` tag and git history.
- Cutover correctness rests on the parity gates (URL/content parity tests, built-HTML e2e) rather than on a flag day: nothing merges to `main` until they pass.
