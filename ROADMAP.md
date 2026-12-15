# Lectio Docs — vision & roadmap

`@eventuras/lectio-docs` — a **headless, framework-agnostic toolkit** for collecting
documentation scattered across a repository (guides, READMEs, app docs) into a
unified content source with full-text search, that **any host app embeds and
renders itself**.

> *Lectio* — Latin, "a reading."

It is **not** a site generator. Routing, rendering and theming are always the
host's job. Lectio's value is the part nobody else does well: **gathering
scattered monorepo docs into one content tree**, plus search.

---

## North Star

**When Lectio is "done", a bespoke `dev-docs` app is no longer needed.**

Today `apps/dev-docs` in eventuras is a hand-rolled Next.js site that runs the
collector, renders markdown, and wires search. That app is the *proof of
concept*. The goal is for Lectio to absorb that capability — via a content API,
a reference theme, and/or a scaffolder — so the eventuras developer docs are
produced **by Lectio**, and the hand-rolled `dev-docs` either shrinks to
config-only or is retired.

---

## Positioning & principles

- **Toolkit, not SSG.** Hosts own routing/rendering/theme.
- **Collector is the differentiator.** Gathering `docs/**` + `libs/*/README.md` +
  app docs into one tree is the gap Nextra/Docusaurus/Starlight don't fill.
- **Framework-agnostic core.** Consumers span different frameworks — the API
  must not assume Next.js. Enforced by a package boundary: the core
  (`@eventuras/lectio-docs`) is vanilla TS/Node with zero React; the React
  bindings live in a separate `@eventuras/lectio-docs-react`.
- **Search is opt-in per host.** Orama-based; hosts with their own search
  (e.g. Payload) don't need it.
- **`ratio-ui` is a convenience, not a requirement.** The styled `<Search>` uses
  ratio-ui, but it's an *optional peer* of `@eventuras/lectio-docs-react` — the
  headless `useDocsSearch` hook is ratio-ui-free, so other design systems are
  possible.

## Target consumers

