# Notes on Solid Memo

What is specific to this app. The rules that all our forks share are in
[AGENTS.md](AGENTS.md).

- **Upstream:** [solid-memo/website](https://github.com/solid-memo/website). Its
  contribution guide is kept in
  [UPSTREAM_CONTRIBUTING.md](UPSTREAM_CONTRIBUTING.md), because the checks in
  this repository still enforce its rules for commits and pull requests.
- **Live site:** <https://solid-memo.pondersource.com>, published after each
  merge to `main`, once CI has passed there
- **Atomic version:** built from `atomic/`. The built file is on a release
  branch, such as `release/atomic-0.1.0`, and not on `main`.

This repository's docs are indexed in [docs/docs.ttl](docs/docs.ttl); start with
[docs/architecture.md](docs/architecture.md).

Turborepo changes between versions. Before you change its configuration, read
the docs that come with the installed `turbo` package.

To update from upstream, merge its `main` in a pull request, and merge that
with a merge commit. The commit rules allow a merge from upstream, and no other.

## Checks

- **Done** means `npm run check` passes (Biome, markdownlint, cspell,
  typecheck, tests and the repository's checks; it draws the docs'
  diagrams in Chromium, which `npm run browsers` installs once, and it
  fails under `DOCS_DIAGRAMS=skip`), `npm run lint:reuse` too
  when a file was added (it needs reuse:
  `pip install -r scripts/requirements-lint.txt`), and `npm run crosscheck`
  too when `ns/` or `decks/` changed (it needs
  `pip install -r scripts/requirements-ci.txt`), and `npm run lint:workflows`
  too when `.github/` changed (it needs
  `pip install -r scripts/requirements-lint.txt`).
- **On a shared machine**, run it with `TURBO_CONCURRENCY=4`, and share
  Turbo's cache between checkouts with `TURBO_CACHE_DIR`
  ([docs/testing.md](docs/testing.md#on-your-own-machine)).
- **Generated files** (`packages/lib/vocab/src/*.generated.ts`) are never
  edited by hand: change `ns/` and run `npm run generate`.
- **Turtle**: after editing a `.ttl` file, run `npm run format:turtle`; after
  changing `decks/`, `npm run library`, which checks it; its index,
  `decks/index.ttl`, is made at build time and never committed
  ([docs/deck-library.md](docs/deck-library.md#the-index)).
- **A new page** in `docs/` is listed in `docs/docs.ttl`, then
  `npm run format:turtle` ([docs/markdown.md](docs/markdown.md#the-docs-index)).
- **Coverage** is 100% per package; new code ships with its tests, and
  unreachable code is removed, not excluded, as is code only tests use,
  which `npm run check:exports` finds ([docs/testing.md](docs/testing.md#coverage-policy)).
- **Formatting**: after editing TypeScript, JSON or CSS, run `npm run format`
  (Biome); `npm run lint` checks it ([docs/style.md](docs/style.md#formatting)).
- **One test file**: `npm run test:unit -- <path>`, from the root.
- **Imports** follow [docs/boundaries.md](docs/boundaries.md), which
  `npm run check:boundaries` enforces.
- **Commits** follow Conventional Commits (`type(scope): subject`, a body
  that says why), as [UPSTREAM_CONTRIBUTING.md](UPSTREAM_CONTRIBUTING.md#commit-messages)
  says; `npm run lint:commits` checks them.
- **Licenses**: a new file that can carry a comment starts with the SPDX
  header, which `npm run lint:reuse` checks; a new deck is listed in
  `REUSE.toml` under its license, which `npm run check:reuse` (in
  `npm run check`) checks ([docs/style.md](docs/style.md#licenses)).
- **Docs prose** follows the writing rules for the page's kind in
  [docs/style.md](docs/style.md#writing); `npm run lint:prose`, part of
  `npm run check`, checks them (`-- docs/<page>.md` for one page). A
  new page gets a kind in `docs/docs.ttl`.
- **Spelling** is American English; `npm run lint:spelling`, part of
  `npm run check`, checks Markdown, `en.json` and `docs/docs.ttl` ([docs/style.md](docs/style.md#language)).
- **Storage tests**: `npm run test:storage -w @solid-memo/e2e-journeys` runs
  the built app in Chromium, most of it with a stand-in for rs.js
  ([its README](e2e/journeys/storage/rs-stub/README.md)). It needs
  `npm ci --prefix e2e/journeys/storage`, `npm run browsers` and
  `npx turbo run build --filter=@solid-memo/web` first
  ([docs/testing.md](docs/testing.md#user-journeys)).
