# @eventuras/lectio-plugin-mermaid

Mermaid diagrams for [Lectio Docs](https://github.com/losol/lectio-docs): code
blocks fenced as `mermaid` are drawn as diagrams, and Mermaid loads only on
pages that have one.

```sh
npm install --save-dev @eventuras/lectio-plugin-mermaid
```

```ts
// docs.config.ts
import mermaid from '@eventuras/lectio-plugin-mermaid';

export default {
  output: '.lectio',
  sources: [{ glob: 'docs/**/*.md', target: '/' }],
  plugins: [mermaid()],
};
```

````markdown
```mermaid
flowchart LR
  docs["docs/**/*.md"] --> build["lectio build"] --> site["dist/"]
```
````

Until the diagram is drawn — without JavaScript, or when it has a syntax error
— the block shows as code. Diagrams follow the page between light and dark: a
`data-theme` of `dark` or `light` on `<html>`, else a `dark` class, else the
system setting.

## Options

```ts
mermaid({
  lightTheme: 'neutral', // default: 'default'
  darkTheme: 'dark', // default: 'dark'
  config: { flowchart: { curve: 'basis' } }, // passed on to mermaid.initialize
});
```

The options are copied into the built site, so they must be plain data. Mermaid
runs with `securityLevel: 'strict'` unless `config` says otherwise.

## Two entry points

- **`@eventuras/lectio-plugin-mermaid`** — the config half. It returns plain
  data (the `mermaid` fence and where its renderer is) and runs in Node with the
  docs config. It has no dependencies of its own.
- **`@eventuras/lectio-plugin-mermaid/client`** — the browser half, which the
  site imports on the first page with a diagram. It imports Mermaid only once
  the first diagram renders.

That split is the plugin contract in
[`@eventuras/lectio-docs/plugins`](https://github.com/losol/lectio-docs/tree/main/packages/lectio-docs#plugins-opt-in),
and this package is a small, complete example of it.

## License

MIT