| Host | What Lectio provides | Who owns rendering / search |
| --- | --- | --- |
| React Router app (e.g. *ignis*, external) | content tree + `getPage` + `useDocsSearch` | app renders in its own routes; Orama search |
| Historia (Payload + Next CMS) | `collect()` → import docs as a Payload collection | Payload owns storage/admin/**search** (`plugin-search`) |
| Standalone docs site | all of the above + a reference theme | this is what **replaces `dev-docs`** |

## Architecture

```text
Monorepo — pnpm workspace (packages/* + apps/* + examples/*)

packages/lectio-docs            @eventuras/lectio-docs — vanilla TS/Node, no React
  .              collect / runCollect / defineDocsConfig   (Node, build-time)
  ./content      createContentSource: getTree / getPages / getPage — pure TS, agnostic
  ./search       OramaProvider + types
  ./build-index  buildSearchIndex — Orama index built from the manifest
  ./plugins      definePlugin / resolvePlugins / generatePluginModule (config half)
  ./plugins/runtime  createPluginRuntime / mountFence — vanilla browser half

packages/lectio-plugin-mermaid  @eventuras/lectio-plugin-mermaid — first plugin
  .              mermaid(options) — plain data for the docs config (Node)
  ./client       the mermaid fence renderer; imports Mermaid on first use

packages/lectio-docs-react      @eventuras/lectio-docs-react — React bindings
  .              useDocsSearch (headless hook) + <Search> (ratio-ui, optional peer)
                 type-only coupling to the core (SearchProvider / SearchResult)

apps/site-builder               React Router (framework mode, v8) reference site
  collects docs/ -> .lectio/, serves them at the site root from ./content
  (fs loadBody), renders bodies with @eventuras/markdown (ratio-ui), with
  Orama search in the header (<Search> CommandPalette, global Cmd+K).
  Prerendered to static HTML (ssr: false) and deployed to Cloudflare as a
  Worker with static assets. Also published as `lectio-docs` with a `lectio`
  bin: the CLI materializes this same app for any repo, so the demo and the
  packaged site are one source, no template to keep in sync (Phase 4).

docs/                           this repo's own documentation — the collector's source
```

The agnostic seam: `collect()` emits a `manifest.json`; the runtime
`createContentSource({ manifest, loadBody })` is pure TS, and the **host injects
how bodies are loaded** (`fetch` in a SPA, `import.meta.glob` with a bundler,
`fs` in Node, an importer in Payload). Lectio never knows which framework it runs in.

---

## Status

### Done — Fase 0: decoupling (in eventuras, merged)
- Removed the unused oclif CLI → library-first `runCollect()`.
- Folded `@eventuras/lustro-search` in and retired it; switched to a Vite build;
  subpath exports (`./search`, `./build-index`, `./react`).
- Extracted a headless `useDocsSearch` hook; `<Search>` became a thin wrapper;
  hardened stale-response and error handling.
- Cleaned up stale `repo.json` metadata.

### Done — extraction
- Split to its own repo (`/Users/ole/Kode/lectio-docs`) **with history** (26
  commits, via `git subtree split`).
- Renamed to `@eventuras/lectio-docs` (scope kept for now).
- Inlined the Vite/TS config (the shared `vite-config` is private); `ratio-ui`
  and Orama come from npm. **Builds 100% standalone.**
- **eventuras is untouched** — it still has its own copy and `dev-docs` still
  works. Migration happens only after Lectio is published.

### Done — monorepo + React split (this repo)
- Converted the standalone package into a **pnpm workspace** (`packages/*` +
  `apps/*` + `examples/*`); the core moved to `packages/lectio-docs`.
- **Split the React bindings out** into `@eventuras/lectio-docs-react`
  (`useDocsSearch` + `<Search>`). The core is now vanilla TS/Node with no React
  dependency at all; the React package couples to it type-only.
- Scaffolded `apps/site-builder` — a **React Router (framework mode, v8)** reference site
  that drives `useDocsSearch` against a sample index (proof the workspace wiring
  and the React bindings run under SSR + hydration). Real content-source wiring
  is Phase 2.

---

## Roadmap

### Phase 1 — Stand up the repo
- ✅ Converted to a pnpm workspace; core in `packages/lectio-docs`, React
  bindings in `packages/lectio-docs-react`, reference site in `apps/site-builder`.
- ✅ GitHub remote created; work lands through PRs.
- ✅ CI — build + typecheck across the workspace on every PR and push to `main`.
  The site build runs `collect`, so CI exercises the whole pipeline: collect →
  manifest → search index → prerender.
- ✅ CD — `apps/site-builder` prerenders to static HTML and deploys to Cloudflare via
  `wrangler` as a Worker with static assets (not Pages), so adding server-side
  logic later is a `main` entry rather than a platform migration.
  *Pending:* the `lectio.losol.no` custom domain.
- README, changesets.

### Phase 2 — Agnostic content-source API *(the core new capability)*
- ✅ `./content`: `createContentSource({ manifest, loadBody })` → `getTree` /
  `getPages` / `getPage`. Pure TS, no React/Next. Manifest is a flat `pages[]`;
  the nav tree is derived at runtime, and the host injects `loadBody`.
- ✅ Emit `manifest.json` from `collect()` — a flat `pages[]` of `PageMeta`
  (slug, title, description, source, `file`, section, frontmatter).
- ✅ Validate with `apps/site-builder` (the **React Router** reference site — proves
  agnosticism): repo-root `docs/` → `collect()` → `.lectio/manifest.json` →
  `createContentSource` with an `fs` `loadBody`, served at the **site root**
  (slug == URL) with nav from `getTree`. A Next example under `examples/` is
  still pending.
- ✅ `build-index` indexes the manifest + collected markdown instead of a
  framework's built HTML (the last Next-ism). Titles and URLs come from the
  manifest, so every host gets the same index — no built site required.
  `apps/site-builder` ships it at `/search-index.json` and queries it via `OramaProvider`.
- ✅ **Locales, opt-in.** `locales` / `defaultLocale` in `DocsConfig`; a document's
  language comes from frontmatter, a filename suffix (`terms.nb.md`) or a path
  segment. The marker is stripped from the slug, so translations of a document
  share one URL and stay one page in the nav, and `getTree`/`getPages`/`getPage`
  take a locale and fall back to the default. Omitting `locales` leaves manifests
  byte-identical — single-language sets pay nothing.

### Phase 3 — Publish & migrate eventuras
- Publish `@eventuras/lectio-docs` (npm or GitHub Packages).
- eventuras: remove `libs/docs-framework`, switch `dev-docs` to the published
  dependency, update `repo.json` / workspace config.

### Phase 4 — Batteries & retire dev-docs *(the North Star)*
- ✅ Real markdown rendering in the reference site: `apps/site-builder` renders
  collected bodies with `@eventuras/markdown` (the ratio-ui renderer, now
  published from the ratio-ui repo) — the toolkit packages stay
  design-system-free. Callouts/MDX remain open (see deferred decisions).
- 🚧 **Packaged site / CLI** — `apps/site-builder` doubles as the `lectio-docs`
  package with a `lectio` bin. `npx lectio build` in any repo collects its docs
  and materializes this same app into a static site, so the demo and the shipped
  CLI are **one source, no template to keep in sync**. This is the "run one
  command, get a site" path that lets the eventuras developer docs be produced by
  Lectio, retiring the hand-rolled `dev-docs` app. *Pending:* first npm publish
  (trusted publisher), then it drops out of draft.
- ✅ **Opinionated starter layout** — with no `docs.config`, the scaffolder
  reads the repo's shape: root `docs/` on top, then app readmes + docs under
  `/apps`, then `/packages` and `/libs`. Name variants share a group (`apps/`
  or `Applications/`; `libs/` or `Libraries/`); repos without these dirs keep
  the whole-tree `**/*.md` sweep. Source order is sidebar order, so the
  generated config *is* the navigation — configurability is editing the file.
  `buildTree` adds the two orderings source order can't express: home leads,
  and `adr/` sinks to the bottom of its level.
- ✅ **Order within a source.** Source order was the whole story, and *inside* a
  source the filesystem decided — so the same three subfolders came out in three
  different orders in three sections. `sortPages` (exported, pure) sorts by
  `order` on the source, which names path segments wherever they occur, then by
  a page's `order:` frontmatter on the same scale, then alphabetically.
  `collect()` runs it per source, so manifest order stays the contract and
  `buildTree` is untouched. Naming segments rather than files is what reaches a
  subfolder with no page of its own to carry frontmatter.
- ✅ **Cross-document links resolve.** Documents link to each other by path
  (`../reference/config.md#targets`) so they read on disk and on the forge; the
  docs route resolves those through `source.resolveLink` in the loader — the
  manifest is server-only, so a prerendered site has to settle links before the
  page ships. Unpublished files fall back to `sourceUrl`. *Open:* links to a
  directory (`../reference/`), which need a section index page to land on.
