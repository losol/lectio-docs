---
"lectio-docs": minor
---

Plugins in the `lectio` CLI and the site.

The docs config takes a `plugins` list, checked before anything is built. A
fenced block a plugin claims is drawn by that plugin — Mermaid diagrams with
`@eventuras/lectio-plugin-mermaid` — and shows as ordinary code until it has
been, or when it can't be. Each plugin's browser code is split out and loads on
the first page that needs it; a site without plugins builds as before.

Plugin packages come from your own install, next to the config. A plugin of
the repo's own needs no package: point `client.module` at a file, relative to
the config.
