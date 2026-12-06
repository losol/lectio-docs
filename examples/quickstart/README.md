# Quickstart example

A minimal repo layout for the `lectio` CLI: a `docs.config.mjs` plus a
`content/` tree. Running the CLI here produces a static, searchable site in
`dist/`.

```sh
npx lectio build
```

The `package.json` is only there for the one plugin the config uses,
[`@eventuras/lectio-plugin-mermaid`](../../packages/lectio-plugin-mermaid),
which draws the diagram in `content/guides/writing-docs.md`. Without plugins, a
config and a `content/` tree are all a repo needs.

This example is also Lectio's own CLI dogfood: CI runs `lectio build` against it
on every push, so a change that breaks the packaged site — not just the demo in
[`apps/site-builder`](../../apps/site-builder) — turns the build red.