- ✅ Search lives in the site chrome: the header renders the `<Search>`
  CommandPalette (built-in trigger + global ⌘K), available on every page —
  the standalone `/search` route is gone.
- Historia integration: `collect()` → a Payload collection (`plugin-nested-docs`
  for hierarchy, `plugin-search` for search).

---

## Deferred decisions

- **Positioning: "toolkit, not SSG" → possibly "toolkit *with* SSG".** The
  headless core is identical either way; only how much we invest in / market the
  `apps/site-builder` reference site differs. Explicitly *not* decided — kept open
  by holding the seam: render/theme opinions stay in `apps/site-builder`, never in
  the core.
- **Packaged site: one source, copy-at-build (not reference).** The `lectio` CLI
  ships `apps/site-builder`'s own app and materializes it per build, rather than
  keeping a separate template or referencing a published app via `appDirectory`.
  A spike proved React Router does not apply its app-source transforms (the
  `.server` boundary, loader stripping) to files under `node_modules`, so a
  zero-copy reference can't build — the app is copied out to a normal dir at
  build time. Branding stays config-driven (`site.config.ts`, written per build);
  output is `ssr: false` static-only for now. The site wordmark is inline for
  now — to be extracted as a ratio-ui function later.
- **peer vs dep for the core in `@eventuras/lectio-docs-react`.** Currently a
  plain `dependency` (`workspace:*`) for zero friction. At publish time, weigh a
  `peer` instead so consumers using both packages share one core version.
