---
"@eventuras/lectio-docs": minor
---

Files published next to the pages, and what an installer block needs.

- **`assets` in the docs config** — files copied byte for byte into
  `<output>/public` at a URL you choose (`{ glob: 'build/firmware/*', target:
  '/firmware' }`): no hashing, no rewriting. Two files claiming one URL fail
  the collect.
- **Embedded files travel with the page.** Inline images and the `src` of
  `<img>`, `<audio>`, `<video>` and `<source>` are resolved against the
  document, published at `/_media/<repo path>`, and the reference rewritten,
  so a relative path survives the page moving. Code is left alone.
- The manifest lists everything published as `publicFiles`.
- **Fence placeholders** — a plugin can declare a fence as
  `{ language, placeholder }`; `PluginRuntime.placeholderFor()` returns the
  text a host shows instead of the code until the block is drawn.
- **`context.hold(reason)`** for renderers, for work that must not be
  interrupted. `mountFence` takes the host's `hold` (default: the new
  `holdPage`, which asks before the tab closes) and lets go of a block's holds
  when it is disposed of.