- **Own identity / scope.** Kept `@eventuras/lectio-docs`. A rename to a
  dedicated scope (own npm org + GitHub org) can happen later if the product
  warrants it — extraction doesn't force it.
- **Rendering substrate: plain markdown + components map → MDX later.** Body
  rendering lives in the React layer, never the core. Start with plain markdown
  mapped via a `components` map (ratio-ui as one *optional preset*, not hardcoded,
  so "ratio-ui is a convenience" stays true); upgrade to **MDX** for components
  authored *inside* content (batteries / reference site). MDX is the substrate
  under both "own ratio-ui preset" and "adopt Fumadocs" (below). Caveats: MDX runs
  arbitrary code (trusted authors only) and `.mdx` with imports isn't portable —
  keep collected lib/README content plain `.md`. `getPage().body` stays the
  raw-markdown path; MDX is a separate host-side loader, so the content-source
  contract is unchanged either way.
- **Plugins: plain data in the config, a vanilla mount function in the
  browser.** A plugin (first: `@eventuras/lectio-plugin-mermaid`) is a separate
  package, so its dependencies never reach the core or the published site. Its
  config half is JSON-safe data — the fence languages it claims and the module
  specifier of its browser half — because the config is read in Node and
  functions can't cross into the bundled app. The browser half renders a fence
  into a plain element (`FenceRenderer`), so the contract has no framework in it;
  each host adapts it with a container its framework leaves alone and
  `mountFence`. Light DOM, not web components: page CSS reaches the output, and
  there is no shadow DOM to theme through. A spike rendered Mermaid this way in
  Chromium with the main chunk at ~4 kB and Mermaid loaded only on demand.
  *Done:* the core contract (`./plugins`, `./plugins/runtime`); the React
  adapter in `apps/site-builder` (a `codeBlock` that hands claimed fences to
  `mountFence` and keeps the code block until the plugin has drawn); the
  `lectio` CLI writing the plugin module and linking plugin packages in from the
  consumer's install, or taking a path for a plugin of the repo's own; the
  Mermaid package, used by this repo's own docs and the quickstart example.
  Since then: files published unchanged next to the pages (the config's
  `assets`, and the images and media pages embed, rewritten to `/_media/`),
  and two things an installer block needs — a placeholder instead of its code
  until it has drawn, and `context.hold()` to keep the reader on the page while
  it works (the browser asks before the tab closes, the site before it
  navigates). The first user in view is JEKT's FM-1 installer (Web MIDI), with
  micro:bit (WebUSB) and LEGO hubs later. `@eventuras/lectio-plugin-installer`
  holds what installers share (browser check, download and SHA-256 check, the
  steps and their texts, holding the page); protocol code stays with each
  device's project, as a small device module.
  *Later, when a plugin needs it:* more kinds of contribution, each a new field
  on the plugin, ignored by hosts that don't know it yet — a plugin's own
  `assets`, say, for a package that ships files of its own. Then
  build-time hooks with the config in Node, where functions are fine, and
  remark plugins for new markdown syntax. MDX is a different kind of extension
  altogether: it changes what a page *is*, compiling it to a component in the
  host's bundler, so it belongs to the host's build rather than to a fence and
  would come as its own kind, not as a renderer.
- **Optional standalone renderer.** For the pure standalone-site case, Lectio can
  recommend/adapt to an existing renderer (Fumadocs is the best fit — Next.js,
  headless core, native Orama search) rather than building a bespoke theme.
